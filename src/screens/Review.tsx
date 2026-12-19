import type { Answers } from '../data/types'
import type { QuestionContext } from '../data/questionnaire'
import { visibleQuestions } from '../data/questionnaire'
import { KindBadge } from '../components/KindBadge'
import { formatAnswer } from '../lib/report'
import { validateAnswer } from '../lib/validation'

export function Review({ answers, ctx, onEdit, onBack, onFinish }: {
  answers: Answers
  ctx?: QuestionContext
  onEdit: (index: number) => void
  onBack: () => void
  onFinish: () => void
}) {
  const items = visibleQuestions(answers, ctx)
  const errors = items
    .map((x, i) => ({ i, err: validateAnswer(x.question, answers[x.question.id], answers) }))
    .filter((x) => x.err)
  const pending = items.filter((x) => formatAnswer(x.question, answers[x.question.id]) === 'Sin responder').length

  let lastBlock = ''
  return (
    <main className="screen">
      <h1>Revisa tus respuestas</h1>
      <p className="desc">Toca cualquier respuesta para cambiarla.{pending > 0 && ` Tienes ${pending} sin responder: no pasa nada, el organizador las verá como «sin responder».`}</p>
      {errors.length > 0 && (
        <p className="error" role="alert">Hay {errors.length} respuesta(s) que corregir antes de generar el informe. Están marcadas en rojo.</p>
      )}
      <div className="review-list">
        {items.map(({ block, question: q }, i) => {
          const head = block.id !== lastBlock ? <h2 key={`h-${block.id}`}>{block.emoji} {block.title}</h2> : null
          lastBlock = block.id
          const text = formatAnswer(q, answers[q.id])
          const err = validateAnswer(q, answers[q.id], answers)
          return (
            <div key={q.id}>
              {head}
              <button type="button" className={`review-item${err ? ' has-error' : ''}`} onClick={() => onEdit(i)}>
                <span className="r-q">{q.title}</span>
                <span className={`r-a${text === 'Sin responder' ? ' muted' : ''}`}>{text}</span>
                <span className="r-meta"><KindBadge kind={q.kind} />{err && <span className="r-err">{err}</span>}<span className="r-edit">Editar ✎</span></span>
              </button>
            </div>
          )
        })}
      </div>
      <nav className="bottom-nav">
        <button type="button" className="btn ghost" onClick={onBack}>Atrás</button>
        <button type="button" className="btn primary" disabled={errors.length > 0} onClick={onFinish}>Generar mi informe</button>
      </nav>
    </main>
  )
}
