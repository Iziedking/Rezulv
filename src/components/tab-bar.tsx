import { TabLinks } from './nav-links'

/**
 * Three destinations, fixed to the bottom, sitting above the home indicator.
 *
 * A WebView inside Nimiq Pay has no browser chrome and no reliable back button,
 * so navigation has to be visible at all times or people get stranded. On wide
 * screens it steps aside for TopNav, where a bar welded to the bottom of a
 * 1440px window would just look wrong.
 *
 * The background is fully opaque rather than bg-ink/95. This bar is the last
 * thing on screen in a WebView, and cards scrolling faintly under a translucent
 * one read as a rendering fault rather than as depth.
 */
export function TabBar() {
  return (
    <nav
      className="border-line bg-page fixed inset-x-0 bottom-0 z-20 border-t lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto flex w-full max-w-[560px]">
        <TabLinks />
      </div>
    </nav>
  )
}
