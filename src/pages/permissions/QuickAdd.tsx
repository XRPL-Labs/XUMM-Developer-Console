/**
 * Suggestions from the last sign requests of the application: one button per value that is not in the list yet.
 */
import type { ReactNode } from 'react'
import { Icon, faPlus } from '../../components/icons'

export type QuickAddItem = { key: string; label: ReactNode; count: number }

export function QuickAdd({ sample, items, onAdd, disabled }: { sample: number; items: QuickAddItem[]; onAdd: (keys: string[]) => void; disabled?: boolean }) {
  if (sample < 1 || items.length === 0) return null

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-xs text-muted">
      <span className="mr-0.5">
        Seen in your last {sample === 1 ? 'sign request' : `${sample} sign requests`}:
      </span>
      {items.map(item => (
        <button
          key={item.key}
          type="button"
          disabled={disabled}
          title={`Add ${item.key} (seen in ${item.count} of the last ${sample})`}
          onClick={() => onAdd([item.key])}
          className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-dashed border-line-strong bg-surface px-2 py-0.5 font-mono text-[12px] font-medium text-fg-2 transition outline-none hover:border-brand-500 hover:text-brand-700 focus-visible:ring-4 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:border-brand-400 dark:hover:text-brand-300"
        >
          <Icon icon={faPlus} className="shrink-0 text-[9px]" />
          <span className="break-all">{item.label}</span>
          <span className="tabular font-sans font-normal text-faint">· {item.count}</span>
        </button>
      ))}
      {items.length > 1 && (
        <button type="button" disabled={disabled} className="link ml-1 disabled:opacity-50" onClick={() => onAdd(items.map(i => i.key))}>
          Add all
        </button>
      )}
    </div>
  )
}
