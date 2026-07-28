import { SiteFooter } from '@/components/site-footer'
import { TabBar } from '@/components/tab-bar'
import { TopNav } from '@/components/top-nav'

/**
 * The app chrome, and two shapes from one tree.
 *
 * Below `lg` this is the phone app: a single centred column, a bottom tab bar,
 * and enough bottom padding to clear it plus the home indicator. That is the
 * shape Nimiq Pay actually renders, and it is the one that had to stay right.
 *
 * At `lg` and up the column cap comes off, the tab bar is replaced by a sticky
 * top nav, and pages spread into their own grids.
 *
 * This is a route group, so it adds nothing to any URL. It exists purely so
 * `/welcome` can sit outside it and render with no navigation and no footer.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div
        className="flex min-h-dvh flex-col"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <TopNav />
        {/* The tab-bar clearance lives in a class, not an inline style, so the
            lg breakpoint can actually drop it. */}
        <div className="app-shell mx-auto flex w-full max-w-[560px] flex-1 flex-col lg:max-w-none">
          {children}
        </div>
        <SiteFooter />
      </div>
      <TabBar />
    </>
  )
}
