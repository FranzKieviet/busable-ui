// Server-only: gets an access token for the Busable API from the shared auth token endpoint
// (franzkieviet-infra), signed in as the busable-ui service user. Never import this from a client
// component: the password must stay on the server.
//
// Env (set per Amplify branch, baked into .env.production by amplify.yml):
//   BUSABLE_AUTH_TOKEN_URL  e.g. https://xxxx.execute-api.us-west-2.amazonaws.com/oauth2/token
//   BUSABLE_AUTH_USERNAME   the service user's email
//   BUSABLE_AUTH_PASSWORD
// For local development, BUSABLE_ACCESS_TOKEN in .env.local can hold a ready-made token instead.

type TokenResponse = {
  access_token: string
  refresh_token?: string
  expires_in: number
}

// Renew this long before the token actually expires, so a request never goes out with a dying token
const EXPIRY_MARGIN_MS = 5 * 60 * 1000

let accessToken: string | null = null
let refreshToken: string | null = null
let expiresAt = 0
let pending: Promise<string> | null = null

// A pasted token can't be renewed, so it's never used outside development
function devToken(): string | undefined {
  return process.env.NODE_ENV === 'development' ? process.env.BUSABLE_ACCESS_TOKEN : undefined
}

export function isAuthConfigured(): boolean {
  return Boolean(
    devToken() ||
    process.env.BUSABLE_AUTH_TOKEN_URL && process.env.BUSABLE_AUTH_USERNAME && process.env.BUSABLE_AUTH_PASSWORD,
  )
}

/** Returns a cached access token, getting a new one when it is close to expiring. */
export async function getAccessToken(): Promise<string> {
  const pasted = devToken()
  if (pasted) return pasted
  if (accessToken && Date.now() < expiresAt) return accessToken
  // Concurrent requests share one token fetch
  pending ??= fetchToken().finally(() => {
    pending = null
  })
  return pending
}

/** Drops the cached token, e.g. after the API rejected it with 401. */
export function clearAccessToken(): void {
  accessToken = null
  expiresAt = 0
}

async function fetchToken(): Promise<string> {
  // A refresh token avoids sending the password every hour; fall back to the password if it is rejected
  if (refreshToken) {
    try {
      return await requestToken({ grant_type: 'refresh_token', refresh_token: refreshToken })
    } catch {
      refreshToken = null
    }
  }
  return requestToken({
    grant_type: 'password',
    username: process.env.BUSABLE_AUTH_USERNAME ?? '',
    password: process.env.BUSABLE_AUTH_PASSWORD ?? '',
  })
}

async function requestToken(params: Record<string, string>): Promise<string> {
  const tokenUrl = process.env.BUSABLE_AUTH_TOKEN_URL
  if (!tokenUrl) throw new Error('BUSABLE_AUTH_TOKEN_URL is not set')

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
    cache: 'no-store',
  })
  if (!res.ok) {
    // The body is an OAuth error such as {"error":"invalid_grant"}; it never contains the password
    throw new Error(`token request (${params.grant_type}) failed: ${res.status} ${await res.text()}`)
  }

  const body = (await res.json()) as TokenResponse
  accessToken = body.access_token
  expiresAt = Date.now() + body.expires_in * 1000 - EXPIRY_MARGIN_MS
  if (body.refresh_token) refreshToken = body.refresh_token
  return body.access_token
}
