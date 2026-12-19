import { useEffect, useState } from 'react'
import type {
  AnswerValue, DateRange, DateRangesQuestion, MultiQuestion, NumberQuestion, Question,
  RangeQuestion, RankedQuestion, ScaleQuestion, SingleQuestion, TextQuestion, TipoVentana,
  Triple, Veto, VetoQuestion,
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
    'aria-labelledby': `t-${q.id}`,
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
  const count = sel.filter((x) => x !== q.exclusive).length
  const full = q.max !== undefined && count >= q.max
  return (
    <div>
      <div className="options grid" role="group" aria-labelledby={`t-${q.id}`}>
        {q.options.map((o) => {
          const on = sel.includes(o.value)
          const disabled = !on && full && o.value !== q.exclusive
          return (
            <button key={o.value} type="button" aria-pressed={on} disabled={disabled}
              className={`option${on ? ' on' : ''}${o.value === q.exclusive ? ' wide' : ''}`} onClick={() => toggle(o.value)}>
              {o.emoji && <span className="emoji" aria-hidden>{o.emoji}</span>}
              <span className="opt-text">{o.label}</span>
            </button>
          )
        })}
      </div>
      {q.max && <div className="counter">{count}/{q.max} elegidos</div>}
    </div>
  )
}

/** Campo numérico entero que permite borrar y escribir sin saltos raros. */
function NumberField({ id, value, onChange, placeholder, label }: {
  id: string; value: number | null | undefined; onChange: (n: number | null) => void
  placeholder?: string; label?: string
}) {
  const [text, setText] = useState(value == null ? '' : String(value))
  useEffect(() => {
    setText((t) => (t !== '' && Number(t) === value ? t : value == null ? '' : String(value)))
  }, [value])
  return (
    <input id={id} className="input number" type="text" inputMode="numeric" pattern="[0-9]*" aria-label={label}
      value={text} placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, '').slice(0, 6)
        setText(t)
        onChange(t === '' ? null : Number(t))
      }} />
  )
}

