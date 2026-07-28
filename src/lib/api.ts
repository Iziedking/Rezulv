import 'server-only'
import { NextResponse } from 'next/server'
import { ZodError, type ZodType } from 'zod'

/**
 * One response envelope for every route handler.
 *
 * Errors carry a stable machine `code` alongside the human message, so the UI
 * can react to "you already checked in today" differently from "the chain node
 * is down" without string matching. Nothing here ever leaks a stack trace or a
 * database error to the client.
 */

export type ApiError = {
  ok: false
  error: { code: string; message: string; details?: unknown }
}

export type ApiOk<T> = { ok: true; data: T }

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiOk<T>>({ ok: true, data }, init)
}

export function fail(code: string, message: string, status = 400, details?: unknown) {
  return NextResponse.json<ApiError>({ ok: false, error: { code, message, details } }, { status })
}

export const errors = {
  unauthorized: () => fail('unauthorized', 'Start a session before doing that.', 401),
  notFound: (what = 'That') => fail('not_found', `${what} does not exist.`, 404),
  forbidden: (message = 'That is not yours to change.') => fail('forbidden', message, 403),
  conflict: (message: string) => fail('conflict', message, 409),
  rateLimited: () => fail('rate_limited', 'Too many requests. Slow down a moment.', 429),
}

/** Parse and validate a JSON body. Returns a ready-made response on failure. */
export async function readBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<{ data: T; error: null } | { data: null; error: NextResponse }> {
  let raw: unknown
  try {
    const text = await request.text()
    // An empty body is not malformed. Several routes here take nothing but
    // optional fields, and a POST with no body to one of those should work
    // rather than 400. Only actual junk is rejected below.
    raw = text.trim() === '' ? {} : JSON.parse(text)
  } catch {
    return { data: null, error: fail('bad_json', 'Request body was not valid JSON.', 400) }
  }

  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    return {
      data: null,
      error: fail(
        'invalid_input',
        'Some of those values are not usable.',
        422,
        fieldErrors(parsed.error),
      ),
    }
  }
  return { data: parsed.data, error: null }
}

function fieldErrors(error: ZodError) {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_'
    if (!out[key]) out[key] = issue.message
  }
  return out
}

/**
 * Wrap a handler so an unexpected throw becomes a clean 500 with a log line,
 * instead of Next's default surface. No judge should ever see a stack trace.
 */
export function handler<Args extends unknown[]>(
  fn: (...args: Args) => Promise<NextResponse>,
): (...args: Args) => Promise<NextResponse> {
  return async (...args: Args) => {
    try {
      return await fn(...args)
    } catch (err) {
      console.error('[rezulv] unhandled route error:', err)
      return fail('internal', 'Something broke on our side. Try that again.', 500)
    }
  }
}
