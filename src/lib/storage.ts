import type { Answers } from '../data/types'

/**
 * Guardado automático en ESTE navegador (localStorage).
 * No sincroniza con otros dispositivos ni con el organizador: para eso está el
 * informe que se envía por WhatsApp.
 */
const KEY = 'tripmates.participante'
const STORAGE_SCHEMA = 1

export interface SavedState {
  storageSchema: number
  questionnaireVersion: string
  answers: Answers
  step: number
  screen: 'welcome' | 'questions' | 'review' | 'report'
  updatedAt: string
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
    if (s.storageSchema !== STORAGE_SCHEMA || typeof s.answers !== 'object') return null
    return s
  } catch {
    return null
  }
}

/** Devuelve true si se ha guardado de verdad. */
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