export function NumberControl({ q, value, onChange }: Props<NumberQuestion>) {
  return (
    <div>
      <div className="with-unit">
        <NumberField id={`q-${q.id}`} value={value as number | undefined} placeholder={q.placeholder}
          label={q.title} onChange={(n) => onChange(n === null ? undefined : n)} />
        {q.unit && <span className="unit">{q.unit}</span>}
      </div>
      {q.shortcuts && (
        <div className="chips" aria-label="Atajos">
          {q.shortcuts.map((s) => (
            <button key={s} type="button" className={`chip${value === s ? ' on' : ''}`} onClick={() => onChange(s)}>
              {s.toLocaleString('es-ES')}{q.unit === '€' ? ' €' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function RangeControl({ q, value, onChange }: Props<RangeQuestion>) {
  const v = (value as Triple) ?? { min: null, ideal: null, max: null }
  const set = (k: keyof Triple, n: number | null) => {
    const next = { ...v, [k]: n }
    onChange(next.min === null && next.ideal === null && next.max === null ? undefined : next)
  }
  const field = (k: keyof Triple, label: string) => (
    <label key={k}>{label}
      <NumberField id={`q-${q.id}-${k}`} value={v[k]} placeholder="—" label={`${label} (${q.unit})`} onChange={(n) => set(k, n)} />
    </label>
  )
  return (
    <div>
      <div className="triple">{field('min', 'Mínimo')}{field('ideal', 'Ideal')}{field('max', 'Máximo')}</div>
      <div className="counter left">En {q.unit}, de {q.min} a {q.max}. Deja en blanco lo que no tengas claro.</div>
    </div>
  )
}

const TIPOS: { v: TipoVentana; label: string }[] = [
  { v: 'perfecta', label: 'Me viene perfecto' },
  { v: 'posible', label: 'Puedo' },
  { v: 'condicionada', label: 'Con condiciones' },
]

export function DateRangesControl({ q, value, onChange }: Props<DateRangesQuestion>) {
  const ranges = (value as DateRange[] | undefined) ?? []
  const none = Array.isArray(value) && value.length === 0
  const today = new Date().toISOString().slice(0, 10)
  const minD = q.minDate && q.minDate > today ? q.minDate : today
  const maxD = q.maxDate
  const update = (i: number, patch: Partial<DateRange>) =>
    onChange(ranges.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="ranges">
      {ranges.map((r, i) => (
        <div key={i} className="range card">
          <label>Desde<input className="input" type="date" min={minD} max={maxD} value={r.from}
            onChange={(e) => update(i, { from: e.target.value, to: r.to && r.to < e.target.value ? e.target.value : r.to })} /></label>
          <label>Hasta<input className="input" type="date" min={r.from || minD} max={maxD} value={r.to}
            onChange={(e) => update(i, { to: e.target.value })} /></label>
          {q.withType && (
            <div className="segmented full" role="radiogroup" aria-label="¿Cómo te viene este periodo?">
              {TIPOS.map((t) => (
                <button key={t.v} type="button" role="radio" aria-checked={r.tipo === t.v}
                  className={`seg${r.tipo === t.v ? ' on neutral' : ''}`}
                  onClick={() => update(i, { tipo: t.v, condicion: t.v === 'condicionada' ? r.condicion : undefined })}>{t.label}</button>
              ))}
            </div>
          )}
          {r.tipo === 'condicionada' && (
            <input className="input full" type="text" maxLength={120} placeholder="¿Qué condición? Ej.: si me dan el viernes"
              value={r.condicion ?? ''} onChange={(e) => update(i, { condicion: e.target.value || undefined })} />
          )}
          <button type="button" className="link danger full-left" onClick={() => {
            const next = ranges.filter((_, j) => j !== i)
            onChange(next.length ? next : undefined)
          }}>Quitar periodo</button>
        </div>
      ))}
      <button type="button" className="btn ghost"
        onClick={() => onChange([...ranges, { from: '', to: '', ...(q.withType ? { tipo: 'posible' as const } : {}) }])}>
        ＋ {q.addLabel}
      </button>
      {q.noneLabel && ranges.length === 0 && (
        <button type="button" aria-pressed={none} className={`option${none ? ' on' : ''}`}
          onClick={() => onChange(none ? undefined : [])}>
          <span className="emoji" aria-hidden>👍</span><span className="opt-text">{q.noneLabel}</span>
        </button>
      )}
    </div>
  )
}

export function ScaleControl({ q, value, onChange }: Props<ScaleQuestion>) {
  const m = (value as Record<string, number | 'no_lo_se'>) ?? {}
  const set = (k: string, n: number | 'no_lo_se') => {
    const next = { ...m }
    if (next[k] === n) delete next[k]; else next[k] = n
    onChange(Object.keys(next).length ? next : undefined)
  }
  return (
    <div className="scale-list">
      {q.items.map((it) => {
        const cur = m[it.value]
        return (
          <div key={it.value} className="scale-row card">
            <div className="scale-label" id={`s-${q.id}-${it.value}`}><span aria-hidden>{it.emoji}</span> {it.label}</div>
            <div className="scale" role="radiogroup" aria-labelledby={`s-${q.id}-${it.value}`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={cur === n} aria-label={`${n} de 5`}
                  className={`dot${cur === n ? ' on' : ''}${typeof cur === 'number' && cur >= n ? ' fill' : ''}`}
                  onClick={() => set(it.value, n)}>{n}</button>
              ))}
              <button type="button" role="radio" aria-checked={cur === 'no_lo_se'} aria-label="No lo sé"
                className={`dot q${cur === 'no_lo_se' ? ' on' : ''}`} onClick={() => set(it.value, 'no_lo_se')}>?</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function RankedControl({ q, value, onChange }: Props<RankedQuestion>) {
  const sel = (value as string[]) ?? []
  const toggle = (v: string) => {
    const next = sel.includes(v) ? sel.filter((x) => x !== v) : sel.length < q.max ? [...sel, v] : sel
    onChange(next.length ? next : undefined)
  }
  return (
    <div>
      <div className="options grid" role="group" aria-labelledby={`t-${q.id}`}>
        {q.items.map((o) => {
          const pos = sel.indexOf(o.value)
          const disabled = pos < 0 && sel.length >= q.max
          return (
            <button key={o.value} type="button" aria-pressed={pos >= 0} disabled={disabled}
              aria-label={pos >= 0 ? `${o.label}, prioridad ${pos + 1}` : o.label}
              className={`option${pos >= 0 ? ' on' : ''}`} onClick={() => toggle(o.value)}>
              {pos >= 0 ? <span className="rank" aria-hidden>{pos + 1}</span> : <span className="emoji" aria-hidden>{o.emoji}</span>}
              <span className="opt-text">{o.label}</span>
            </button>
          )
        })}
      </div>
      <div className="counter">{sel.length}/{q.max} elegidas · toca de nuevo para quitar</div>
    </div>
  )
}

export function VetoControl({ q, value, onChange }: Props<VetoQuestion>) {
  const list = (value as Veto[]) ?? []
  const [draft, setDraft] = useState('')
  const add = () => {
    const t = draft.trim()
    if (!t || list.length >= q.max || list.some((v) => v.texto.toLowerCase() === t.toLowerCase())) return
    onChange([...list, { texto: t, excluyente: true }])
    setDraft('')
  }
  const update = (i: number, excluyente: boolean) => onChange(list.map((v, j) => (j === i ? { ...v, excluyente } : v)))
  return (
    <div className="ranges">
      {list.map((v, i) => (
        <div key={v.texto} className="card veto">
          <strong>{v.texto}</strong>
          <div className="segmented two" role="radiogroup" aria-label={`¿Cómo de firme es lo de ${v.texto}?`}>
            <button type="button" role="radio" aria-checked={v.excluyente} className={`seg${v.excluyente ? ' on imprescindible' : ''}`} onClick={() => update(i, true)}>No iría nunca</button>
            <button type="button" role="radio" aria-checked={!v.excluyente} className={`seg${!v.excluyente ? ' on negociable' : ''}`} onClick={() => update(i, false)}>Prefiero que no</button>
          </div>
          <button type="button" className="link danger" onClick={() => {
            const next = list.filter((_, j) => j !== i)
            onChange(next.length ? next : undefined)
          }}>Quitar</button>
        </div>
      ))}
      {list.length < q.max && (
        <div className="add-row">
          <input className="input" type="text" maxLength={60} value={draft} placeholder={q.placeholder}
            aria-label="Sitio al que no irías" onChange={(e) => setDraft(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
          <button type="button" className="btn ghost" onClick={add} disabled={!draft.trim()}>Añadir</button>
        </div>
      )}
      <div className="counter">{list.length}/{q.max}</div>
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
    case 'range': return <RangeControl {...p} q={q} />
    case 'dateRanges': return <DateRangesControl {...p} q={q} />
    case 'scale': return <ScaleControl {...p} q={q} />
    case 'ranked': return <RankedControl {...p} q={q} />
    case 'vetoList': return <VetoControl {...p} q={q} />
  }
}
