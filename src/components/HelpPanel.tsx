import type { Dilemma, IndecisionHint } from '../data/types'

/**
 * Ayuda para indecisos. La elección se guarda como PISTA para el organizador,
 * nunca como respuesta a la pregunta (no se infiere nada).
 */
export function HelpPanel({ dilemma, hint, onHint }: {
  dilemma: Dilemma
  hint: IndecisionHint | undefined
  onHint: (h: IndecisionHint | undefined) => void
}) {
  const pick = (eleccion: string) =>
    onHint(hint?.eleccion === eleccion ? undefined : { dilema: dilemma.prompt, eleccion })
  const opt = (o: Dilemma['a']) => {
    const on = hint?.eleccion === o.label
    return (
      <button type="button" aria-pressed={on} className={`alt${on ? ' on' : ''}`} onClick={() => pick(o.label)}>
        <strong>{o.label}</strong>
        <span className="pros">👍 {o.pros}</span>
        <span className="cons">👎 {o.cons}</span>
      </button>
    )
  }
  return (
    <div className="help card" role="group" aria-label="Ayuda para decidir">
      <p className="help-intro">🤔 Sin prisa. Quizá te ayude esto: {dilemma.prompt}</p>
      <div className="alts">{opt(dilemma.a)}{opt(dilemma.b)}</div>
      <div className="help-actions">
        <button type="button" className={`chip${hint?.eleccion === 'me_da_igual' ? ' on' : ''}`} onClick={() => pick('me_da_igual')}>Me da igual, las dos me valen</button>
        <button type="button" className={`chip${hint?.eleccion === 'abierto' ? ' on' : ''}`} onClick={() => pick('abierto')}>Prefiero dejarlo abierto</button>
      </div>
      <p className="note">Tu respuesta a la pregunta seguirá siendo «No lo sé». Esto solo es una pista para el organizador.</p>
    </div>
  )
}
