/** Cliente de la API. Si no hay servidor configurado, todo funciona solo con WhatsApp. */

export const DEFAULT_API: string | undefined = import.meta.env.VITE_API_URL || undefined

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
  } catch {
    throw new Error('No hay conexión con el servidor. Comprueba tu conexión o usa WhatsApp.')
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
