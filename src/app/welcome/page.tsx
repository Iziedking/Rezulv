import { redirect } from 'next/navigation'

/**
 * The landing lives at `/` now, which is where the main link points and where
 * the wordmark returns to. This stays so that anything already sharing a
 * `/welcome` URL still arrives somewhere sensible rather than at a 404.
 */
export default function WelcomeRedirect() {
  redirect('/')
}
