'use client'

/**
 * Thin fetch wrapper that understands the server's response envelope.
 *
 * Every route answers `{ok:true,data}` or `{ok:false,error:{code,message}}`.
 * This turns the failure shape into a thrown ApiClientError carrying the
 * machine code, so a component can branch on `err.code === 'conflict'` rather
 * than matching on message text that will change the moment the copy is edited.
 */

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiClientError'
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
      credentials: 'same-origin',
    })
  } catch {
    // A dropped connection inside a WebView is common enough that it deserves
    // a sentence a user can act on rather than "Failed to fetch".
    throw new ApiClientError('No connection. Check your network and try again.', 'offline', 0)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new ApiClientError('The server sent back something unreadable.', 'bad_response', response.status)
  }

  const envelope = body as
    | { ok: true; data: T }
    | { ok: false; error: { code: string; message: string; details?: unknown } }

  if (!envelope || typeof envelope !== 'object' || !('ok' in envelope)) {
    throw new ApiClientError('Unexpected response from the server.', 'bad_response', response.status)
  }

  if (!envelope.ok) {
    throw new ApiClientError(
      envelope.error.message,
      envelope.error.code,
      response.status,
      envelope.error.details,
    )
  }

  return envelope.data
}

export const api = {
  get: <T>(url: string) => request<T>(url, { method: 'GET' }),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) }),
}
