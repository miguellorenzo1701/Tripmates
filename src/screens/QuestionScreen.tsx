import { useEffect, useRef, useState } from 'react'
import type { Answer, Answers, AnswerValue, Block, IndecisionHint, Question } from '../data/types'
import { QuestionControl } from '../components/Controls'
import { HelpPanel } from '../components/HelpPanel'
import { KindBadge } from '../components/KindBadge'
import { ProgressBar } from '../components/ProgressBar'
import { isFilled, validateAnswer } from '../lib/validation'

interface Props {
  block: Block
  blockIndex: number
  blockCount: number
  question: Question
  index: number
  total: number
  answers: Answers
  hints: Record<string, IndecisionHint>
  returnToReview: boolean
  onAnswer: (id: string, a: Answer | undefined) => void
  onHint: (id: string, h: IndecisionHint | undefined) => void
  onBack: () => void
  onNext: () => void
}

export function QuestionScreen(p: Props) {
  const { block, question: q, answers } = p
  const [tried, setTried] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const a = answers[q.id]
  const error = validateAnswer(q, a, answers)
  const unsure = a?.status === 'unsure'
  const empty = !a || (a.status === 'answered' && !isFilled(q, a.value))
  const allowUnsure = q.allowUnsure !== false && !q.required

  useEffect(() => {
    setTried(false)
    titleRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [q.id])

  const setValue = (v: AnswerValue | undefined) =>
    p.onAnswer(q.id, v === undefined ? undefined : { status: 'answered', value: v })

  const next = () => {
    if (error) { setTried(true); return }
    p.onNext()
  }

  return (
    <main className="screen">
      <ProgressBar current={p.index + 1} total={p.total}
        label={`${block.emoji} ${block.title} · pantalla ${p.blockIndex + 1}/${p.blockCount}`} />
      {block.intro && <p className="block-intro">{block.intro}</p>}
      <section className="question">
        <div className="badges"><KindBadge kind={q.kind} /></div>
        <h1 id={`t-${q.id}`} ref={titleRef} tabIndex={-1}>{q.title}</h1>
        {q.description && <p className="desc">{q.description}</p>}

        <div className={unsure ? 'dimmed' : ''} onClickCapture={() => { if (unsure) p.onAnswer(q.id, undefined) }}>
          <QuestionControl q={q} value={a?.status === 'answered' ? a.value : undefined} onChange={setValue} />
        </div>

        {allowUnsure && (
          <button type="button" aria-pressed={unsure} className={`unsure${unsure ? ' on' : ''}`}
            onClick={() => p.onAnswer(q.id, unsure ? undefined : { status: 'unsure' })}>
            {unsure ? '✓ No lo sé (toca para quitar)' : 'No lo sé'}
          </button>
        )}
        {unsure && q.dilemma && (
          <HelpPanel dilemma={q.dilemma} hint={p.hints[q.dilemma.id]} onHint={(h) => p.onHint(q.dilemma!.id, h)} />
        )}

        {tried && error && <p className="error" role="alert">{error}</p>}
        {!tried && error && q.validate && !empty && <p className="warn" role="status">⚠️ {error}</p>}
      </section>

      <nav className="bottom-nav">
        <button type="button" className="btn ghost" onClick={p.onBack}>Atrás</button>
        <button type="button" className="btn primary" onClick={next}>
          {p.returnToReview ? 'Volver a la revisión'
            : p.index + 1 === p.total ? 'Revisar respuestas'
            : empty && !q.required ? 'Saltar' : 'Siguiente'}
        </button>
      </nav>
    </main>
  )
}
