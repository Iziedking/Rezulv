import { PageLoader } from '@/components/logo-loader'

/**
 * Shown while a challenge is fetched. This route is force-dynamic and reads the
 * chain-confirmed pot, so it is the wait users actually notice.
 */
export default function Loading() {
  return <PageLoader label="Loading challenge" />
}
