/**
 * The accounts the owner shared the application with: they can manage it in the console.
 */
import { useState } from 'react'
import { api, errorRef } from '../../lib/api'
import { confirmInXaman, refusalOf } from '../../lib/confirm'
import { withKyc } from '../../lib/kyc'
import { useStore, type App } from '../../lib/store'
import { toast } from '../../lib/toast'
import { AccountInput } from '../../components/AccountInput'
import { Button, Card, CardBody, CardHeader } from '../../components/ui'
import { faFloppyDisk, faUsers } from '../../components/icons'

const sharedWith = (value: unknown): string[] => (typeof value === 'string' && value !== '' ? value.split(',') : [])

export function AuthorisedAccounts({ app, appId, className }: { app: App; appId: string; className?: string }) {
  const knownAccounts = useStore(s => s.sharedAccounts)
  const patchAppDetails = useStore(s => s.patchAppDetails)

  const [selected, setSelected] = useState<string[]>(() => sharedWith(app.details.application_shared_with))
  const [saved, setSaved] = useState<string[]>(selected)
  const [saving, setSaving] = useState(false)

  const changed = [...selected].sort().join('') !== [...saved].sort().join('')

  const persist = async () => {
    setSaving(true)
    try {
      const added = selected.filter(account => !saved.includes(account))
      const save = async () => {
        // Access for one more account is a dangerous action: confirmed in Xaman (null: cancelled)
        const confirm = added.length > 0 ? await confirmInXaman('add-co-owner', `Give ${added.length === 1 ? added[0] : added.length + ' accounts'} access to ${app.name}`, appId, selected) : undefined
        if (confirm === null) return
        await api('POST', 'console/known-shared-accounts', { app: appId, sharedWith: selected, ...(confirm ? { confirm } : {}) })
        setSaved([...selected])
        patchAppDetails(appId, { application_shared_with: selected.join(',') })
        toast.success('Permissions saved')
      }
      // Access for one more account: the account that is signed in needs a KYC. To take access away needs none.
      if (added.length > 0) await withKyc('add-co-owner', save)
      else await save()
    } catch (e) {
      toast.error('Error saving the permissions' + errorRef(e), refusalOf(e) || undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className={className}>
      <CardHeader title="Authorised accounts" icon={faUsers} description="The accounts that can manage this application in the Developer Console." />
      <CardBody>
        <p className="mb-4 text-fg-2">
          Enter one or more r-addresses allowed to manage this application. The account owner <b>will not</b> receive an invitation/notification: it is up to you to inform
          the account owner.
        </p>

        <AccountInput value={selected} onChange={setSelected} suggestions={knownAccounts} placeholder="Enter any (signed in) r-address allowed to manage this application." />

        <div className="mt-4 flex justify-end">
          <Button variant="primary" icon={faFloppyDisk} disabled={!changed} loading={saving} onClick={persist}>
            Save
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
