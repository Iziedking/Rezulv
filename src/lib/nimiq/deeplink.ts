/**
 * Opening Rezulv inside Nimiq Pay.
 *
 * Nimiq's Mini Apps documentation gives the scheme as
 * `nimiqpay://miniapp?url=your-app.com`, and their example is a bare domain,
 * so it cannot tell us whether the value is meant to be percent-encoded: a
 * plain hostname encodes to itself. The URL is encoded here because that is
 * the only form that survives a page whose own address carries a query string,
 * such as the `?x=taken` we redirect to after an X sign-in collision. Any
 * conformant query parser decodes it back.
 *
 * Kept in one place because two very different callers need the same string,
 * and a scheme that has never been exercised on a real device is exactly the
 * kind of thing that should have a single point of correction.
 */
export function miniAppDeeplink(url: string): string {
  return `nimiqpay://miniapp?url=${encodeURIComponent(url)}`
}
