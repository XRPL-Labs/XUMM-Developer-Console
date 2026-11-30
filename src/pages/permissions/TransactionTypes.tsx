/**
 * The transaction types the application can request. An empty list: all types.
 */
import { useState } from 'react'
import type { PermissionInfo } from '../../lib/permissions'
import { sameList } from '../../lib/permissions'
import { toast } from '../../lib/toast'
import { Alert, Button, Card, CardBody, CardHeader, Code, Spinner } from '../../components/ui'
import { Icon, faFloppyDisk, faListCheck, faPlus, faRightToBracket, faXmark } from '../../components/icons'
import { QuickAdd } from './QuickAdd'
import { TypePicker } from './TypePicker'

export function TransactionTypes({
  saved,
  info,
  loading,
  onSave,
  className,
}: {
  // The stored list
  saved: string[]
  // The types per network and the suggestions. null: not loaded (yet)
  info: PermissionInfo | null
  loading: boolean
  // Resolves true when the list is saved
  onSave: (types: string[]) => Promise<boolean>
  className?: string
}) {
  const [selected, setSelected] = useState<string[]>(saved)
  const [picker, setPicker] = useState(false)
  const [saving, setSaving] = useState(false)

  const changed = !sameList(selected, saved)
  const always = info?.always || []
  const max = info?.limits.types ?? 100

  // Sign in only: a list with only the type that is always allowed. An empty list is every type, so an application
  // that only does sign in needs this entry to say so.
  const signInType = always[0]
  const signInOnly = selected.length > 0 && selected.every(t => always.includes(t))

  const add = (types: string[]) => {
    // A real type in the list: the sign in entry is not needed any more (sign in stays allowed)
    const next = selected.filter(t => !always.includes(t))
    for (const type of types) {
      if (next.includes(type) || always.includes(type)) continue
      if (next.length >= max) {
        toast.error(`At most ${max} transaction types`)
        break
      }
      next.push(type)
    }
    setSelected(next)
  }

  const persist = async () => {
    setSaving(true)
    try {
      await onSave(selected)
    } finally {
      setSaving(false)
    }
  }

  const suggestions = (info?.suggestions.types || []).filter(s => !selected.includes(s.type) && !always.includes(s.type))

  return (
    <Card className={className}>
      <CardHeader
        title="Transaction types"
        icon={faListCheck}
        description="The transaction types this application can request a signature for. A sign request of another type is refused."
      />
      <CardBody>
        {selected.length === 0 && (
          <Alert tone="warning" title="All transaction types are allowed" className="mb-4">
            This application can request a signature for every transaction type. If its credentials get into other hands, any kind of sign request can be made in the
            name of your application. Add the types your application uses.
          </Alert>
        )}
        {signInOnly && (
          <Alert tone="info" title="Sign in only" className="mb-4">
            This application can only request a sign in. A sign request for a transaction of any type is refused.
          </Alert>
        )}

        <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2 py-1.5 shadow-sm">
          {selected.length === 0 && <span className="px-1 text-[13px] text-faint">No types in the list: every type is allowed.</span>}
          {selected.map(type => (
            <span key={type} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-surface-2 py-0.5 pr-1 pl-2 font-mono text-[12px] font-medium break-all text-fg-2">
              {type}
              <button
                type="button"
                className="rounded p-0.5 text-muted hover:bg-surface-3 hover:text-fg"
                aria-label={`Remove ${type}`}
                onClick={() => setSelected(selected.filter(t => t !== type))}
              >
                <Icon icon={faXmark} className="text-[10px]" />
              </button>
            </span>
          ))}
        </div>

        {always.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            {always.map((type, i) => (
              <span key={type}>
                {i > 0 && ', '}
                <Code className="!text-[11px]">{type}</Code>
              </span>
            ))}{' '}
            {always.length === 1 ? 'is' : 'are'} always allowed.
          </p>
        )}

        <QuickAdd sample={info?.suggestions.sample || 0} items={signInOnly ? [] : suggestions.map(s => ({ key: s.type, label: s.type, count: s.count }))} onAdd={add} />

        {/* The last sign requests are all a sign in: offer sign in only */}
        {selected.length === 0 && signInType && info && info.suggestions.sample > 0 && info.suggestions.types.length === 0 && info.suggestions.signIn > 0 && (
          <p className="mt-3 text-xs text-muted">
            Your last {info.suggestions.sample === 1 ? 'sign request is a sign in' : `${info.suggestions.sample} sign requests are all a sign in`}. If your application only signs users in:{' '}
            <button type="button" className="link" onClick={() => setSelected([signInType])}>
              allow sign in only
            </button>
            .
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={faPlus} disabled={!info} onClick={() => setPicker(true)}>
              Add
              {loading && <Spinner className="size-3" />}
            </Button>
            {selected.length === 0 && signInType && (
              <Button icon={faRightToBracket} onClick={() => setSelected([signInType])}>
                Sign in only
              </Button>
            )}
          </div>
          <Button variant="primary" icon={faFloppyDisk} disabled={!changed} loading={saving} onClick={persist}>
            Save
          </Button>
        </div>
      </CardBody>

      {info && <TypePicker open={picker} onClose={() => setPicker(false)} networks={info.networks} have={selected} always={always} room={Math.max(0, max - selected.length)} onAdd={add} />}
    </Card>
  )
}
