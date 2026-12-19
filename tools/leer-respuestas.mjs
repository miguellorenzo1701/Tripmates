#!/usr/bin/env node
/**
 * Descarga y descifra las respuestas de un viaje usando la copia de seguridad
 * del organizador (tripmates-organizador-*.json).
 *
 *   node tools/leer-respuestas.mjs <copia.json> [salida.json]
 *
 * Imprime un resumen y, si se indica, guarda los informes descifrados en JSON.
 * Requiere Node 20+ (Web Crypto y CompressionStream nativos).
 */
import { readFile, writeFile } from 'node:fs/promises'

const [, , backupPath, outPath] = process.argv
if (!backupPath) { console.error('Uso: node tools/leer-respuestas.mjs <copia.json> [salida.json]'); process.exit(1) }

const fromB64url = (s) => Uint8Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'))
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const ECDH = { name: 'ECDH', namedCurve: 'P-256' }

async function decrypt(privateJwk, te1) {
  const [v, e, i, c] = te1.split('.')
  if (v !== 'TE1') throw new Error('formato desconocido')
  const priv = await crypto.subtle.importKey('jwk', privateJwk, ECDH, false, ['deriveBits'])
  const ephRaw = fromB64url(e)
  const eph = await crypto.subtle.importKey('raw', ephRaw, ECDH, false, [])
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: eph }, priv, 256)
  const base = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: ephRaw, info: new TextEncoder().encode('tripmates-te1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'])
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(i) }, key, fromB64url(c)))
}

async function decodeTM1(code) {
  const m = code.match(/TM1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{12})/)
  if (!m) throw new Error('sin TM1')
  const [, datos, ctrl] = m
  const h = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(datos)))).slice(0, 12)
  if (h !== ctrl) throw new Error('control incorrecto')
  const stream = new Blob([fromB64url(datos)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return JSON.parse(await new Response(stream).text())
}

const backup = JSON.parse(await readFile(backupPath, 'utf8'))
const v = backup.viaje
if (backup.tipo !== 'tripmates.copia-organizador' || !v?.invitacion) throw new Error('No es una copia de seguridad de TRIPMATES')
const inv = v.invitacion
if (!inv.servidor || !v.adminToken || !v.privateJwk) throw new Error('Este viaje no usa servidor')

const res = await fetch(`${inv.servidor}/api/grupos/${inv.grupoId}/informes`, { headers: { Authorization: `Bearer ${v.adminToken}` } })
if (!res.ok) throw new Error(`Servidor: ${res.status} ${await res.text()}`)
const { informes } = await res.json()

const out = []
for (const r of informes) {
  try {
    const inf = await decodeTM1(await decrypt(v.privateJwk, r.cifrado))
    out.push({ recibido: r.recibido, informe: inf })
  } catch (e) {
    console.error(`No se ha podido leer ${r.informeId.slice(0, 8)}: ${e.message}`)
  }
}
console.log(`Viaje «${inv.nombre}» · ${out.length} respuestas en el servidor`)
for (const { recibido, informe } of out) console.log(`- ${informe.nucleo.nombre} · ${informe.nucleo.participacion} · v${informe.revision} · ${recibido}`)
if (outPath) { await writeFile(outPath, JSON.stringify({ invitacion: inv, excluidos: v.excluidos ?? {}, respuestas: out }, null, 2)); console.log(`Guardado en ${outPath}`) }
