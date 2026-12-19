import type { Answer, Answers, AnswerValue, DateRange, Question, Triple } from '../data/types'

/** ¿El valor tiene contenido? Una lista vacía de fechas imposibles SÍ cuenta ("Ninguna"). */
export function isFilled(q: Question, v: AnswerValue | undefined): boolean {
  if (v === undefined || v === null) return false
  switch (q.type) {
    case 'text': case 'longtext': case 'single':
      return typeof v === 'string' && v.trim() !== ''
    case 'multi': case 'ranked': case 'vetoList':
      return Array.isArray(v) && v.length > 0
    case 'number':
      return typeof v === 'number' && !Number.isNaN(v)
    case 'range': {
      const t = v as Triple
      return t.min !== null || t.ideal !== null || t.max !== null
    }
    case 'dateRanges':
      return Array.isArray(v) && (v.length > 0 || !!q.noneLabel)
    case 'scale':
      return typeof v === 'object' && Object.keys(v).length > 0
  }
}

/** Devuelve el error a mostrar, o null si la respuesta es válida. */
export function validateAnswer(q: Question, a: Answer | undefined, all: Answers): string | null {
  if (a?.status === 'unsure') return null
  const v = a?.status === 'answered' ? a.value : undefined
  if (!isFilled(q, v)) return q.required ? 'Esta pregunta es necesaria para continuar.' : null

  switch (q.type) {
    case 'text':
      if (q.required && (v as string).trim().length < 1) return 'Escribe al menos un carácter.'
      break
    case 'number': {
      const n = v as number
      if (!Number.isInteger(n) || n < q.min || n > q.max)
        return `Introduce un número entero entre ${q.min.toLocaleString('es-ES')} y ${q.max.toLocaleString('es-ES')}${q.unit ? ' ' + q.unit : ''}.`
      break
    }
    case 'range': {
      const t = v as Triple
      for (const x of [t.min, t.ideal, t.max]) if (x !== null && (x < q.min || x > q.max))
        return `Usa números entre ${q.min} y ${q.max}.`
      const seq = [t.min, t.ideal, t.max].filter((x): x is number => x !== null)
      for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1])
        return 'Tiene que cumplirse: mínimo ≤ ideal ≤ máximo.'
      break
    }
    case 'dateRanges': {
      const ranges = v as DateRange[]
      for (const r of ranges) {
        if (!r.from || !r.to) return 'Completa la fecha de inicio y de fin de cada periodo, o quítalo.'
        if (r.from > r.to) return 'En algún periodo la fecha de fin es anterior a la de inicio.'
        if ((q.minDate && r.from < q.minDate) || (q.maxDate && r.to > q.maxDate))
          return 'Algún periodo se sale de las fechas que ha fijado el organizador.'
      }
      const sorted = [...ranges].sort((x, y) => x.from.localeCompare(y.from))
      for (let i = 1; i < sorted.length; i++)
        if (sorted[i].from <= sorted[i - 1].to) return 'Hay periodos que se solapan. Únelos en uno solo.'
      break
    }
    case 'multi':
      if (q.max && (v as string[]).filter((x) => x !== q.exclusive).length > q.max) return `Elige como máximo ${q.max}.`
      break
  }
  return q.validate ? q.validate(v as AnswerValue, all) : null
}

/** Periodos disponibles que se solapan con fechas imposibles. */
export function overlappingRanges(a: DateRange[], b: DateRange[]): Array<[DateRange, DateRange]> {
  const out: Array<[DateRange, DateRange]> = []
  for (const x of a) for (const y of b)
    if (x.from && x.to && y.from && y.to && x.from <= y.to && y.from <= x.to) out.push([x, y])
  return out
}
