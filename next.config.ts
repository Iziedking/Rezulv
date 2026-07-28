import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    // X serves avatars from this host and nowhere else. Listing the exact host
    // rather than a wildcard means a compromised or wrong avatar URL cannot
    // turn the image optimiser into an open proxy for arbitrary remote images.
    remotePatterns: [{ protocol: 'https', hostname: 'pbs.twimg.com', pathname: '/**' }],
  },
}

export default nextConfig
