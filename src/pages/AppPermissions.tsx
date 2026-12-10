import { useEffect, useState } from 'react'
import { errorRef } from '../lib/api'
import { confirmInXaman, refusalOf } from '../lib/confirm'
import { withKyc } from '../lib/kyc'
import { cachedPermissionInfo, destinationsOf, fetchPermissionInfo, rememberAddresses, savePermissions, typesOf, type PermissionInfo, type PermissionLists } from '../lib/permissions'
import { useSelectedApp } from '../lib/routes'
import { useStore } from '../lib/store'
import { toast } from '../lib/toast'
import { SharedAccessAlert } from './shared'
import { ApiAddresses } from './permissions/ApiAddresses'
import { AuthorisedAccounts } from './permissions/AuthorisedAccounts'
import { Destinations } from './permissions/Destinations'
import { TransactionTypes } from './permissions/TransactionTypes'
import { Alert, Button, Page, PageHeader } from '../components/ui'
import { faRotate, faUsers } from '../components/icons'

/**
 * The permissions of an application (the owner only):
 * - the transaction types it can request, and the destinations of its sign requests (lib/permissions.ts)
 * - the addresses that can use its API Key + API Secret
 * - the accounts that can manage it in the console
 */
export function AppPermissions() {
  const { app, appId, isOwner } = useSelectedApp()
  const patchAppDetails = useStore(s => s.patchAppDetails)

  // The stored lists. undefined: the API does not know the setting (the card is not shown)
  const savedTypes = app ? typesOf(app.details) : undefined
  const savedDestinations = app ? destinationsOf(app.details) : undefined
  const known = savedTypes !== undefined || savedDestinations !== undefined

  // The types per network and the suggestions. 'none': an API without the route
  // An answer of earlier in this visit is shown at once (the types per network change rarely); the new answer replaces it
  const [info, setInfo] = useState<PermissionInfo | 'none' | null>(() => cachedPermissionInfo(appId))
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!appId || !isOwner || !known) return
    let current = true
    setInfo(cachedPermissionInfo(appId))
    setLoadError(false)
    fetchPermissionInfo(appId)
      .then(result => {
        if (!current) return
        setInfo(result || 'none')
        // The lists of this moment (the application list can be older)
        if (result) {
          const details = useStore.getState().applications[appId]?.details
          patchAppDetails(appId, {
            ...(details?.payload_tx_types !== undefined ? { payload_tx_types: result.types.join(',') } : {}),
            ...(details?.payload_tx_destinations !== undefined ? { payload_tx_destinations: result.destinations.join(',') } : {}),
          })
        }
      })
      .catch(() => current && setLoadError(true))
    return () => {
      current = false
    }
  }, [appId, isOwner, known, attempt, patchAppDetails])

  if (!app) return null

  const catalog = info && info !== 'none' ? info : null
  const available = known && info !== 'none'

  // The addresses for the API Secret. undefined: an API without this list (the card is not shown)
  const addressInfo = catalog?.addresses

  // Saves one list. A change is confirmed in Xaman: the API decides, from the wished lists.
  const save = async (lists: Partial<PermissionLists>, what: string): Promise<boolean> => {
    let done = false
    try {
      // A change of the application: the account needs a KYC
      await withKyc('payload-permissions', async () => {
        const wished: PermissionLists = {
          types: lists.types ?? savedTypes ?? [],
          destinations: lists.destinations ?? savedDestinations ?? [],
          ...(addressInfo ? { addresses: lists.addresses ?? addressInfo.list } : {}),
        }
        const confirm = await confirmInXaman('payload-permissions', `Change the allowed ${what} of ${app.name}`, appId, wished)
        if (confirm === null) return
        const stored = await savePermissions(appId, lists, confirm)
        patchAppDetails(appId, {
          ...(stored.types ? { payload_tx_types: stored.types.join(',') } : {}),
          ...(stored.destinations ? { payload_tx_destinations: stored.destinations.join(',') } : {}),
        })
        if (stored.addresses) {
          // The stored list (the API gives an entry its one form), and a new look at the refused / used addresses
          const list = stored.addresses
          rememberAddresses(appId, list)
          setInfo(now => (now && now !== 'none' && now.addresses ? { ...now, addresses: { ...now.addresses, list } } : now))
          setAttempt(n => n + 1)
        }
        toast.success(`Allowed ${what} saved`)
        done = true
      })
    } catch (e) {
      toast.error(`Error saving the ${what}` + errorRef(e), refusalOf(e) || undefined)
    }
    return done
  }

  return (
    <Page>
      <PageHeader title="Permissions" subtitle={app.name} icon={faUsers} />

      {!isOwner ? (
        <>
          <SharedAccessAlert app={app} className="mb-4" />
          <p className="text-fg-2">
            As this application has been shared with you, you cannot share this application with additional people. Only the application owner can update the application
            permissions.
          </p>
        </>
      ) : (
        <>
          {available && loadError && (
            <Alert tone="danger" title="Could not load the transaction types and suggestions" className="mb-4">
              <Button size="sm" icon={faRotate} className="mt-1" onClick={() => setAttempt(attempt + 1)}>
                Try again
              </Button>
            </Alert>
          )}

          {/* A card starts again from the stored list when that list changes (a save, or a newer list of the API) */}
          {available && savedTypes !== undefined && (
            <TransactionTypes
              key={appId + ':types:' + savedTypes.join(',')}
              saved={savedTypes}
              info={catalog}
              loading={!catalog && !loadError}
              onSave={types => save({ types }, 'transaction types')}
              className="mb-6"
            />
          )}

          {available && savedDestinations !== undefined && (
            <Destinations
              key={appId + ':destinations:' + savedDestinations.join(',')}
              saved={savedDestinations}
              info={catalog}
              onSave={destinations => save({ destinations }, 'destinations')}
              className="mb-6"
            />
          )}

          {available && addressInfo && (
            <ApiAddresses
              key={appId + ':addresses:' + addressInfo.list.join(',')}
              appId={appId}
              info={addressInfo}
              onSave={addresses => save({ addresses }, 'Backend API IP addresses')}
              className="mb-6"
            />
          )}

          <AuthorisedAccounts key={appId} app={app} appId={appId} />
        </>
      )}
    </Page>
  )
}
