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
    <Pill tone={testnet ? 'warn' : 'neutral'} className="shrink-0">
      {testnet ? 'Nimiq testnet' : 'Nimiq mainnet'}
    </Pill>
  )
}
