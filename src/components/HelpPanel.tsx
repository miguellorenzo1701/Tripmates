import { useState } from 'react'
import type { AnswerValue, IndecisionHelp } from '../data/types'

/** Ayuda para indecisos: alternativas concretas, sin presionar. */
export function HelpPanel({ help, onPick, onLeaveOpen }: {
  help: IndecisionHelp
  onPick: (v: AnswerValue) => void
  onLeaveOpen: () => void
}) {
  const [open, setOpen] = useState(false)
  if (!open)
    return <button type="button" className="link help-toggle" onClick={() => setOpen(true)}>🤔 ¿Dudas? Te ayudo a decidir</button>
  return (
    <div className="help card">
      <p className="help-intro">{help.intro}</p>
      {help.alternatives.map((alt) => (
        <div key={alt.label} className="alt">
          <strong>{alt.label}</strong>
          <div className="pros">👍 {alt.pros}</div>
          <div className="cons">👎 {alt.cons}</div>
          <button type="button" className="btn small" onClick={() => { onPick(alt.value); setOpen(false) }}>
            Me quedo con esta
          </button>
        </div>
      ))}
      <div className="help-actions">
        <button type="button" className="link" onClick={() => { onLeaveOpen(); setOpen(false) }}>
          Prefiero dejarlo abierto
        </button>
        <button type="button" className="link" onClick={() => setOpen(false)}>Cerrar</button>
      </div>
    </div>
  )
}
