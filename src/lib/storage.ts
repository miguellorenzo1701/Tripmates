import type { Answers, IndecisionHint } from '../data/types'
import type { Invitacion } from './invite'

/**
 * Guardado automático en ESTE navegador (localStorage).
 * No sincroniza con otros dispositivos ni con el organizador: para eso está el
 * informe que se envía por WhatsApp.
 */
const KEY = 'tripmates.participante'
const STORAGE_SCHEMA = 2

export interface Meta {
  id: string            // UUID creado al empezar; no cambia al reenviar
  creadoEn: string
  revision: number      // +1 cada vez que se exporta tras editar
  exportedFingerprint?: string
}

export interface SavedState {
  storageSchema: number
  questionnaireVersion: string
  answers: Answers
  hints: Record<string, IndecisionHint>
  meta: Meta
  invitacion?: Invitacion
  /** Último envío confirmado por el servidor. */
  enviado?: { revision: number; recibido: string }
  step: number
  screen: 'welcome' | 'questions' | 'review' | 'report'
  updatedAt: string
}

export function newMeta(): Meta {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15)
        return (c === 'x' ? r : (r & 3) | 8).toString(16)
      })
  return { id, creadoEn: new Date().toISOString(), revision: 0 }
}

export function storageAvailable(): boolean {
  try {
    const k = '__tm_test__'
    localStorage.setItem(k, '1')
    localStorage.removeItem(k)
    return true
  } catch {
    return false
  }
}

export function loadState(): SavedState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as SavedState
    if (s.storageSchema !== STORAGE_SCHEMA || typeof s.answers !== 'object' || !s.meta?.id) return null
    return s
  } catch {
    return null
  }
}

/** Devuelve la hora de guardado, o null si no se ha podido guardar. */
export function saveState(s: Omit<SavedState, 'storageSchema' | 'updatedAt'>): string | null {
  try {
    const updatedAt = new Date().toISOString()
    localStorage.setItem(KEY, JSON.stringify({ ...s, storageSchema: STORAGE_SCHEMA, updatedAt }))
    return updatedAt
  } catch {
    return null
  }
}

export function clearState() {
  try { localStorage.removeItem(KEY) } catch { /* nada que borrar */ }
}
