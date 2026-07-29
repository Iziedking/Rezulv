'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { BackButton } from '@/components/back-button'
import { useNimiq } from '@/components/nimiq-provider'
import { OpenInNimiqPay } from '@/components/open-in-nimiq-pay'
import { Button, Card, ErrorNote, Identifier, Label, PageHeader, Pill } from '@/components/ui'
import { api, ApiClientError } from '@/lib/client/api-client'

const CATEGORIES = [
  { id: 'fitness', label: 'Fitness' },
  { id: 'learning', label: 'Learning' },
  { id: 'finance', label: 'Finance' },
  { id: 'wellness', label: 'Wellness' },
  { id: 'productivity', label: 'Productivity' },
] as const

export default function NewChallengePage() {
  const router = useRouter()
  const { wallet, connectWallet, connecting, insideNimiqPay, ready } = useNimiq()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<string>('fitness')
  const [durationDays, setDuration] = useState(14)
  const [targetCheckins, setTarget] = useState(10)
  const [stakeNim, setStake] = useState('0')
  const [payoutRule, setRule] = useState<'equal_split' | 'top_streak'>('equal_split')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const staked = Number(stakeNim) > 0

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      // A staked challenge has to have somewhere for the pot to go, and that
      // is the host's own address. Better to sort it out here than to let
      // someone create a challenge nobody can pay into.
      if (staked && !wallet) {
        const connected = await connectWallet()
        if (!connected) {
          setError('Connect a Nimiq wallet first. Entry fees go straight to your address.')
          return
        }
      }

      const result = await api.post<{ slug: string }>('/api/challenges', {
        title,
        description,
        category,
        durationDays,
        targetCheckins,
        payoutRule,
        stakeNim,
        startsInDays: 0,
      })
      router.push(`/c/${result.slug}`)
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not create that challenge.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto w-full flex-1 lg:max-w-[680px] lg:pt-8">
      <PageHeader
        back={<BackButton fallback="/browse" />}
        title="Host a challenge"
        subtitle="Set the goal, the length, and whether there is money on it."
      />

      <form onSubmit={submit} className="flex flex-col gap-5 px-5 pb-10">
        {error ? <ErrorNote>{error}</ErrorNote> : null}

        <Field label="Title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={4}
            maxLength={80}
            placeholder="Run 5k, four times a week"
            className="input"
          />
        </Field>

        <Field label="What counts as showing up">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={10}
            maxLength={600}
            rows={4}
            placeholder="Be specific. People check in against this every day, so vague rules cause arguments later."
            className="input resize-none"
          />
        </Field>

        <Field label="Category">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`shrink-0 rounded-full border px-3 py-2 transition-colors ${
                  category === c.id ? 'border-sage bg-sage' : 'border-line bg-surface'
                }`}
              >
                <Label className={category === c.id ? 'text-ink' : 'text-muted'}>{c.label}</Label>
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Runs for (days)">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={90}
              value={durationDays}
              onChange={(e) => {
                const days = Number(e.target.value)
                setDuration(days)
                // Requiring more check-ins than there are days is impossible to
                // finish, so the target follows the duration down.
                if (targetCheckins > days) setTarget(days)
              }}
              className="input"
            />
          </Field>
          <Field label="Check-ins to finish">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={durationDays}
              value={targetCheckins}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="input"
            />
          </Field>
        </div>

        <Field label="Entry fee in NIM, 0 for free">
          <input
            value={stakeNim}
            onChange={(e) => setStake(e.target.value)}
            inputMode="decimal"
            pattern="[0-9]*\.?[0-9]*"
            className="input font-mono"
          />
        </Field>

        {staked ? (
          <>
            <Field label="How the pot is split">
              <div className="flex flex-col gap-2">
                <RuleOption
                  active={payoutRule === 'equal_split'}
                  onClick={() => setRule('equal_split')}
                  title="Equal split"
                  body="Everyone who hits the target takes an equal share."
                />
                <RuleOption
                  active={payoutRule === 'top_streak'}
                  onClick={() => setRule('top_streak')}
                  title="Weighted by streak"
                  body="Finishers share the pot in proportion to their longest run."
                />
              </div>
            </Field>

            <Card className="border-warn/40 bg-warn/5">
              <div className="flex items-center justify-between gap-3">
                <Label>You are the treasury</Label>
                {wallet ? (
                  <Pill tone={wallet.verified ? 'sage' : 'warn'}>
                    {wallet.verified ? 'Verified' : 'Unverified'}
                  </Pill>
                ) : null}
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                Rezulv holds nothing. Entry fees arrive at your own address and you pay the winners
                from it when the challenge ends. Every stake and payout is checked against the
                chain and shown publicly on the challenge page, including anything you have not paid.
              </p>
              {wallet ? (
                <div className="mt-3">
                  <Label>Pot arrives at</Label>
                  <Identifier value={wallet.address} className="mt-1 block" />
                </div>
              ) : (
                <div className="mt-4">
                  {insideNimiqPay ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={connectWallet}
                      disabled={connecting}
                    >
                      {connecting ? 'Connecting…' : 'Connect Nimiq wallet'}
                    </Button>
                  ) : (
                    <OpenInNimiqPay reason="An entry fee has to land somewhere, so hosting a paid challenge needs your wallet address first. Setting the fee to zero hosts a free challenge from right here, no wallet involved." />
                  )}
                </div>
              )}
            </Card>
          </>
        ) : null}

        <Button type="submit" disabled={busy || !ready}>
          {busy ? 'Creating…' : staked ? 'Create staked challenge' : 'Create free challenge'}
        </Button>
      </form>

      <style>{`
        /* A hairline and a fill, nothing more. A field should read as a place
           to type, not as an object competing with the buttons. */
        .input {
          width: 100%;
          border-radius: 14px;
          border: 1px solid var(--color-line);
          background: var(--color-surface);
          padding: 12px 14px;
          font-size: 15px;
          color: var(--color-text);
          min-height: 48px;
        }
        .input::placeholder { color: var(--color-faint); }
      `}</style>
    </main>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <Label className="mb-2 block">{label}</Label>
      {children}
    </label>
  )
}

function RuleOption({
  active,
  onClick,
  title,
  body,
}: {
  active: boolean
  onClick: () => void
  title: string
  body: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[12px] border px-4 py-3 text-left transition-colors ${
        active ? 'border-sage bg-sage/10' : 'border-line bg-surface'
      }`}
    >
      <div className={`text-[14px] font-semibold ${active ? 'text-sage' : 'text-text'}`}>
        {title}
      </div>
      <div className="mt-1 text-[13px] leading-relaxed text-muted">{body}</div>
    </button>
  )
}
