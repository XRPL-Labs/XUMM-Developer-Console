/**
 * The dialog to add transaction types: all types, per network, with a filter.
 * A type is allowed by its name, on every network: a network section shows where a type exists.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react'
import type { PermissionNetwork } from '../../lib/permissions'
import { Badge, Button, Input, cx } from '../../components/ui'
import { Icon, faFlask, faListCheck, faMagnifyingGlass, faNetworkWired, faXmark } from '../../components/icons'

// The part of a name that the filter matched
const marked = (name: string, query: string): ReactNode => {
  const at = query === '' ? -1 : name.toLowerCase().indexOf(query)
  if (at < 0) return name
  return (
    <>
      {name.slice(0, at)}
      <mark className="rounded-[3px] bg-brand-100 text-brand-800 dark:bg-brand-400/25 dark:text-brand-200">{name.slice(at, at + query.length)}</mark>
      {name.slice(at + query.length)}
    </>
  )
}

export function TypePicker({
  open,
  onClose,
  networks,
  have: haveNow,
  always,
  room,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  networks: PermissionNetwork[]
  // The types that are in the list already
  have: string[]
  // The types that are always allowed
  always: string[]
  // How many types the list can still take
  room: number
  onAdd: (types: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  // The list at the moment the dialog opened: the dialog does not change while it closes
  const [have, setHave] = useState<string[]>(haveNow)

  // A new dialog starts empty
  useEffect(() => {
    if (open) {
      setQuery('')
      setPicked([])
      setHave(haveNow)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = query.trim().toLowerCase()

  // The list with the sections: a button above it brings the section of a network to the top
  const list = useRef<HTMLDivElement>(null)
  const jumpTo = (key: string) => {
    const section = [...(list.current?.querySelectorAll<HTMLElement>('section[data-network]') || [])].find(s => s.dataset.network === key)
    if (list.current && section) list.current.scrollTo({ top: section.offsetTop, behavior: 'smooth' })
  }

  // Per network: the types that match the filter (a filter of 3+ characters that matches the name of the network: all)
  const sections = useMemo(
    () =>
      networks
        .map(network => {
          const all = network.types.filter(t => !always.includes(t))
          const byName = q.length >= 3 && network.name.toLowerCase().includes(q)
          return { network, all, shown: q === '' || byName ? all : all.filter(t => t.toLowerCase().includes(q)) }
        })
        .filter(s => s.shown.length > 0 || (q === '' && s.network.unavailable)),
    [networks, always, q],
  )

  const selectable = (types: string[]) => types.filter(t => !have.includes(t))
  const visible = [...new Set(sections.flatMap(s => selectable(s.shown)))]
  const over = picked.length > room

  const toggle = (type: string) => setPicked(picked.includes(type) ? picked.filter(t => t !== type) : [...picked, type])
  const setMany = (types: string[], on: boolean) => setPicked(on ? [...new Set([...picked, ...types])] : picked.filter(t => !types.includes(t)))

  const submit = () => {
    if (picked.length === 0 || over) return
    onAdd(picked)
    onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] transition duration-200 data-[closed]:opacity-0 dark:bg-black/60" />
      <div className="fixed inset-0 flex items-end justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center">
        <DialogPanel
          transition
          className="flex h-[min(44rem,calc(100dvh-2rem))] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl transition duration-200 data-[closed]:translate-y-2 data-[closed]:opacity-0 sm:data-[closed]:translate-y-0 sm:data-[closed]:scale-95"
        >
          <div className="flex items-center gap-3.5 border-b border-line bg-surface-2 px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-[17px] text-white shadow-sm dark:bg-brand-500">
              <Icon icon={faListCheck} />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-[15px] font-semibold text-fg">Add transaction types</DialogTitle>
              <div className="text-[13px] text-fg-2">A type you add is allowed on every network.</div>
            </div>
            <button type="button" className="rounded-md p-2 text-muted hover:bg-surface-3 hover:text-fg" aria-label="Close" onClick={onClose}>
              <Icon icon={faXmark} />
            </button>
          </div>

          <div className="border-b border-line px-5 py-3">
            <div className="relative">
              <Icon icon={faMagnifyingGlass} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[13px] text-faint" />
              <Input
                autoFocus
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  // Ctrl / Cmd + Enter: add. Enter with one match: select it.
                  if (e.metaKey || e.ctrlKey) submit()
                  else if (visible.length === 1) toggle(visible[0])
                }}
                placeholder="Filter: type a part of the name, e.g. offer"
                className="pl-9 font-mono placeholder:font-sans"
                spellCheck={false}
                autoComplete="off"
                aria-label="Filter the transaction types"
              />
            </div>

            {sections.length > 1 && (
              <nav className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Go to a network">
                {sections.map(({ network, shown }) => (
                  <button
                    key={network.key}
                    type="button"
                    onClick={() => jumpTo(network.key)}
                    title={network.custom ? `Your custom network${network.chain_id !== undefined ? ` · chain id ${network.chain_id}` : ''}` : undefined}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium whitespace-nowrap text-fg-2 shadow-sm transition outline-none hover:bg-surface-3 hover:text-fg focus-visible:ring-4 focus-visible:ring-[var(--ring)]"
                  >
                    <Icon icon={network.custom ? faFlask : faNetworkWired} className={cx('text-[11px]', network.custom ? 'text-violet-600 dark:text-violet-400' : 'text-muted')} />
                    {network.name}
                    <span className="tabular text-muted">{shown.length}</span>
                  </button>
                ))}
              </nav>
            )}
          </div>

          <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {sections.length === 0 ? (
              <div className="px-6 py-12 text-center text-[13px] text-muted">
                No transaction type matches <q className="font-mono text-fg-2">{query.trim()}</q>.
              </div>
            ) : (
              sections.map(({ network, all, shown }) => {
                const free = selectable(shown)
                const allPicked = free.length > 0 && free.every(t => picked.includes(t))
                return (
                  <section key={network.key} data-network={network.key}>
                    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-line bg-surface-2/95 px-5 py-2 backdrop-blur">
                      <Icon icon={network.custom ? faFlask : faNetworkWired} className={cx('text-[13px]', network.custom ? 'text-violet-600 dark:text-violet-400' : 'text-muted')} />
                      <h3 className="text-[13px] font-semibold text-fg">{network.name}</h3>
                      {network.custom && (
                        <Badge tone="violet">
                          Your custom network{network.chain_id !== undefined ? ` · chain id ${network.chain_id}` : ''}
                        </Badge>
                      )}
                      {all.length > 0 && (
                        <span className="tabular text-xs text-muted">
                          {q === '' || shown.length === all.length ? `${all.length} ${all.length === 1 ? 'type' : 'types'}` : `${shown.length} of ${all.length}`}
                        </span>
                      )}
                      {free.length > 1 && (
                        <button type="button" className="ml-auto text-xs font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setMany(free, !allPicked)}>
                          {allPicked ? 'Clear' : q === '' ? 'Select all' : 'Select these'}
                        </button>
                      )}
                    </header>

                    {network.custom && shown.length > 0 && (
                      <p className="px-5 pt-2.5 text-xs text-muted">Types that only your custom network has (the XRP Ledger does not have them).</p>
                    )}
                    {!network.custom && network !== networks[0] && shown.length > 0 && <p className="px-5 pt-2.5 text-xs text-muted">Types that the XRP Ledger does not have.</p>}

                    {shown.length === 0 ? (
                      <p className="px-5 py-3 text-xs text-muted">The node of this network did not answer: its transaction types are not known at the moment.</p>
                    ) : (
                      <ul className="grid gap-x-2 px-3 py-2 sm:grid-cols-2">
                        {shown.map(type => {
                          const added = have.includes(type)
                          return (
                            <li key={type}>
                              <label
                                className={cx(
                                  'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5',
                                  added ? 'cursor-default opacity-60' : 'cursor-pointer hover:bg-surface-3',
                                )}
                              >
                                <input
                                  type="checkbox"
                                  className="size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
                                  checked={added || picked.includes(type)}
                                  disabled={added}
                                  onChange={() => toggle(type)}
                                />
                                <span className="min-w-0 font-mono text-[12.5px] font-medium break-all text-fg">{marked(type, q)}</span>
                                {added && <span className="ml-auto shrink-0 text-[11px] text-muted">in the list</span>}
                              </label>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </section>
                )
              })
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-5 py-3.5">
            <div className={cx('text-[13px]', over ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-muted')} aria-live="polite">
              {over ? `Too many: the list can take ${room} more ${room === 1 ? 'type' : 'types'}` : picked.length === 0 ? 'Nothing selected' : `${picked.length} selected`}
            </div>
            <div className="flex gap-2">
              <Button onClick={onClose}>Cancel</Button>
              <Button variant="primary" disabled={picked.length === 0 || over} onClick={submit}>
                {picked.length === 0 ? 'Add types' : `Add ${picked.length} ${picked.length === 1 ? 'type' : 'types'}`}
              </Button>
            </div>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  )
}
