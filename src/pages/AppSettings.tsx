import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { api, errorRef } from '../lib/api'
import { confirmInXaman, refusalOf } from '../lib/confirm'
import { withKyc } from '../lib/kyc'
import { cachedPermissionInfo, destinationsOf, fetchPermissionInfo, typesOf } from '../lib/permissions'
import { appPath, useSelectedApp } from '../lib/routes'
import { useStore } from '../lib/store'
import { toast } from '../lib/toast'
import { AppForm } from './AppForm'
import { SharedAccessAlert } from './shared'
import { Badge, Button, Card, CardBody, CardHeader, Code, Confirm, CopyButton, Page, PageHeader, Row, Toggle, cx } from '../components/ui'
import { faCubes, faGear, faPen, faRotate, faShieldHalved, faTrash, faTriangleExclamation } from '../components/icons'

// A read only list of labels, with a link to the page where the owner changes it. More than `max` labels: the rest as a number.
function AllowedList({ values, max, empty, onEdit }: { values: string[]; max: number; empty: ReactNode; onEdit?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {values.length === 0 && empty}
        {values.slice(0, max).map(value => (
          <Code key={value}>{value}</Code>
        ))}
        {values.length > max && <span className="text-xs text-muted">and {values.length - max} more</span>}
      </div>
      {onEdit && (
        <Button size="sm" icon={faPen} onClick={onEdit}>
          Edit
        </Button>
      )}
    </div>
  )
}

