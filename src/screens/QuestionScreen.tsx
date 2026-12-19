import { useEffect, useRef, useState } from 'react'
import type { Answer, Answers, AnswerValue, Block, DateRange, Question } from '../data/types'
import { QuestionControl } from '../components/Controls'
import { HelpPanel } from '../components/HelpPanel'
import { KindBadge } from '../components/KindBadge'
import { ProgressBar } from '../components/ProgressBar'
import { isFilled, overlappingRanges, validateAnswer } from '../lib/validation'

interface Props {
  block: Block
  question: Question
  index: number
  total: number
  answers: Answers
  returnToReview: boolean
  onAnswer: (id: string, a: Answer | undefined) => void
  onBack: () => void
  onNext: () => void
}

export function QuestionScreen({ block, question: q, index, total, answers, returnToReview, onAnswer, onBack, onNext }: Props) {
  const [tried, setTried] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const a = answers[q.id]
  const error = validateAnswer(q, a, answers)
  const unsure = a?.status === 'unsure'

  useEffect(() => {
    setTried(false)
    titleRef.current?.focus()
    window.scrollTo({ top: 0 })
  }, [q.id])

  const setValue = (v: AnswerValue | undefined) =>
    onAnswer(q.id, v === undefined ? undefined : { status: 'answered', value: v })

  const next = () => {
    if (error) { setTried(true); return }
    onNext()
  }

  // Aviso (no bloqueante) de incoherencia entre fechas disponibles e imposibles
  let warning: string | null = null
  if (q.id === 'fechas_imposibles') {
    const get = (id: string) => (answers[id]?.status === 'answered' ? (answers[id] as { value: DateRange[] }).value : [])
    if (overlappingRanges(get('fechas_disponibles'), get('fechas_imposibles')).length)
      warning = 'Algún periodo imposible se solapa con uno que marcaste como disponible. Se tomará como imposible; si no es así, corrígelo.'
  }

  return (
    <main className="screen">
      <ProgressBar current={index + 1} total={total} label={`${block.emoji} ${block.title}`} />
      <section className="question" aria-live="polite">
        <div className="badges"><KindBadge kind={q.kind} />{!q.required && <span className="badge opt">Opcional</span>}</div>
        <h1 id={`t-${q.id}`} ref={titleRef} tabIndex={-1}>{q.title}</h1>
        {q.description && <p className="desc">{q.description}</p>}

        <div className={unsure ? 'dimmed' : ''}>
          <QuestionControl q={q} value={a?.status === 'answered' ? a.value : undefined} onChange={setValue} />
        </div>

        {q.allowUnsure && (
          <button type="button" aria-pressed={unsure} className={`unsure${unsure ? ' on' : ''}`}
            onClick={() => onAnswer(q.id, unsure ? undefined : { status: 'unsure' })}>
            {unsure ? '✓ ' : ''}No lo tengo claro todavía
          </button>
        )}
        {q.help && (
          <HelpPanel help={q.help} onPick={setValue} onLeaveOpen={() => onAnswer(q.id, { status: 'unsure' })} />
        )}

        {warning && <p className="warn" role="status">⚠️ {warning}</p>}
        {tried && error && <p className="error" role="alert">{error}</p>}
      </section>

      <nav className="bottom-nav">
        <button type="button" className="btn ghost" onClick={onBack}>Atrás</button>
        <button type="button" className="btn primary" onClick={next}>
          {returnToReview ? 'Volver a la revisión'
            : index + 1 === total ? 'Revisar respuestas'
            : !a || (a.status === 'answered' && !isFilled(q, a.value)) ? 'Saltar' : 'Siguiente'}
        </button>
      </nav>
    </main>
  )
}
