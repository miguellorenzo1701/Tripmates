/**
 * Cifrado de extremo a extremo de los informes.
 *
 * El organizador tiene un par de claves ECDH P-256. La pública viaja en el
 * enlace de invitación. Cada participante genera una clave efímera, acuerda un
 * secreto con la pública del organizador (ECDH), deriva una clave AES-GCM con
 * HKDF-SHA256 y cifra su informe. Solo la clave privada del organizador, que
 * nunca sale de su navegador (salvo en su copia de seguridad), puede descifrarlo.
 *
 * Formato: TE1.<clave efímera (65 bytes)>.<iv (12 bytes)>.<texto cifrado>   (todo base64url)
 */
import { b64url, fromB64url } from './envelope'

export interface PublicKeyJwk { kty: 'EC'; crv: 'P-256'; x: string; y: string }

const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const
const INFO = new TextEncoder().encode('tripmates-te1')

export async function generateOrganizerKeys() {
  const kp = await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])
  const pub = (await crypto.subtle.exportKey('jwk', kp.publicKey)) as JsonWebKey
  const priv = (await crypto.subtle.exportKey('jwk', kp.privateKey)) as JsonWebKey
  return { publicJwk: { kty: 'EC', crv: 'P-256', x: pub.x!, y: pub.y! } as PublicKeyJwk, privateJwk: priv }
}

async function aesKey(shared: ArrayBuffer, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: INFO },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

export async function encryptFor(pub: PublicKeyJwk, plaintext: string): Promise<string> {
  const recipient = await crypto.subtle.importKey('jwk', { ...pub, ext: true }, ECDH, false, [])
  const eph = await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: recipient }, eph.privateKey, 256)
  const ephRaw = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey))
  const key = await aesKey(shared, ephRaw)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext)))
  return `TE1.${b64url(ephRaw)}.${b64url(iv)}.${b64url(ct)}`
}

export async function decryptWith(privateJwk: JsonWebKey, te1: string): Promise<string> {
  const [v, e, i, c] = te1.split('.')
  if (v !== 'TE1' || !e || !i || !c) throw new Error('Formato cifrado desconocido')
  const priv = await crypto.subtle.importKey('jwk', privateJwk, ECDH, false, ['deriveBits'])
  const ephRaw = fromB64url(e)
  const eph = await crypto.subtle.importKey('raw', ephRaw as BufferSource, ECDH, false, [])
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: eph }, priv, 256)
  const key = await aesKey(shared, ephRaw)
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(i) as BufferSource }, key, fromB64url(c) as BufferSource)
  return new TextDecoder().decode(pt)
}