export function AppSettings() {
  const { app, isOwner } = useSelectedApp()
  const fetchApps = useStore(s => s.fetchApps)
  const patchAppDetails = useStore(s => s.patchAppDetails)
  const navigate = useNavigate()
  const [newSecret, setNewSecret] = useState('')
  const [savingBackendOnly, setSavingBackendOnly] = useState(false)
  // The addresses that can use the API Secret (undefined: not known yet, or an API without this list)
  const [allowedAddresses, setAllowedAddresses] = useState<string[] | undefined>(undefined)

  // The owner can go to the Permissions page from here: its data (the types per network, the suggestions) is asked
  // ahead, so that page is ready when it opens. Only when the API knows the setting.
  const ownedAppId = app && isOwner && app.details.payload_tx_types !== undefined ? app.details.application_uuidv4 : ''
  useEffect(() => {
    let current = true
    setAllowedAddresses(ownedAppId ? cachedPermissionInfo(ownedAppId)?.addresses?.list : undefined)
    if (ownedAppId) {
      void fetchPermissionInfo(ownedAppId)
        .then(info => current && setAllowedAddresses(info?.addresses?.list))
        .catch(() => {})
    }
    return () => {
      current = false
    }
  }, [ownedAppId])

  if (!app) return null
  const appId = app.details.application_uuidv4

  // Backend payload creation only: 1 on (developer), 2 on (automatic), 3 off (developer), 0 never set.
  // Not in the details: the API does not know the setting
  const backendOnlyValue = app.details.payload_create_backend_only
  const backendOnlyKnown = backendOnlyValue !== undefined && backendOnlyValue !== null
  const backendOnly = backendOnlyValue === 1 || backendOnlyValue === 2

  // The transaction types and the destinations the application can request (empty: all). The owner changes them on
  // the Permissions page. Not in the details: the API does not know the setting
  const allowedTypes = typesOf(app.details)
  const allowedDestinations = destinationsOf(app.details)
  const editPermissions = isOwner ? () => navigate(appPath(appId, 'permissions')) : undefined

  const setBackendOnly = async (on: boolean) => {
    setSavingBackendOnly(true)
    try {
      // A change of the application: the account needs a KYC
      await withKyc('backend-only', async () => {
        // To turn it off is a dangerous action: confirmed in Xaman (null: cancelled). To turn it on needs none.
        const confirm = on ? undefined : await confirmInXaman('backend-only-off', 'Turn off Backend payload creation only for ' + app.name, appId)
        if (confirm === null) return
        await api('PATCH', 'console/app/' + appId, { backendOnly: on, ...(confirm ? { confirm } : {}) })
        patchAppDetails(appId, { payload_create_backend_only: on ? 1 : 3 })
        toast.success(on ? 'Backend payload creation only: on' : 'Backend payload creation only: off')
      })
    } catch (e) {
      toast.error('Error updating the setting' + errorRef(e), refusalOf(e) || undefined)
    }
    setSavingBackendOnly(false)
  }

  const regenerateSecret = async () => {
    try {
      // A change of the application: the account needs a KYC
      await withKyc('regenerate-secret', async () => {
        // A dangerous action: confirmed in Xaman (null: cancelled)
        const confirm = await confirmInXaman('regenerate-secret', 'Regenerate the API Secret of ' + app.name, appId)
        if (confirm === null) return
        const response = await api('PATCH', 'console/app/' + appId, { regenerateSecret: true, ...(confirm ? { confirm } : {}) })
        setNewSecret(response.credentials.secret)
        toast.success('Secret regenerated')
      })
    } catch (e) {
      toast.error('Error regenerating secret' + errorRef(e), refusalOf(e) || undefined)
    }
  }

  const destroyApp = async () => {
    try {
      // A dangerous action: confirmed in Xaman (null: cancelled)
      const confirm = await confirmInXaman('remove-app', 'Remove the application ' + app.name, appId)
      if (confirm === null) return
      await api('DELETE', 'console/app/' + appId, { removeApp: true, ...(confirm ? { confirm } : {}) })
      toast.success(`Application ${app.name} has been removed`)
      navigate('/')
      void fetchApps().catch(() => {})
    } catch (e) {
      toast.error('Error destroying app' + errorRef(e), refusalOf(e) || undefined)
    }
  }

  return (
    <Page>
      <PageHeader title="Settings" subtitle={app.name} icon={faCubes} />

      {!isOwner && <SharedAccessAlert app={app} className="mb-5" />}

      <p className="mb-4 text-fg-2">
        You can find your API Key below, for reference purposes.{' '}
        {isOwner
          ? 'If your API Secret is compromised or lost, you can regenerate your API Secret. You will have to update your API Secret in your application.'
          : 'If your API Secret is compromised or lost, please contact the owner/creator of this application. They can regenerate the API Secret.'}
      </p>

      <Card>
        <CardHeader title="Application credentials" icon={faShieldHalved} />
        <div className="divide-y divide-line">
          <Row label="API Key">
            <div className="flex flex-wrap items-center gap-2">
              <Code className="!text-brand-700 dark:!text-brand-300">{appId}</Code>
              <CopyButton text={appId} />
            </div>
          </Row>
          {isOwner && (
            <Row label="API Secret" className={cx(newSecret !== '' && 'bg-amber-50 dark:bg-amber-400/5')}>
              <div className="flex flex-wrap items-center gap-2">
                {newSecret === '' ? (
                  <>
                    <Code className="!text-faint">××××××××-××××-××××-××××-××××××××××××</Code>
                    <Confirm
                      title="Are you sure you want to regenerate your API Secret?"
                      description="You will have to update your secret in your application!"
                      confirmLabel="Yes, regenerate"
                      onConfirm={regenerateSecret}
                      size="sm"
                      icon={faRotate}
                    >
                      Regenerate
                    </Confirm>
                  </>
                ) : (
                  <>
                    <Code className="!text-rose-700 dark:!text-rose-300">{newSecret}</Code>
                    <CopyButton text={newSecret} />
                  </>
                )}
              </div>
            </Row>
          )}
          {backendOnlyKnown && (
            <Row label="Payload creation">
              <Toggle
                checked={backendOnly}
                onChange={on => void setBackendOnly(on)}
                disabled={savingBackendOnly}
                label="Backend payload creation only"
                description={
                  <>
                    When on, sign requests (payloads) can only be created by your backend, with the API Key and API Secret. Payload creation from the browser (JWT: client
                    side only / OAuth2 flow) is refused. This is <strong className="font-semibold text-fg-2">much safer</strong>: nobody can create sign requests in your
                    name with only your public API Key. <strong className="font-semibold text-fg-2">Highly advised.</strong> Requires a backend.
                    {backendOnlyValue === 2 && (
                      <span className="mt-1 block text-emerald-700 dark:text-emerald-400">Turned on automatically: this application creates its payloads from a backend.</span>
                    )}
                  </>
                }
              />
            </Row>
          )}
          {allowedTypes !== undefined && (
            <Row label="Allowed transaction types" hint="Sign requests of another type are refused.">
              <AllowedList
                values={allowedTypes}
                max={16}
                empty={
                  <Badge tone="amber" icon={faTriangleExclamation}>
                    All transaction types
                  </Badge>
                }
                onEdit={editPermissions}
              />
            </Row>
          )}
          {allowedDestinations !== undefined && (
            <Row label="Allowed destinations" hint="For sign requests with a Destination.">
              <AllowedList values={allowedDestinations} max={6} empty={<Badge>All destinations</Badge>} onEdit={editPermissions} />
            </Row>
          )}
          {allowedAddresses !== undefined && (
            <Row label="Backend API - IP Restrictions" hint="Calls with the API Secret from another address are refused.">
              <AllowedList values={allowedAddresses} max={6} empty={<Badge>All addresses</Badge>} onEdit={editPermissions} />
            </Row>
          )}
        </div>
      </Card>

      <p className="mt-6 mb-4 text-fg-2">
        To update your application settings (visible for your users), change the values below and press the <q>Update application</q> button. Settings will take effect
        immediately after saving the changes.
      </p>

      <Card>
        <CardHeader title="Application details" icon={faGear} />
        <CardBody>
          <AppForm app={app} />
        </CardBody>
      </Card>

      {isOwner && (
        <Card className="mt-6 border-rose-200 dark:border-rose-500/30">
          <CardHeader title="Danger zone" />
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-fg-2">If you no longer wish to use this app, you can destroy this application.</p>
            <Confirm
              title="Are you sure you want to destroy this app?"
              description="You will no longer be able to submit sign requests, and existing sign request will no longer be accessible!"
              confirmLabel="Yes, destroy this app"
              onConfirm={destroyApp}
              icon={faTrash}
            >
              Destroy
            </Confirm>
          </CardBody>
        </Card>
      )}
    </Page>
  )
}
