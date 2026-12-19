import type { PublicKeyJwk } from './crypto'
import { decodeEnvelope, encodeEnvelope } from './envelope'

/** Invitación del organizador (TI1). Viaja en el enlace: #g=TI1.… */
export interface Invitacion {
  schema: 'tripmates.invitacion'
  version: 1
  grupoId: string
  revision: number
  nombre: string            // nombre del viaje
  organizador: string
  horizonte?: { desde: string; hasta: string }
  candidatos: string[]      // 0, o de 3 a 6 destinos
  minAsistentes?: number
  /** Solo si hay servidor: adónde enviar y con qué clave cifrar. */
  servidor?: string
  clave?: PublicKeyJwk
}

export const encodeInvitation = (i: Invitacion) => encodeEnvelope('TI1', i)

export async function decodeInvitation(text: string): Promise<Invitacion> {
  const i = await decodeEnvelope<Invitacion>('TI1', text, 'la invitación')
  if (i.schema !== 'tripmates.invitacion' || i.version !== 1 || typeof i.grupoId !== 'string' || typeof i.nombre !== 'string')
    throw new Error('La invitación no es válida o es de una versión más nueva. Recarga la página.')
  return { ...i, candidatos: Array.isArray(i.candidatos) ? i.candidatos : [] }
}

export function inviteLink(code: string) {
  const base = window.location.origin + window.location.pathname
  return `${base}#g=${code}`
}
