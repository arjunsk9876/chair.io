import { useState } from 'react'
import { btn, inputCls } from './ui'

/** Asks once per device who is using it, so every change carries an author. */
export function NameGate({ onSave }: { onSave: (name: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <form
      className="mx-auto mt-10 flex max-w-sm flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) onSave(value)
      }}
    >
      <label className="flex flex-col text-sm">
        Your name
        <span className="text-xs text-zinc-500">Shown on every note and change you make on this device.</span>
        <input value={value} onChange={(e) => setValue(e.target.value)} className={inputCls} autoFocus />
      </label>
      <button className={btn}>Continue</button>
    </form>
  )
}
