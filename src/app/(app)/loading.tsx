import { PageLoader } from '@/components/logo-loader'

/** Shown while the feed's server component streams. */
export default function Loading() {
  return <PageLoader label="Loading challenges" />
}
