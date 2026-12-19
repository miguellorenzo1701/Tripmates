import { BLOCKS, QUESTIONNAIRE_VERSION, visibleQuestions } from '../data/questionnaire'
import type { Answer, Answers, AnswerValue, DateRange, PriorityLevel, Question } from '../data/types'
import { isFilled } from './validation'

/**
 * ⚠️ FORMATO DE EXPORTACIÓN PROVISIONAL ("borrador-0").
 * El formato definitivo (versionado, con detección de duplicados) se acuerda
 * aparte. El organizador NO debe depender todavía de este formato.
 */
export const EXPORT_FORMAT = 'borrador-0'
const MARK_START = 'TRIPMATES-DATOS'
const MARK_END = 'FIN-TRIPMATES'

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}
const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  imprescindible: 'Imprescindible',
  negociable: 'Importante pero negociable',
  prescindible: 'Prescindible',
}

/** Texto legible de una respuesta. */
export function formatAnswer(q: Question, a: Answer | undefined): string {
  if (a?.status === 'unsure') return 'No lo tengo claro'
  const v = a?.status === 'answered' ? a.value : undefined
  if (!isFilled(q, v)) {
    if (q.type === 'dateRanges' && q.kind === 'restriccion') return 'Ninguna indicada'
    return 'Sin responder'
  }
  const label = (opts: { value: string; label: string }[], x: string) =>
    opts.find((o) => o.value === x)?.label ?? x
  switch (q.type) {
    case 'text': case 'longtext': return (v as string).trim()
    case 'single': return label(q.options, v as string)
    case 'multi': return (v as string[]).map((x) => label(q.options, x)).join(', ')
    case 'number': return `${v}${q.unit ? ' ' + q.unit : ''}`
    case 'minmax': {
      const { min, max } = v as { min: number | null; max: number | null }
      if (min !== null && max !== null) return `De ${min} a ${max} ${q.unit}`
      if (min !== null) return `Mínimo ${min} ${q.unit}`
      return `Máximo ${max} ${q.unit}`
    }
    case 'dateRanges':
      return (v as DateRange[]).map((r) => `${fmtDate(r.from)} – ${fmtDate(r.to)}`).join('; ')
    case 'scale': {
      const m = v as Record<string, number>
      return q.items.filter((i) => m[i.value]).map((i) => `${i.label}: ${m[i.value]}/5`).join('; ')
    }
    case 'priority': {
      const m = v as Record<string, PriorityLevel>
      const groups = (['imprescindible', 'negociable', 'prescindible'] as PriorityLevel[])
        .map((lvl) => {
          const items = q.items.filter((i) => m[i.value] === lvl).map((i) => i.label)
          return items.length ? `${PRIORITY_LABEL[lvl]}: ${items.join(', ')}` : ''
        })
        .filter(Boolean)
      return groups.join('. ')
    }
  }
}

/** Resumen pensado para leerse en WhatsApp (usa *negrita* de WhatsApp). */
export function humanSummary(answers: Answers): string {
  const visible = new Set(visibleQuestions(answers).map((x) => x.question.id))
  const name = answers.nombre?.status === 'answered' ? String(answers.nombre.value).trim() : 'Sin nombre'
  const lines: string[] = [`🧳 *TRIPMATES* · Preferencias de *${name}*`, '']
  for (const b of BLOCKS) {
    const qs = b.questions.filter((q) => visible.has(q.id) && q.id !== 'nombre')
    if (!qs.length) continue
    lines.push(`${b.emoji} *${b.title}*`)
    for (const q of qs) {
      const tag = q.kind === 'restriccion' ? '⛔ ' : ''
      lines.push(`• ${tag}${q.title} ${formatAnswer(q, answers[q.id])}`)
    }
    lines.push('')
  }
  lines.push('⛔ = condición obligatoria (no es solo una preferencia)')
  return lines.join('\n')
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export interface ExportPayload {
  app: 'TRIPMATES'
  formato: string
  cuestionario: string
  generado: string
  respuestas: Record<string, { estado: 'respondida'; tipo: string; valor: AnswerValue } | { estado: 'no_lo_tengo_claro'; tipo: string }>
  sin_responder: string[]
}

export function buildPayload(answers: Answers): ExportPayload {
  const respuestas: ExportPayload['respuestas'] = {}
  const sin: string[] = []
  for (const { question: q } of visibleQuestions(answers)) {
    const a = answers[q.id]
    if (a?.status === 'unsure') respuestas[q.id] = { estado: 'no_lo_tengo_claro', tipo: q.kind }
    else if (a?.status === 'answered' && isFilled(q, a.value))
      respuestas[q.id] = { estado: 'respondida', tipo: q.kind, valor: a.value }
    else sin.push(q.id)
  }
  return {
    app: 'TRIPMATES', formato: EXPORT_FORMAT, cuestionario: QUESTIONNAIRE_VERSION,
    generado: new Date().toISOString(), respuestas, sin_responder: sin,
  }
}

/**
 * Bloque para que el organizador lo importe. Va codificado (base64url) para
 * que WhatsApp no lo altere con formatos (*negritas*, _cursivas_) ni se edite
 * sin querer. El contenido legible ya va en el resumen.
 */
export function structuredBlock(answers: Answers): string {
  const data = toBase64Url(JSON.stringify(buildPayload(answers)))
  return `${MARK_START}:${EXPORT_FORMAT}:${data}:${MARK_END}`
}

export function fullReport(answers: Answers): string {
  return [
    humanSummary(answers),
    '',
    '📋 *Datos para el organizador* (no los modifiques, pega el mensaje entero en TRIPMATES):',
    structuredBlock(answers),
  ].join('\n')
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
