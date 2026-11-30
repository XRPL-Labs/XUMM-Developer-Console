/**
 * The accounts a sign request of the application can have as Destination. An empty list: all destinations.
 */
import { useState } from 'react'
import type { PermissionInfo } from '../../lib/permissions'
import { sameList } from '../../lib/permissions'
import { toast } from '../../lib/toast'
import { AccountInput } from '../../components/AccountInput'
import { Button, Card, CardBody, CardHeader } from '../../components/ui'
import { faFloppyDisk, faLocationDot } from '../../components/icons'
import { QuickAdd } from './QuickAdd'

export function Destinations({
  saved,
  info,
  onSave,
  className,
}: {
  // The stored list
  saved: string[]
  // The suggestions. null: not loaded (yet)
  info: PermissionInfo | null
  // Resolves true when the list is saved
  onSave: (destinations: string[]) => Promise<boolean>
  className?: string
}) {
  const [selected, setSelected] = useState<string[]>(saved)
  const [saving, setSaving] = useState(false)

  const changed = !sameList(selected, saved)
  const max = info?.limits.destinations ?? 100

  const add = (accounts: string[]) => {
    const next = [...selected]
    for (const account of accounts) {
      if (next.includes(account)) continue
      if (next.length >= max) {
        toast.error(`At most ${max} accounts`)
        break
      }
      next.push(account)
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

  const suggestions = (info?.suggestions.destinations || []).filter(s => !selected.includes(s.account))

  return (
    <Card className={className}>
      <CardHeader
        title="Destination addresses"
        icon={faLocationDot}
        description="If a sign request has a Destination, only these accounts are accepted. An empty list: every destination is accepted."
      />
      <CardBody>
        <AccountInput value={selected} onChange={setSelected} max={max} placeholder="Enter the r-addresses your application sends to. Empty: every destination." />

        {info?.suggestions.flexibleDestinations && info.suggestions.sample > 0 ? (
          <p className="mt-3 text-xs text-muted">
            The last {info.suggestions.sample} sign requests of this application went to many different destinations: a list of destinations is probably not for this
            application.
          </p>
        ) : (
          <QuickAdd sample={info?.suggestions.sample || 0} items={suggestions.map(s => ({ key: s.account, label: s.account, count: s.count }))} onAdd={add} />
        )}

        <div className="mt-4 flex justify-end">
          <Button variant="primary" icon={faFloppyDisk} disabled={!changed} loading={saving} onClick={persist}>
            Save
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
