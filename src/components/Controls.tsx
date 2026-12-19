import { useEffect, useState } from 'react'
import type {
  AnswerValue, DateRange, DateRangesQuestion, MinMaxQuestion, MultiQuestion, NumberQuestion,
  PriorityLevel, PriorityQuestion, Question, ScaleQuestion, SingleQuestion, TextQuestion,
} from '../data/types'

interface Props<Q extends Question> {
  q: Q
  value: AnswerValue | undefined
  onChange: (v: AnswerValue | undefined) => void
}

export function TextControl({ q, value, onChange }: Props<TextQuestion>) {
  const common = {
    id: `q-${q.id}`,
    className: 'input',
    value: (value as string) ?? '',
    placeholder: q.placeholder,
    maxLength: q.maxLength,
    onChange: (e: { target: { value: string } }) =>
      onChange(e.target.value === '' ? undefined : e.target.value),
  }
  return (
    <div>
      {q.type === 'longtext' ? <textarea rows={4} {...common} /> : <input type="text" autoComplete="off" {...common} />}
      {q.maxLength && <div className="counter">{((value as string) ?? '').length}/{q.maxLength}</div>}
    </div>
  )
}

export function SingleControl({ q, value, onChange }: Props<SingleQuestion>) {
  return (
    <div className="options" role="radiogroup" aria-labelledby={`t-${q.id}`}>
      {q.options.map((o) => {
        const on = value === o.value
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on}
            className={`option${on ? ' on' : ''}`}
            onClick={() => onChange(on ? undefined : o.value)}>
            {o.emoji && <span className="emoji" aria-hidden>{o.emoji}</span>}
            <span className="opt-text">{o.label}{o.hint && <small>{o.hint}</small>}</span>
          </button>
        )
      })}
    </div>
  )
}

export function MultiControl({ q, value, onChange }: Props<MultiQuestion>) {
  const sel = (value as string[]) ?? []
  const toggle = (v: string) => {
    let next: string[]
    if (sel.includes(v)) next = sel.filter((x) => x !== v)
    else if (v === q.exclusive) next = [v]
    else next = [...sel.filter((x) => x !== q.exclusive), v]
    onChange(next.length ? next : undefined)
  }
  const full = q.max !== undefined && sel.filter((x) => x !== q.exclusive).length >= q.max
  return (
    <div>
      <div className="options grid" role="group" aria-labelledby={`t-${q.id}`}>
        {q.options.map((o) => {
          const on = sel.includes(o.value)
          const disabled = !on && full && o.value !== q.exclusive
          return (
            <button key={o.value} type="button" aria-pressed={on} disabled={disabled}
              className={`option${on ? ' on' : ''}`} onClick={() => toggle(o.value)}>
              {o.emoji && <span className="emoji" aria-hidden>{o.emoji}</span>}
              <span className="opt-text">{o.label}</span>
            </button>
          )
        })}
      </div>
      {q.max && <div className="counter">{sel.filter((x) => x !== q.exclusive).length}/{q.max} elegidos</div>}
    </div>
  )
}

/** Campo numérico que permite borrar y escribir sin saltos raros. */
function NumberField({ id, value, onChange, placeholder, label }: {
  id: string; value: number | null | undefined; onChange: (n: number | null) => void
  placeholder?: string; label?: string
}) {
  const [text, setText] = useState(value == null ? '' : String(value))
  useEffect(() => {
    // Sincroniza si el valor cambia desde fuera (p. ej. ayuda para indecisos)
    setText((t) => (Number(t.replace(',', '.')) === value ? t : value == null ? '' : String(value)))
  }, [value])
  return (
    <input id={id} className="input number" type="text" inputMode="numeric" aria-label={label}
      value={text} placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '')
        setText(t)
        const n = t === '' ? null : Number(t.replace(',', '.'))
        onChange(n === null || Number.isNaN(n) ? null : n)
      }} />
  )
}

export function NumberControl({ q, value, onChange }: Props<NumberQuestion>) {
  return (
    <div className="with-unit">
      <NumberField id={`q-${q.id}`} value={value as number | undefined} placeholder={q.placeholder}
        label={q.title} onChange={(n) => onChange(n === null ? undefined : n)} />
      {q.unit && <span className="unit">{q.unit}</span>}
    </div>
  )
}

