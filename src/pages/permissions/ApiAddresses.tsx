/**
 * The addresses that can use the API Key + API Secret of the application: IPv4 / IPv6 addresses and blocks.
 * An empty list: every address. A call from another address is refused, with an answer that names the address.
 * The card shows the last addresses that were refused (with the valid secret) and that used the secret, so the
 * developer can add the addresses of the own backend with one click.
 */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { addressInList, blockOf64, isAddressEntry } from '../../lib/addresses'
import { timeAgo } from '../../lib/format'
import type { AddressInfo } from '../../lib/permissions'
import { sameList } from '../../lib/permissions'
import { appPath } from '../../lib/routes'
import { toast } from '../../lib/toast'
import { AccountInput } from '../../components/AccountInput'
import { Alert, Button, Card, CardBody, CardHeader, Code } from '../../components/ui'
import { Icon, faFloppyDisk, faNetworkWired, faPlus } from '../../components/icons'

const ago = (seconds: number) => (seconds > 0 ? timeAgo(new Date(seconds * 1000)) : '')

// One address to add: the address, and for IPv6 also its /64 block (a server often has changing addresses in one /64)
function AddAddress({ address, last, onAdd }: { address: string; last: number; onAdd: (entry: string) => void }) {
  const block = blockOf64(address)
  const chip = 'inline-flex max-w-full items-center gap-1.5 rounded-md border border-dashed border-line-strong bg-surface px-2 py-0.5 font-mono text-[12px] font-medium text-fg-2 transition outline-none hover:border-brand-500 hover:text-brand-700 focus-visible:ring-4 focus-visible:ring-[var(--ring)] dark:hover:border-brand-400 dark:hover:text-brand-300'
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1">
      <button type="button" className={chip} title={`Add ${address}`} onClick={() => onAdd(address)}>
        <Icon icon={faPlus} className="shrink-0 text-[9px]" />
        <span className="break-all">{address}</span>
        {last > 0 && <span className="font-sans font-normal text-faint">· {ago(last)}</span>}
      </button>
      {block !== '' && (
        <button type="button" className={chip} title={`Add the block ${block}`} onClick={() => onAdd(block)}>
          <Icon icon={faPlus} className="shrink-0 text-[9px]" />
          /64
        </button>
      )}
    </span>
  )
}

function Seen({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-xs text-muted">
      <span className="mr-0.5">{label}</span>
      {children}
    </div>
  )
}

export function ApiAddresses({
  appId,
  info,
  onSave,
  className,
}: {
  appId: string
  // The stored list, and the last addresses that were refused / that used the API Secret
  info: AddressInfo
  // Resolves true when the list is saved
  onSave: (addresses: string[]) => Promise<boolean>
  className?: string
}) {
  const saved = info.list
  const [selected, setSelected] = useState<string[]>(saved)
  const [saving, setSaving] = useState(false)

  const changed = !sameList(selected, saved)

  const add = (entry: string) => {
    if (selected.includes(entry)) return
    if (selected.length >= info.limit) return void toast.error(`At most ${info.limit} addresses`)
    setSelected([...selected, entry])
  }

  const persist = async () => {
    setSaving(true)
    try {
      await onSave(selected)
    } finally {
      setSaving(false)
    }
  }

  // Refused with the valid API Secret, and not in the list of this moment
  const blocked = info.blocked.filter(entry => selected.length > 0 && !addressInList(selected, entry.address))
  // Used the API Secret, and not in the list of this moment
  const unlisted = info.used.filter(entry => !addressInList(selected, entry.address))
  // A changed list that would refuse these addresses, which used the secret: a warning before the save (after it,
  // an address that calls again is in the refused ones)
  const lockedOut = changed && selected.length > 0 ? unlisted : []

  return (
    <Card className={className}>
      <CardHeader
        title="Backend API - IP Restrictions"
        icon={faNetworkWired}
        description="Calls with your API Key and API Secret are only accepted from these addresses. An empty list: every address is accepted."
      />
      <CardBody>
        <AccountInput
          value={selected}
          onChange={setSelected}
          max={info.limit}
          validate={isAddressEntry}
          invalid={{ title: 'Invalid address entered', hint: 'Enter an IPv4 or IPv6 address, or a block like 203.0.113.0/24 or 2001:db8:1::/48.' }}
          unit="addresses"
          placeholder="Enter the addresses of your backend (IPv4, IPv6, or a block like 203.0.113.0/24). Empty: every address."
        />

        {blocked.length > 0 && (
          <Seen label="Refused, with your valid API Secret:">
            {blocked.map(entry => (
              <AddAddress key={entry.address} address={entry.address} last={entry.last} onAdd={add} />
            ))}
          </Seen>
        )}
        {blocked.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            Add an address only when it is an address of your backend. An address that you do not know means that another party has your API Secret:{' '}
            <Link className="link" to={appPath(appId)}>
              regenerate it
            </Link>
            .
          </p>
        )}

        {selected.length === 0 && info.used.length > 0 && (
          <Seen label="Used your API Secret recently:">
            {info.used.map(entry => (
              <AddAddress key={entry.address} address={entry.address} last={entry.last} onAdd={add} />
            ))}
          </Seen>
        )}

        {lockedOut.length > 0 && (
          <Alert tone="warning" title="Calls from these addresses will be refused" className="mt-4">
            <p>
              {lockedOut.length === 1 ? 'This address' : 'These addresses'} used your API Secret recently and {lockedOut.length === 1 ? 'is' : 'are'} not in the list. If{' '}
              {lockedOut.length === 1 ? 'it is' : 'they are'} of your backend, add {lockedOut.length === 1 ? 'it' : 'them'} before you save.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {lockedOut.map(entry => (
                <AddAddress key={entry.address} address={entry.address} last={entry.last} onAdd={add} />
              ))}
            </div>
          </Alert>
        )}

        <p className="mt-3 text-xs text-muted">
          A call from another address is refused (<Code>403</Code>, code <Code>817</Code>): the answer names the address. A change is active{' '}
          {info.seconds > 0 ? `within ${info.seconds} seconds` : 'immediately'}.
          {!info.backendOnly && (
            <>
              {' '}
              This list is for calls with the API Secret. Sign requests can still be created from a browser (JWT): turn on{' '}
              <Link className="link" to={appPath(appId)}>
                Backend payload creation only
              </Link>{' '}
              to close that route.
            </>
          )}
        </p>

        <div className="mt-4 flex justify-end">
          <Button variant="primary" icon={faFloppyDisk} disabled={!changed} loading={saving} onClick={persist}>
            Save
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
