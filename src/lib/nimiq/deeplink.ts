/**
 * Opening Rezulv inside Nimiq Pay.
 *
 * Nimiq's Mini Apps documentation gives the scheme as
 * `nimiqpay://miniapp?url=your-app.com`, and their example is a bare domain,
 * so it cannot tell us whether the value is meant to be percent-encoded: a
 * plain hostname encodes to itself. It is encoded here because that is the
 * only form that survives a page whose own address carries a query string,
 * such as the `?x=taken` we redirect to after an X sign-in collision.
 *
 * Confirmed on a real device: scanning the QR built from this string opens
 * Rezulv inside Nimiq Pay on Android, so the encoded form is the right one and
 * the receiving end decodes it as expected.
 *
 * Kept in one place because two very different callers need the same string.
 */
export function miniAppDeeplink(url: string): string {
  return `nimiqpay://miniapp?url=${encodeURIComponent(url)}`
}