export function MinMaxControl({ q, value, onChange }: Props<MinMaxQuestion>) {
  const v = (value as { min: number | null; max: number | null }) ?? { min: null, max: null }
  const set = (k: 'min' | 'max', n: number | null) => {
    const next = { ...v, [k]: n }
    onChange(next.min === null && next.max === null ? undefined : next)
  }
  return (
    <div className="minmax">
      <label>Mínimo
        <div className="with-unit"><NumberField id={`q-${q.id}-min`} value={v.min} placeholder="—" label="Mínimo" onChange={(n) => set('min', n)} /><span className="unit">{q.unit}</span></div>
      </label>
      <label>Máximo
        <div className="with-unit"><NumberField id={`q-${q.id}-max`} value={v.max} placeholder="—" label="Máximo" onChange={(n) => set('max', n)} /><span className="unit">{q.unit}</span></div>
      </label>
    </div>
  )
}

export function DateRangesControl({ q, value, onChange }: Props<DateRangesQuestion>) {
  const ranges = (value as DateRange[]) ?? []
  const today = new Date().toISOString().slice(0, 10)
  const update = (i: number, patch: Partial<DateRange>) =>
    onChange(ranges.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="ranges">
      {ranges.map((r, i) => (
        <div key={i} className="range card">
          <label>Desde<input className="input" type="date" min={today} value={r.from}
            onChange={(e) => update(i, { from: e.target.value, to: r.to && r.to < e.target.value ? e.target.value : r.to })} /></label>
          <label>Hasta<input className="input" type="date" min={r.from || today} value={r.to}
            onChange={(e) => update(i, { to: e.target.value })} /></label>
          <button type="button" className="link danger" onClick={() => {
            const next = ranges.filter((_, j) => j !== i)
            onChange(next.length ? next : undefined)
          }}>Quitar periodo</button>
        </div>
      ))}
      <button type="button" className="btn ghost" onClick={() => onChange([...ranges, { from: '', to: '' }])}>
        ＋ {q.addLabel}
      </button>
    </div>
  )
}

export function ScaleControl({ q, value, onChange }: Props<ScaleQuestion>) {
  const m = (value as Record<string, number>) ?? {}
  const set = (k: string, n: number) => {
    const next = { ...m }
    if (next[k] === n) delete next[k]; else next[k] = n
    onChange(Object.keys(next).length ? next : undefined)
  }
  return (
    <div className="scale-list">
      {q.items.map((it) => (
        <div key={it.value} className="scale-row card">
          <div className="scale-label" id={`s-${q.id}-${it.value}`}><span aria-hidden>{it.emoji}</span> {it.label}</div>
          <div className="scale" role="radiogroup" aria-labelledby={`s-${q.id}-${it.value}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={m[it.value] === n}
                aria-label={`${n} de 5`}
                className={`dot${m[it.value] === n ? ' on' : ''}${m[it.value] >= n ? ' fill' : ''}`}
                onClick={() => set(it.value, n)}>{n}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

const LEVELS: { v: PriorityLevel; label: string }[] = [
  { v: 'imprescindible', label: 'Imprescindible' },
  { v: 'negociable', label: 'Negociable' },
  { v: 'prescindible', label: 'Prescindible' },
]

export function PriorityControl({ q, value, onChange }: Props<PriorityQuestion>) {
  const m = (value as Record<string, PriorityLevel>) ?? {}
  const set = (k: string, lvl: PriorityLevel) => {
    const next = { ...m }
    if (next[k] === lvl) delete next[k]; else next[k] = lvl
    onChange(Object.keys(next).length ? next : undefined)
  }
  return (
    <div className="scale-list">
      {q.items.map((it) => (
        <div key={it.value} className="scale-row card">
          <div className="scale-label" id={`p-${q.id}-${it.value}`}><span aria-hidden>{it.emoji}</span> {it.label}</div>
          <div className="segmented" role="radiogroup" aria-labelledby={`p-${q.id}-${it.value}`}>
            {LEVELS.map((l) => (
              <button key={l.v} type="button" role="radio" aria-checked={m[it.value] === l.v}
                className={`seg ${l.v}${m[it.value] === l.v ? ' on' : ''}`}
                onClick={() => set(it.value, l.v)}>{l.label}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function QuestionControl(p: Props<Question>) {
  const { q } = p
  switch (q.type) {
    case 'text': case 'longtext': return <TextControl {...p} q={q} />
    case 'single': return <SingleControl {...p} q={q} />
    case 'multi': return <MultiControl {...p} q={q} />
    case 'number': return <NumberControl {...p} q={q} />
    case 'minmax': return <MinMaxControl {...p} q={q} />
    case 'dateRanges': return <DateRangesControl {...p} q={q} />
    case 'scale': return <ScaleControl {...p} q={q} />
    case 'priority': return <PriorityControl {...p} q={q} />
  }
}
