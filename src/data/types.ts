// Tipos del cuestionario. Las preguntas son DATOS: cambiar el cuestionario
// no obliga a tocar los componentes.

/** Naturaleza de la respuesta para el análisis posterior. */
export type QuestionKind =
  | 'dato'         // información de contexto (nombre, acompañantes…)
  | 'preferencia'  // puntúa, pero no excluye
  | 'restriccion'  // condición obligatoria: filtra propuestas
  | 'decide'       // el participante decide si es obligatoria (R/P)
  | 'revision'     // texto libre: lo revisa el organizador, el motor no lo interpreta

export interface Option {
  value: string
  label: string
  emoji?: string
  hint?: string
}

/** Dilema para indecisos. Se guarda como pista, NUNCA como respuesta. */
export interface Dilemma {
  id: string
  prompt: string
  a: { label: string; pros: string; cons: string }
  b: { label: string; pros: string; cons: string }
}

interface BaseQuestion {
  id: string
  title: string
  description?: string
  kind: QuestionKind
  /** Hay que dar un valor (solo nombre y participación). */
  required?: boolean
  /** Permite "No lo sé" (por defecto sí). */
  allowUnsure?: boolean
  dilemma?: Dilemma
  showIf?: (answers: Answers) => boolean
  validate?: (value: AnswerValue, answers: Answers) => string | null
}

export interface TextQuestion extends BaseQuestion {
  type: 'text' | 'longtext'
  placeholder?: string
  maxLength?: number
}
export interface SingleQuestion extends BaseQuestion {
  type: 'single'
  options: Option[]
}
export interface MultiQuestion extends BaseQuestion {
  type: 'multi'
  options: Option[]
  max?: number
  /** Opción exclusiva ("Me da igual", "Ninguno"): deselecciona las demás. */
  exclusive?: string
}
export interface NumberQuestion extends BaseQuestion {
  type: 'number'
  unit?: string
  min: number
  max: number
  shortcuts?: number[]
  placeholder?: string
}
export interface RangeQuestion extends BaseQuestion {
  type: 'range'      // mínimo, ideal y máximo
  unit: string
  min: number
  max: number
  marks?: string
}
export interface DateRangesQuestion extends BaseQuestion {
  type: 'dateRanges'
  addLabel: string
  /** Pide clasificar cada periodo (perfecta / posible / condicionada). */
  withType?: boolean
  /** Botón para declarar explícitamente "Ninguna". */
  noneLabel?: string
  /** Límites del horizonte del viaje (si lo fijó el organizador). */
  minDate?: string
  maxDate?: string
}
export interface ScaleQuestion extends BaseQuestion {
  type: 'scale'
  items: Option[]
}
export interface RankedQuestion extends BaseQuestion {
  type: 'ranked'
  items: Option[]
  max: number
}
export interface VetoQuestion extends BaseQuestion {
  type: 'vetoList'
  max: number
  placeholder?: string
}

export type Question =
  | TextQuestion | SingleQuestion | MultiQuestion | NumberQuestion | RangeQuestion
  | DateRangesQuestion | ScaleQuestion | RankedQuestion | VetoQuestion

export interface Block {
  id: string
  title: string
  emoji: string
  intro?: string
  questions: Question[]
}

export type TipoVentana = 'perfecta' | 'posible' | 'condicionada'
export interface DateRange { from: string; to: string; tipo?: TipoVentana; condicion?: string }
export interface Triple { min: number | null; ideal: number | null; max: number | null }
export interface Veto { texto: string; excluyente: boolean }

export type AnswerValue =
  | string
  | string[]                         // multi y ranked (ordenado)
  | number
  | Triple
  | DateRange[]
  | Record<string, number | 'no_lo_se'> // escala 1-5 por elemento
  | Veto[]

/**
 * Estado de cada respuesta (reglas de negocio 4 y 5):
 * respondida, "No lo sé" o sin responder (ausente). "Me da igual" es una
 * opción explícita dentro de las preguntas donde tiene sentido.
 */
export type Answer =
  | { status: 'answered'; value: AnswerValue }
  | { status: 'unsure' }

export type Answers = Record<string, Answer | undefined>

export interface IndecisionHint {
  dilema: string
  eleccion: string // etiqueta elegida, 'me_da_igual' o 'abierto'
}
