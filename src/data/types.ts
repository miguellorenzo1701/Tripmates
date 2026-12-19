// Tipos del cuestionario. Las preguntas son DATOS: cambiar el cuestionario
// no obliga a tocar los componentes.

/** Naturaleza de la respuesta para el análisis posterior. */
export type QuestionKind =
  | 'dato'         // información descriptiva (nombre, acompañantes…)
  | 'preferencia'  // puntúa, pero no excluye
  | 'restriccion'  // condición obligatoria: filtra propuestas

export interface Option {
  value: string
  label: string
  emoji?: string
  hint?: string
}

/** Ayuda para indecisos: alternativas concretas con pros y contras. */
export interface Alternative {
  label: string
  pros: string
  cons: string
  /** Valor que se guarda si el participante elige esta alternativa. */
  value: AnswerValue
}

export interface IndecisionHelp {
  intro: string
  alternatives: Alternative[]
}

interface BaseQuestion {
  id: string
  title: string
  description?: string
  kind: QuestionKind
  required?: boolean
  /** Permite marcar "No lo tengo claro" (distinto de "Me da igual"). */
  allowUnsure?: boolean
  help?: IndecisionHelp
  /** Solo se muestra si devuelve true. */
  showIf?: (answers: Answers) => boolean
  /** Validación cruzada con otras respuestas. Devuelve el mensaje de error. */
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
  /** Opción exclusiva tipo "Me da igual" (deselecciona las demás). */
  exclusive?: string
}
export interface NumberQuestion extends BaseQuestion {
  type: 'number'
  unit?: string
  min: number
  max: number
  step?: number
  placeholder?: string
}
export interface MinMaxQuestion extends BaseQuestion {
  type: 'minmax'
  unit: string
  min: number
  max: number
}
export interface DateRangesQuestion extends BaseQuestion {
  type: 'dateRanges'
  addLabel: string
}
export interface ScaleQuestion extends BaseQuestion {
  type: 'scale'
  items: Option[]
}
export interface PriorityQuestion extends BaseQuestion {
  type: 'priority'
  items: Option[]
}

export type Question =
  | TextQuestion | SingleQuestion | MultiQuestion | NumberQuestion
  | MinMaxQuestion | DateRangesQuestion | ScaleQuestion | PriorityQuestion

export interface Block {
  id: string
  title: string
  emoji: string
  questions: Question[]
}

export interface DateRange { from: string; to: string }
export type PriorityLevel = 'imprescindible' | 'negociable' | 'prescindible'

export type AnswerValue =
  | string
  | string[]
  | number
  | { min: number | null; max: number | null }
  | DateRange[]
  | Record<string, number>        // escala 1-5
  | Record<string, PriorityLevel> // prioridades

/**
 * Estado de cada respuesta. Regla de negocio: "No lo sé" ≠ "Me da igual",
 * y lo no respondido queda como desconocido (no se infiere).
 */
export type Answer =
  | { status: 'answered'; value: AnswerValue }
  | { status: 'unsure' }   // "No lo tengo claro"

export type Answers = Record<string, Answer | undefined>
