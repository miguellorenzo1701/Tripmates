import type { Answer, Answers, AnswerValue, DateRange, Question } from '../data/types'

/** ¿El valor tiene contenido real? (una lista vacía no cuenta) */
export function isFilled(q: Question, v: AnswerValue | undefined): boolean {
  if (v === undefined || v === null) return false
  switch (q.type) {
    case 'text': case 'longtext': case 'single':
      return typeof v === 'string' && v.trim() !== ''
    case 'multi':
      return Array.isArray(v) && v.length > 0
    case 'number':
      return typeof v === 'number' && !Number.isNaN(v)
    case 'minmax': {
      const m = v as { min: number | null; max: number | null }
      return m.min !== null || m.max !== null
    }
    case 'dateRanges':
      return Array.isArray(v) && v.length > 0
    case 'scale': case 'priority':
      return typeof v === 'object' && Object.keys(v).length > 0
  }
}

/** Devuelve el error a mostrar, o null si la respuesta es válida. */
export function validateAnswer(q: Question, a: Answer | undefined, all: Answers): string | null {
  if (a?.status === 'unsure') return null
  const v = a?.status === 'answered' ? a.value : undefined
  const filled = isFilled(q, v)
  if (!filled) return q.required ? 'Esta pregunta es necesaria para continuar.' : null

  switch (q.type) {
    case 'number': {
      const n = v as number
      if (q.step === 1 && !Number.isInteger(n)) return 'Introduce un número entero.'
      if (n < q.min || n > q.max) return `Introduce un valor entre ${q.min} y ${q.max}${q.unit ? ' ' + q.unit : ''}.`
      break
    }
    case 'minmax': {
      const { min, max } = v as { min: number | null; max: number | null }
      for (const x of [min, max]) if (x !== null && (x < q.min || x > q.max || !Number.isInteger(x)))
        return `Usa números enteros entre ${q.min} y ${q.max}.`
      if (min !== null && max !== null && min > max) return 'El mínimo no puede ser mayor que el máximo.'
      break
    }
    case 'dateRanges': {
      const ranges = v as DateRange[]
      for (const r of ranges) {
        if (!r.from || !r.to) return 'Completa la fecha de inicio y de fin de cada periodo, o elimínalo.'
        if (r.from > r.to) return 'En algún periodo la fecha de fin es anterior a la de inicio.'
      }
      break
    }
    case 'multi':
      if (q.max && (v as string[]).length > q.max) return `Elige como máximo ${q.max}.`
      break
  }
  return q.validate ? q.validate(v as AnswerValue, all) : null
}

/** Fechas disponibles que se solapan con fechas imposibles (incoherencia a avisar). */
export function overlappingRanges(a: DateRange[], b: DateRange[]): Array<[DateRange, DateRange]> {
  const out: Array<[DateRange, DateRange]> = []
  for (const x of a) for (const y of b)
    if (x.from && x.to && y.from && y.to && x.from <= y.to && y.from <= x.to) out.push([x, y])
  return out
}
