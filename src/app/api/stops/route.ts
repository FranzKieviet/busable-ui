import { NextResponse } from 'next/server'
import type { BusStop } from '@/context/BusStopsContext'
import { clearAccessToken, getAccessToken, isAuthConfigured } from '@/lib/busableAuth'

const MOCK: BusStop[] = [
  { id: '1', name: 'Campanile Stop', coords: [-122.2578, 37.8721] },
  { id: '2', name: 'Sather Gate', coords: [-122.2585, 37.8716] },
  { id: '3', name: 'Doe Library', coords: [-122.2594, 37.8728] },
]

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1']

// Calls the Busable API with an access token. A 401 means the cached token went stale (e.g. revoked),
// so get a fresh one and try once more. Without auth env vars (e.g. a local API, which needs no token)
// the request goes out without one.
async function fetchUpstream(url: URL): Promise<Response> {
  if (!isAuthConfigured()) {
    return fetch(url.toString(), { method: 'GET' })
  }
  const send = async () =>
    fetch(url.toString(), { method: 'GET', headers: { Authorization: `Bearer ${await getAccessToken()}` } })

  const res = await send()
  if (res.status !== 401) return res
  clearAccessToken()
  return send()
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)

    // Server requires an `endpoint` query param (path only).
    const endpointParam = url.searchParams.get('endpoint')
    if (!endpointParam) {
      return NextResponse.json({ error: 'missing endpoint' }, { status: 400 })
    }
    // Reject absolute URLs and require a safe path (may include query string)
    if (endpointParam.includes('://') || endpointParam.startsWith('//')) {
      return NextResponse.json({ error: 'absolute urls are not allowed' }, { status: 400 })
    }
    // Basic sanitization: allow letters, numbers, dash, underscore, slashes and common query chars
    if (!/^[A-Za-z0-9_\-\/\?&=%.,:+]+$/.test(endpointParam)) {
      return NextResponse.json({ error: 'invalid endpoint' }, { status: 400 })
    }
    // Set per Amplify branch: master -> prod API (us-west-2), dev -> dev API (us-east-1).
    // Locally, set it in .env.local (e.g. https://localhost:32773/).
    const apiUrl = process.env.BUSABLE_API_URL
    if (!apiUrl) {
      console.error('[stops route] BUSABLE_API_URL is not set')
      return NextResponse.json({ error: 'api url not configured' }, { status: 500 })
    }
    const upstreamBase = apiUrl.endsWith('/') ? apiUrl : `${apiUrl}/`
    const upstream = new URL(endpointParam, upstreamBase)
    const isLocal = LOCAL_HOSTS.includes(upstream.hostname)

    // Call upstream service exactly with the provided values (no auto-swapping or assumptions).
    console.log('[stops route] upstream URL ->', upstream.toString())
    // For local dev with self-signed certs: disable TLS verification when talking to localhost.
    if (process.env.NODE_ENV !== 'production' && isLocal) {
      console.log('[stops route] disabling TLS verification for local upstream (NODE_TLS_REJECT_UNAUTHORIZED=0)')
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
    }

    try {
      const res = await fetchUpstream(upstream)
      if (res.ok) {
        const data = await res.json()
        return NextResponse.json(data, { headers: { 'x-stops-source': 'upstream-https' } })
      }
      if (res.status === 401 || res.status === 403) {
        console.error(
          `[stops route] upstream rejected the request (${res.status}): check BUSABLE_AUTH_* and that the service user is in the busable group`,
        )
      } else {
        console.warn('[stops route] https upstream returned non-ok', res.status)
      }
    } catch (err) {
      console.warn('[stops route] https fetch failed', err)
    }

    // A local API may only listen on HTTP. Never fall back to HTTP for a remote host: it would send the
    // access token unencrypted.
    if (isLocal) {
      try {
        const httpUp = new URL(upstream.toString())
        httpUp.protocol = 'http:'
        const res = await fetchUpstream(httpUp)
        if (res.ok) {
          const data = await res.json()
          return NextResponse.json(data, { headers: { 'x-stops-source': 'upstream-http' } })
        }
        console.warn('[stops route] http fallback returned non-ok', res.status)
      } catch (err) {
        console.warn('[stops route] http fallback fetch failed', err)
      }
    }

    // Fallback: return local MOCK when upstream is unavailable
    return NextResponse.json(MOCK.slice())
  } catch (err) {
    return NextResponse.json({ error: 'failed to load' }, { status: 500 })
  }
}
