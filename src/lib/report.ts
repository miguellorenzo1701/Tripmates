import { BLOCKS, QUESTIONNAIRE_VERSION, visibleQuestions } from '../data/questionnaire'
import type {
  Answer, Answers, AnswerValue, DateRange, IndecisionHint, Question, Triple, Veto,
} from '../data/types'
import { isFilled } from './validation'
import { EnvelopeError, decodeEnvelope, encodeEnvelope } from './envelope'

/* ───────────── Texto legible de cada respuesta (pantalla de revisión) ───────────── */

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y.slice(2)}`
}
const TIPO_LABEL = { perfecta: 'perfecto', posible: 'puedo', condicionada: 'con condiciones' } as const
const label = (q: Question, x: string) =>
  x.startsWith('cand:') ? x.slice(5)
    : x === 'otro' ? 'Otro sitio'
    : ('options' in q ? q.options : 'items' in q ? q.items : []).find((o) => o.value === x)?.label ?? x

export function formatAnswer(q: Question, a: Answer | undefined): string {
  if (a?.status === 'unsure') return 'No lo sé'
  const v = a?.status === 'answered' ? a.value : undefined
  if (!isFilled(q, v)) return 'Sin responder'
  switch (q.type) {
    case 'text': case 'longtext': return (v as string).trim()
    case 'single': return label(q, v as string)
    case 'multi': return (v as string[]).map((x) => label(q, x)).join(', ')
    case 'ranked': return (v as string[]).map((x, i) => `${i + 1}. ${label(q, x)}`).join('  ')
    case 'number': return `${(v as number).toLocaleString('es-ES')}${q.unit ? ' ' + q.unit : ''}`
    case 'range': {
      const t = v as Triple
      const p = (n: number | null) => (n === null ? '?' : String(n))
      return `mín. ${p(t.min)} · ideal ${p(t.ideal)} · máx. ${p(t.max)} ${q.unit}`
    }
    case 'dateRanges': {
      const r = v as DateRange[]
      if (!r.length) return 'Ninguna'
      return r.map((x) => `${fmtDate(x.from)}–${fmtDate(x.to)}${x.tipo ? ` (${TIPO_LABEL[x.tipo]}${x.condicion ? ': ' + x.condicion : ''})` : ''}`).join('; ')
    }
    case 'scale': {
      const m = v as Record<string, number | 'no_lo_se'>
      return q.items.filter((i) => m[i.value] !== undefined)
        .map((i) => `${i.label} ${m[i.value] === 'no_lo_se' ? '?' : m[i.value]}`).join(' · ')
    }
    case 'vetoList':
      return (v as Veto[]).map((x) => `${x.texto} (${x.excluyente ? 'nunca' : 'prefiero que no'})`).join(', ')
  }
}

/* ───────────── Modelo de exportación (borrador v0.1, apartado 5) ───────────── */

type Respuesta<T> =
  | { estado: 'respondida'; valor: T }
  | { estado: 'me_da_igual' }
  | { estado: 'no_lo_se' }
  | { estado: 'sin_responder' }

export interface ReportMeta {
  id: string
  revision: number
  creadoEn: string
  actualizadoEn: string
}

export const APP_VERSION = '0.1.0'

const findQ = (id: string) => BLOCKS.flatMap((b) => b.questions).find((q) => q.id === id)!

function resp<T>(answers: Answers, visible: Set<string>, id: string, map: (v: AnswerValue) => T = (v) => v as T): Respuesta<T> {
  const a = answers[id]
  if (!visible.has(id) || !a) return { estado: 'sin_responder' }
  if (a.status === 'unsure') return { estado: 'no_lo_se' }
  const v = a.value
  if (!isFilled(findQ(id), v)) return { estado: 'sin_responder' }
  if (v === 'me_da_igual' || (Array.isArray(v) && v.length === 1 && v[0] === 'me_da_igual')) return { estado: 'me_da_igual' }
  return { estado: 'respondida', valor: map(v) }
}
/** Marca R/P: true, false o null si no se contestó (no se infiere, regla 5). */
const excl = (answers: Answers, id: string): boolean | null => {
  const a = answers[id]
  return a?.status === 'answered' ? a.value === 'si' : null
}
const text = (answers: Answers, visible: Set<string>, id: string) => {
  const a = answers[id]
  return visible.has(id) && a?.status === 'answered' && typeof a.value === 'string' && a.value.trim() ? a.value.trim() : undefined
}

export function buildInforme(answers: Answers, meta: ReportMeta, hints: IndecisionHint[], grupoId?: string) {
  const visible = new Set(visibleQuestions(answers).map((x) => x.question.id))
  const intereses = (findQ('intereses') as { items: { value: string }[] }).items
  const intMap = answers.intereses?.status === 'answered' ? (answers.intereses.value as Record<string, number | 'no_lo_se'>) : {}

  const nucleo = {
    nombre: text(answers, visible, 'nombre') ?? '',
    participacion: answers.participacion?.status === 'answered' ? (answers.participacion.value as string) : 'sin_responder',
    condicionParticipacion: text(answers, visible, 'condicionParticipacion'),
    presupuestoIdeal: resp<number>(answers, visible, 'presupuestoIdeal'),
    presupuestoMaximo: resp(answers, visible, 'presupuestoMaximo', (v) => ({ valor: v as number, excluyente: excl(answers, 'presupuestoMaximoExcluyente') })),
    ventanas: resp(answers, visible, 'ventanas', (v) => (v as DateRange[]).map((r) => ({ desde: r.from, hasta: r.to, tipo: r.tipo ?? 'posible', ...(r.condicion ? { condicion: r.condicion } : {}) }))),
    fechasImposibles: resp(answers, visible, 'fechasImposibles', (v) => (v as DateRange[]).map((r) => ({ desde: r.from, hasta: r.to }))),
    noches: resp(answers, visible, 'noches', (v) => ({ valor: v as Triple, excluyente: excl(answers, 'nochesExcluyente') })),
    tiposViaje: resp<string[]>(answers, visible, 'tiposViaje'),
    regiones: resp<string[]>(answers, visible, 'regiones'),
    destinosVetados: resp(answers, visible, 'destinosVetados', (v) => (v as Veto[]).map((x) => ({ valor: x.texto, excluyente: x.excluyente }))),
    ciudadSalida: resp<string>(answers, visible, 'ciudadSalida', (v) => (v as string).trim()),
    transportesRechazados: resp(answers, visible, 'transportesRechazados', (v) => (v as string[]).filter((x) => x !== 'ninguno')),
    dormirMinimo: resp(answers, visible, 'dormirMinimo', (v) => ({ valor: v as string, excluyente: excl(answers, 'dormirExcluyente') })),
    intereses: Object.fromEntries(intereses.map((i): [string, Respuesta<number>] => {
      const x = visible.has('intereses') ? intMap[i.value] : undefined
      return [i.value, x === undefined ? { estado: 'sin_responder' } : x === 'no_lo_se' ? { estado: 'no_lo_se' } : { estado: 'respondida', valor: x }]
    })),
    ritmo: resp<string>(answers, visible, 'ritmo'),
    prioridades: resp<string[]>(answers, visible, 'prioridades'),
    innegociables: text(answers, visible, 'innegociables'),
    comentarios: text(answers, visible, 'comentarios'),
  }

  return {
    schema: 'tripmates.informe' as const,
    version: 1 as const,
    id: meta.id,
    revision: meta.revision,
    creadoEn: meta.creadoEn,
    actualizadoEn: meta.actualizadoEn,
    ...(grupoId ? { grupoId } : {}),
    app: `${APP_VERSION}/${QUESTIONNAIRE_VERSION}`,
    nucleo,
    opcional: {},
    ...(hints.length ? { pistasIndecision: hints } : {}),
    consentimientos: { datosSensibles: false },
  }
}

/* ───────────── Sobre TM1 (ver envelope.ts) ───────────── */

export type Informe = ReturnType<typeof buildInforme>

export const encodeTM1 = (informe: Informe) => encodeEnvelope('TM1', informe)

/** Decodifica y valida un informe (pegado de WhatsApp o descifrado del servidor). */
export async function decodeTM1(text: string): Promise<{ informe: Informe; avisos: string[] }> {
  const inf = await decodeEnvelope<Informe>('TM1', text, 'el informe')
  if (inf?.schema !== 'tripmates.informe') throw new EnvelopeError('Esto no es un informe de TRIPMATES.')
  if (inf.version > 1) throw new EnvelopeError('El informe es de una versión más nueva de la app. Recarga la página.')
  if (typeof inf.id !== 'string' || typeof inf.nucleo?.nombre !== 'string' || !Number.isInteger(inf.revision))
    throw new EnvelopeError('El informe está incompleto.')
  const avisos: string[] = []
  const n = inf.nucleo
  if (n.presupuestoIdeal?.estado === 'respondida' && n.presupuestoMaximo?.estado === 'respondida' && n.presupuestoMaximo.valor.valor < n.presupuestoIdeal.valor)
    avisos.push('Su máximo es menor que su ideal.')
  if (!n.nombre.trim()) avisos.push('No tiene nombre.')
  return { informe: inf, avisos }
}

/* ───────────── Mensaje para WhatsApp ───────────── */

const r2s = <T,>(r: Respuesta<T>, f: (v: T) => string) =>
  r.estado === 'respondida' ? f(r.valor) : r.estado === 'me_da_igual' ? 'me da igual' : r.estado === 'no_lo_se' ? 'no lo sé' : '—'
const lbl = (qid: string, v: string) => label(findQ(qid), v)
const E = (x: boolean | null) => (x ? ' ⛔' : '')

/** Resumen corto, generado desde los mismos datos que el código. ⛔ = condición obligatoria. */
export function humanSummary(inf: Informe): string {
  const n = inf.nucleo
  const L: string[] = [`🧳 *TRIPMATES* · ${n.nombre || 'Sin nombre'}`]
  const part = lbl('participacion', n.participacion)
  L.push(`🙋 ${part}${n.condicionParticipacion ? ` (${n.condicionParticipacion})` : ''}`)
  if (n.participacion !== 'no_disponible') {
    L.push(`💶 Ideal ${r2s(n.presupuestoIdeal, (v) => `${v} €`)} · máx. ${r2s(n.presupuestoMaximo, (v) => `${v.valor} €${E(v.excluyente)}`)}`)
    L.push(`📅 Puede: ${r2s(n.ventanas, (v) => v.map((w) => `${fmtDate(w.desde)}–${fmtDate(w.hasta)} (${TIPO_LABEL[w.tipo]})`).join('; '))}`)
    L.push(`⛔ No puede: ${r2s(n.fechasImposibles, (v) => (v.length ? v.map((w) => `${fmtDate(w.desde)}–${fmtDate(w.hasta)}`).join('; ') : 'ninguna'))}`)
    L.push(`🌙 Noches: ${r2s(n.noches, (v) => `${v.valor.min ?? '?'}–${v.valor.ideal ?? '?'}–${v.valor.max ?? '?'} (mín–ideal–máx)${E(v.excluyente)}`)}`)
    L.push(`🗺️ ${r2s(n.tiposViaje, (v) => v.map((x) => lbl('tiposViaje', x)).join(', '))} · ${r2s(n.regiones, (v) => v.map((x) => lbl('regiones', x)).join(', '))}`)
    if (n.destinosVetados.estado === 'respondida')
      L.push(`🚫 No iría: ${n.destinosVetados.valor.map((x) => `${x.valor}${x.excluyente ? ' ⛔' : ' (mejor no)'}`).join(', ')}`)
    L.push(`🚆 Sale de ${r2s(n.ciudadSalida, (v) => v)} · no acepta: ${r2s(n.transportesRechazados, (v) => (v.length ? v.map((x) => lbl('transportesRechazados', x)).join(', ') + ' ⛔' : 'acepta todos'))}`)
    L.push(`🛏️ ${r2s(n.dormirMinimo, (v) => lbl('dormirMinimo', v.valor) + E(v.excluyente))}`)
    const ints = Object.entries(n.intereses).filter(([, r]) => r.estado === 'respondida').map(([k, r]) => `${lbl('intereses', k)} ${(r as { valor: number }).valor}`)
    L.push(`🎯 ${ints.length ? ints.join(' · ') : '—'} · ritmo ${r2s(n.ritmo, (v) => lbl('ritmo', v).toLowerCase())}`)
    L.push(`⭐ ${r2s(n.prioridades, (v) => v.map((x) => lbl('prioridades', x)).join(' > '))}`)
    if (n.innegociables) L.push(`❗ Innegociable: ${n.innegociables}`)
  }
  if (n.comentarios) L.push(`💬 ${n.comentarios}`)
  return L.join('\n')
}

export function fullMessage(summary: string, code: string): string {
  return `${summary}\n\n📋 Código para el organizador (no lo edites):\n${code}`
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
