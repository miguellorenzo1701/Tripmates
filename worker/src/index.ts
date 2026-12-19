/**
 * API de TRIPMATES.
 *
 * Principio: el servidor solo guarda informes CIFRADOS en el móvil del
 * participante con la clave pública del organizador. No puede leerlos.
 *
 *  POST /api/grupos                         → crea un viaje. Devuelve { grupoId, adminToken }.
 *  PUT  /api/grupos/:g/informes/:informeId  → guarda o actualiza un informe cifrado (si la revisión no es menor).
 *  GET  /api/grupos/:g/informes             → lista los informes cifrados (requiere adminToken).
 *  GET  /api/salud                          → comprobación de que el servidor responde.
 */

interface Env {
  DB: D1Database
  ALLOWED_ORIGINS: string
}

const MAX_BODY = 32 * 1024          // 32 KB por informe cifrado (un informe real ocupa ~2-4 KB)
const MAX_INFORMES_POR_GRUPO = 60   // 14 amigos con margen
const ID_RE = /^[A-Za-z0-9_-]{16,64}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

let schemaReady = false
async function ensureSchema(db: D1Database) {
  if (schemaReady) return
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS grupos (
      id TEXT PRIMARY KEY,
      admin_hash TEXT NOT NULL,
      creado TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS informes (
      grupo_id TEXT NOT NULL,
      informe_id TEXT NOT NULL,
      revision INTEGER NOT NULL,
      cifrado TEXT NOT NULL,
      recibido TEXT NOT NULL,
      PRIMARY KEY (grupo_id, informe_id)
    )`),
  ])
  schemaReady = true
}

function b64url(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function randomId(bytes = 18) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)))
}
async function sha256(text: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
}
/** Comparación en tiempo constante. */
function sameString(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
  return allowed.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' }
}

function json(req: Request, env: Env, status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req, env) },
  })
}
const error = (req: Request, env: Env, status: number, mensaje: string) => json(req, env, status, { error: mensaje })

async function readJson(req: Request): Promise<unknown> {
  const len = Number(req.headers.get('Content-Length') ?? '0')
  if (len > MAX_BODY) throw new Error('demasiado grande')
  const text = await req.text()
  if (text.length > MAX_BODY) throw new Error('demasiado grande')
  return JSON.parse(text)
}

async function isAdmin(req: Request, env: Env, grupoId: string) {
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (!token) return false
  const row = await env.DB.prepare('SELECT admin_hash FROM grupos WHERE id = ?').bind(grupoId).first<{ admin_hash: string }>()
  return !!row && sameString(row.admin_hash, await sha256(token))
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) })
    const url = new URL(req.url)
    const parts = url.pathname.split('/').filter(Boolean) // ['api', 'grupos', g, 'informes', id]

    try {
      if (parts[0] !== 'api') return error(req, env, 404, 'No encontrado')
      if (parts[1] === 'salud' && req.method === 'GET') return json(req, env, 200, { ok: true })

      await ensureSchema(env.DB)

      // POST /api/grupos
      if (parts[1] === 'grupos' && parts.length === 2 && req.method === 'POST') {
        const grupoId = randomId(12)
        const adminToken = randomId(24)
        await env.DB.prepare('INSERT INTO grupos (id, admin_hash, creado) VALUES (?, ?, ?)')
          .bind(grupoId, await sha256(adminToken), new Date().toISOString()).run()
        return json(req, env, 201, { grupoId, adminToken })
      }

      if (parts[1] === 'grupos' && parts[3] === 'informes') {
        const grupoId = parts[2]
        if (!ID_RE.test(grupoId)) return error(req, env, 400, 'Identificador de grupo no válido')
        const existe = await env.DB.prepare('SELECT 1 FROM grupos WHERE id = ?').bind(grupoId).first()
        if (!existe) return error(req, env, 404, 'Este viaje no existe en el servidor')

        // GET /api/grupos/:g/informes (organizador)
        if (parts.length === 4 && req.method === 'GET') {
          if (!(await isAdmin(req, env, grupoId))) return error(req, env, 401, 'Clave de organizador incorrecta')
          const { results } = await env.DB.prepare(
            'SELECT informe_id AS informeId, revision, cifrado, recibido FROM informes WHERE grupo_id = ? ORDER BY recibido',
          ).bind(grupoId).all()
          return json(req, env, 200, { informes: results })
        }

        // PUT /api/grupos/:g/informes/:id (participante)
        if (parts.length === 5 && req.method === 'PUT') {
          const informeId = parts[4]
          if (!UUID_RE.test(informeId)) return error(req, env, 400, 'Identificador de informe no válido')
          let body: { revision?: unknown; cifrado?: unknown }
          try { body = (await readJson(req)) as typeof body } catch { return error(req, env, 413, 'Informe demasiado grande o mal formado') }
          const revision = body.revision
          const cifrado = body.cifrado
          if (!Number.isInteger(revision) || (revision as number) < 1 || typeof cifrado !== 'string' || !cifrado.startsWith('TE1.'))
            return error(req, env, 400, 'Informe mal formado')

          const previo = await env.DB.prepare('SELECT revision FROM informes WHERE grupo_id = ? AND informe_id = ?')
            .bind(grupoId, informeId).first<{ revision: number }>()
          if (previo && previo.revision > (revision as number))
            return error(req, env, 409, `El servidor ya tiene una versión más reciente (n.º ${previo.revision})`)
          if (!previo) {
            const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM informes WHERE grupo_id = ?').bind(grupoId).first<{ n: number }>()
            if ((n?.n ?? 0) >= MAX_INFORMES_POR_GRUPO) return error(req, env, 429, 'Este viaje ya tiene demasiados informes')
          }
          const recibido = new Date().toISOString()
          await env.DB.prepare(
            `INSERT INTO informes (grupo_id, informe_id, revision, cifrado, recibido) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (grupo_id, informe_id) DO UPDATE SET revision = excluded.revision, cifrado = excluded.cifrado, recibido = excluded.recibido`,
          ).bind(grupoId, informeId, revision, cifrado, recibido).run()
          return json(req, env, 200, { ok: true, revision, recibido })
        }
      }
      return error(req, env, 404, 'No encontrado')
    } catch (e) {
      console.error(e)
      return error(req, env, 500, 'Error interno del servidor')
    }
  },
} satisfies ExportedHandler<Env>
