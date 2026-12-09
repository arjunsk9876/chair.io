import type { ReactNode } from 'react'

export const btn = 'rounded border px-3 py-1 text-sm disabled:opacity-40 dark:border-zinc-700'
export const iconBtn = 'rounded px-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800'
export const inputCls =
  'mt-1 rounded border px-2 py-1 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'

export function Panel({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section aria-label={title} className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-semibold text-zinc-500">{title}</h2>
        <div className="ml-auto flex gap-2">{actions}</div>
      </div>
      {children}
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
