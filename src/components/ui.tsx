import type { ReactNode } from 'react'
import { useCollapsed } from '../hooks/useLayout'

export const btn = 'rounded border px-3 py-1 text-sm disabled:opacity-40 dark:border-zinc-700'
export const iconBtn = 'rounded px-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800'
export const inputCls =
  'mt-1 rounded border px-2 py-1 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'

export function Panel({
  title,
  children,
  actions,
  id,
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
  /** Stable id for saving collapsed state; defaults to the title. */
  id?: string
}) {
  const [collapsed, setCollapsed] = useCollapsed(id ?? title)
  return (
    <section aria-label={title} className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
      <div className={`flex items-center gap-2 ${collapsed ? '' : 'mb-3'}`}>
        <button
          className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
        >
          {collapsed ? '▸' : '▾'}
        </button>
        <h2 className="text-sm font-semibold text-zinc-500">{title}</h2>
        {!collapsed && <div className="ml-auto flex gap-2">{actions}</div>}
      </div>
      {!collapsed && children}
    </section>
  )
}

export function NumberField(props: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex flex-col text-xs">
      {props.label}
      <input
        type="number"
        min={0}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className={`${inputCls} w-24`}
      />
    </label>
  )
}
