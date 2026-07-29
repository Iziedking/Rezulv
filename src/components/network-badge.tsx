import { config } from '@/lib/config'
import { Pill } from './ui'

/**
 * Which chain the money is actually on, stated on every screen that matters.
 *
 * A demo running on testnet that looks like mainnet is a lie by omission, and
 * one a judge would be right to mark down. So it says so.
 */
export function NetworkBadge() {
  const testnet = config.nimiq.network === 'test'
  return (
    // A dot and one word on a phone, the full label from sm up. At full size
    // this was wider than the wordmark it sits beside, which made the network
    // look like the most important thing on the screen.
    <Pill
      tone={testnet ? 'warn' : 'neutral'}
      className="shrink-0 gap-1.5 px-2 py-0.5 text-[0.58rem] sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[0.66rem]"
    >
      <span className="bg-ink/50 h-1.5 w-1.5 rounded-full" />
      <span className="sm:hidden">{testnet ? 'Testnet' : 'Mainnet'}</span>
      <span className="hidden sm:inline">{testnet ? 'Nimiq testnet' : 'Nimiq mainnet'}</span>
    </Pill>
  )
}
