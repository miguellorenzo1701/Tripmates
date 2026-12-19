/**
 * Sobres de datos compartibles por texto (WhatsApp, enlaces):
 *   <PREFIJO>.<datos>.<control>
 *   datos   = base64url( deflate-raw( JSON ) )
 *   control = SHA-256(datos) en base64url, primeros 12 caracteres
 * TM1 = informe del participante · TI1 = invitación del organizador.
 * El control detecta mensajes cortados o modificados sin querer. NO es una firma.
 */

export function b64url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

async function pipe(data: Uint8Array, t: CompressionStream | DecompressionStream) {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(t)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export function supported() {
  return typeof CompressionStream !== 'undefined' && typeof crypto !== 'undefined' && !!crypto.subtle
}

async function control(datos: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(datos)))
  return b64url(h).slice(0, 12)
}

export async function encodeEnvelope(prefix: string, obj: unknown): Promise<string> {
  if (!supported())
    throw new Error('Este navegador no puede generar el código. Actualízalo o prueba con Chrome o Safari recientes.')
  const datos = b64url(await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream('deflate-raw')))
  return `${prefix}.${datos}.${await control(datos)}`
}

export class EnvelopeError extends Error {}

/** Busca el sobre dentro de cualquier texto (p. ej. un mensaje de WhatsApp entero). */
export function findEnvelope(prefix: string, text: string): string | null {
  const m = text.match(new RegExp(`${prefix}\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]{12}`))
  return m ? m[0] : null
}

export async function decodeEnvelope<T>(prefix: string, text: string, what: string): Promise<T> {
  if (!supported()) throw new EnvelopeError('Este navegador no puede leer el código. Actualízalo.')
  const env = findEnvelope(prefix, text)
  if (!env)
    throw new EnvelopeError(text.includes(`${prefix}.`)
      ? `${what[0].toUpperCase() + what.slice(1)} llegó incompleto. Pide que te lo reenvíen.`
      : `Esto no parece ${what} de TRIPMATES.`)
  const [, datos, ctrl] = env.split('.')
  if ((await control(datos)) !== ctrl)
    throw new EnvelopeError(`${what[0].toUpperCase() + what.slice(1)} llegó incompleto o modificado. Pide que te lo reenvíen.`)
  try {
    const json = new TextDecoder().decode(await pipe(fromB64url(datos), new DecompressionStream('deflate-raw')))
    return JSON.parse(json) as T
  } catch {
    throw new EnvelopeError(`No se ha podido leer ${what}. Pide que te lo reenvíen.`)
  }
}
