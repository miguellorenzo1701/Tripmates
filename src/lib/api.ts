/** Cliente de la API. Si no hay servidor configurado, todo funciona solo con WhatsApp. */

export const DEFAULT_API: string | undefined = import.meta.env.VITE_API_URL || undefined

const TIMEOUT_MS = 15000

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    res = await fetch(url, { ...init, signal: ctrl.signal, headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
  } catch (e) {
    throw new Error((e as Error).name === 'AbortError'
      ? 'El servidor no responde. Puede que tu conexión (o tu operador) esté bloqueando el acceso. Prueba con otra red, por ejemplo los datos del móvil, o usa WhatsApp.'
      : 'No hay conexión con el servidor. Comprueba tu conexión o usa WhatsApp.')
  } finally {
    clearTimeout(timer)
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Error del servidor (${res.status})`)
  return body as T
}

export const createGroup = (api: string) =>
  call<{ grupoId: string; adminToken: string }>(`${api}/api/grupos`, { method: 'POST', body: '{}' })

export const putReport = (api: string, grupoId: string, informeId: string, revision: number, cifrado: string) =>
  call<{ ok: true; revision: number; recibido: string }>(
    `${api}/api/grupos/${encodeURIComponent(grupoId)}/informes/${encodeURIComponent(informeId)}`,
    { method: 'PUT', body: JSON.stringify({ revision, cifrado }) },
  )

export const listReports = (api: string, grupoId: string, adminToken: string) =>
  call<{ informes: { informeId: string; revision: number; cifrado: string; recibido: string }[] }>(
    `${api}/api/grupos/${encodeURIComponent(grupoId)}/informes`,
    { method: 'GET', headers: { Authorization: `Bearer ${adminToken}` } },
  )
