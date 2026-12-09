/**
 * A list of accounts (r-addresses): a text field with one label per account. An account is added with Enter, a comma,
 * Tab, or a paste of one or more accounts.
 * With `validate` the list has another kind of entry (for example IP addresses): `invalid` is the message for an
 * entry that is refused, `unit` the word for the entries.
 */
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { isValidClassicAddress } from 'ripple-address-codec'
import { toast } from '../lib/toast'
import { Code, cx } from './ui'
import { Icon, faXmark } from './icons'

export function AccountInput({
  value,
  onChange,
  suggestions = [],
  placeholder,
  max,
  disabled,
  validate = isValidClassicAddress,
  invalid = { title: 'Invalid r-address entered', hint: 'Check for typos, white space, etc. Addresses are case sensitive.' },
  unit = 'accounts',
}: {
  value: string[]
  onChange: (accounts: string[]) => void
  // Accounts to offer in a list under the field
  suggestions?: string[]
  placeholder?: string
  // The most accounts the list can have
  max?: number
  disabled?: boolean
  validate?: (entry: string) => boolean
  invalid?: { title: string; hint: string }
  unit?: string
}) {
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const offered = useMemo(
    () => suggestions.filter(a => !value.includes(a) && a.toLowerCase().includes(text.trim().toLowerCase())),
    [suggestions, value, text],
  )

  const add = (raw: string) => {
    const accounts = raw
      .split(/[,\s]+/)
      .map(a => a.trim())
      .filter(Boolean)

    const next = [...value]
    for (const account of accounts) {
      if (!validate(account)) {
        toast.error(
          invalid.title,
          <>
            <q>
              <Code>{account}</Code>
            </q>
            <br />
            {invalid.hint}
          </>,
        )
      } else if (max !== undefined && !next.includes(account) && next.length >= max) {
        toast.error(`At most ${max} ${unit}`)
        break
      } else if (!next.includes(account)) {
        next.push(account)
      }
    }
    onChange(next)
    setText('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',' || e.key === 'Tab') && text.trim() !== '') {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && text === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text')
    if (/[,\s]/.test(pasted.trim())) {
      e.preventDefault()
      add(text + pasted)
    }
  }

  return (
    <div className="relative">
      <div
        className={cx(
          'flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2 py-1.5 shadow-sm',
          focused && 'border-brand-500 ring-4 ring-[var(--ring)]',
          disabled && 'opacity-60',
        )}
        onClick={() => input.current?.focus()}
      >
        {value.map(account => (
          <span key={account} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-surface-2 py-0.5 pr-1 pl-2 font-mono text-[12px] font-medium break-all text-fg-2">
            {account}
            <button
              type="button"
              className="rounded p-0.5 text-muted hover:bg-surface-3 hover:text-fg"
              aria-label={`Remove ${account}`}
              disabled={disabled}
              onClick={e => {
                e.stopPropagation()
                onChange(value.filter(a => a !== account))
              }}
            >
              <Icon icon={faXmark} className="text-[10px]" />
            </button>
          </span>
        ))}
        <input
          ref={input}
          value={text}
          disabled={disabled}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            if (text.trim() !== '') add(text)
          }}
          placeholder={value.length === 0 ? placeholder : ''}
          className="min-w-40 flex-1 bg-transparent px-1 py-1 font-mono text-[13px] text-fg outline-none placeholder:font-sans placeholder:text-faint max-lg:text-base"
          spellCheck={false}
          autoComplete="off"
        />
        {value.length > 0 && !disabled && (
          <button type="button" className="rounded-md p-1.5 text-muted hover:bg-surface-3 hover:text-fg" aria-label="Clear all" title="Clear all" onClick={() => onChange([])}>
            <Icon icon={faXmark} />
          </button>
        )}
      </div>

      {focused && offered.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-lg">
          {offered.map(account => (
            <li key={account}>
              <button
                type="button"
                className="flex w-full rounded-lg px-2.5 py-2 text-left font-mono text-[12.5px] text-fg-2 hover:bg-surface-3 hover:text-fg"
                // Before the blur of the input: the list is gone by the time of a click
                onMouseDown={e => {
                  e.preventDefault()
                  add(account)
                }}
              >
                {account}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
