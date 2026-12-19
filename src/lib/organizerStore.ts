import type { Invitacion } from './invite'
import type { Informe } from './report'

/**
 * Datos del organizador, guardados SOLO en su navegador. Incluyen la clave
 * privada que descifra los informes: sin copia de seguridad, perderla es
 * perder el acceso a las respuestas del servidor.
 */
const KEY = 'tripmates.organizador'

export interface Recibido {
  informe: Informe
  origen: 'servidor' | 'whatsapp'
  recibido: string
  avisos: string[]
}

export interface Viaje {
  invitacion: Invitacion
  codigo: string               // TI1.… para el enlace
  adminToken?: string
  privateJwk?: JsonWebKey
  recibidos: Record<string, Recibido>
  excluidos: Record<string, { motivo?: string; fecha: string }>
  copiaHecha: boolean
}

export interface OrganizerState { version: 1; viaje?: Viaje }

export function loadOrganizer(): OrganizerState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OrganizerState | null
    return s?.version === 1 ? s : { version: 1 }
  } catch {
    return { version: 1 }
  }
}

export function saveOrganizer(s: OrganizerState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}

/** Añade o actualiza un informe quedándose con la revisión más alta. Devuelve qué ha pasado. */
export function mergeReport(v: Viaje, r: Recibido): { viaje: Viaje; resultado: 'nuevo' | 'actualizado' | 'antiguo' | 'igual' } {
  const prev = v.recibidos[r.informe.id]
  if (prev && prev.informe.revision > r.informe.revision) return { viaje: v, resultado: 'antiguo' }
  if (prev && prev.informe.revision === r.informe.revision && prev.origen === r.origen) return { viaje: v, resultado: 'igual' }
  return {
    viaje: { ...v, recibidos: { ...v.recibidos, [r.informe.id]: r } },
    resultado: prev ? (prev.informe.revision === r.informe.revision ? 'igual' : 'actualizado') : 'nuevo',
  }
}

export function downloadJson(filename: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'viaje'
