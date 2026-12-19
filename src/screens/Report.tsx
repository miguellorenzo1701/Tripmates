import { useEffect, useState } from 'react'
import { fullMessage, whatsappUrl } from '../lib/report'

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* probamos el método antiguo */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export function Report({ name, summary, makeCode, revision, canSend, onSend, enviado, organizador, onBack, onReset }: {
  name: string
  canSend: boolean
  onSend: () => Promise<void>
  enviado?: { revision: number; recibido: string }
  organizador?: string
  summary: string
  makeCode: () => Promise<{ code: string; json: string }>
  revision: number
  onBack: () => void
  onReset: () => void
}) {
  const [code, setCode] = useState<{ code: string; json: string } | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const canShare = typeof navigator.share === 'function'
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const sentNow = enviado?.revision === revision
  const send = async () => {
    setSending(true); setSendError(null)
    try { await onSend() } catch (e) { setSendError((e as Error).message) } finally { setSending(false) }
  }
  const hhmm = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  useEffect(() => {
    let alive = true
    makeCode().then((c) => alive && setCode(c)).catch((e: Error) => alive && setCodeError(e.message))
    return () => { alive = false }
  }, [makeCode])

  const message = code ? fullMessage(summary, code.code) : null

  const copy = async () => {
    if (!message) return
    const ok = await copyText(message)
    setStatus(ok
      ? { ok: true, msg: '✅ Copiado. Pégalo en el chat con el organizador.' }
      : { ok: false, msg: 'No se ha podido copiar automáticamente. Abre «Ver el mensaje completo», mantén pulsado el texto y cópialo a mano.' })
  }
  const share = async () => {
    try {
      await navigator.share({ title: `TRIPMATES · ${name}`, text: message! })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setStatus({ ok: false, msg: 'No se ha podido abrir el menú de compartir. Usa «Copiar».' })
    }
  }
  const download = () => {
    if (!code) return
    const [, , control] = code.code.split('.')
    const file = JSON.stringify({ formato: 'TM1', control, informe: JSON.parse(code.json) }, null, 2)
    const url = URL.createObjectURL(new Blob([file], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') || 'participante'}.tripmates.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <main className="screen">
      <div className="done card">
        <div className="done-emoji" aria-hidden>🎉</div>
        <h1>¡Listo!</h1>
        <p>Envía este informe al organizador del viaje para que podamos comparar las preferencias de todo el grupo.</p>
      </div>

      {canSend && (
        <div className="stack">
          {sentNow ? (
            <p className="ok" role="status">✅ Enviado a {organizador ?? 'el organizador'} el {hhmm(enviado!.recibido)} (versión n.º {enviado!.revision}). Si cambias algo, vuelve aquí y envíalo otra vez.</p>
          ) : (
            <>
              {enviado && <p className="warn" role="status">Tienes cambios sin enviar. La última versión que recibió {organizador ?? 'el organizador'} es la n.º {enviado.revision}.</p>}
              <button type="button" className="btn primary big" onClick={send} disabled={sending}>
                {sending ? 'Enviando…' : `Enviar a ${organizador ?? 'el organizador'}`}
              </button>
              <p className="hint">Tus respuestas viajan cifradas: solo {organizador ?? 'el organizador'} puede leerlas.</p>
            </>
          )}
          {sendError && <p className="error" role="alert">No se ha podido enviar: {sendError} Puedes usar WhatsApp como respaldo.</p>}
          <h2>¿Problemas? Envíalo por WhatsApp</h2>
        </div>
      )}

      {codeError && <p className="error" role="alert">{codeError}</p>}
      {!code && !codeError && <p className="hint">Preparando tu informe…</p>}

      {message && (
        <div className="stack">
          <a className={`btn whatsapp${canSend ? ' secondary' : ''}`} href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
            Enviar por WhatsApp
          </a>
          <p className="hint">Se abre WhatsApp con el mensaje escrito. Elige al organizador o el grupo y pulsa enviar: la app no lo envía por ti.</p>
          {canShare && <button type="button" className="btn ghost" onClick={share}>Compartir con otra app…</button>}
          <button type="button" className="btn ghost" onClick={copy}>Copiar mensaje</button>
          <button type="button" className="btn ghost" onClick={download}>Descargar copia (.json)</button>
          {status && <p className={status.ok ? 'ok' : 'error'} role="status">{status.msg}</p>}
          <p className="hint">Si cambias algo después, vuelve aquí y reenvíalo: el organizador se quedará con la versión más reciente (esta es la n.º {revision}).</p>
        </div>
      )}

      <h2>Así lo verá el organizador</h2>
      <pre className="preview card">{summary}</pre>
      {message && (
        <details className="card raw">
          <summary>Ver el mensaje completo (con el código)</summary>
          <pre className="preview">{message}</pre>
          <p className="hint">{message.length.toLocaleString('es-ES')} caracteres.</p>
        </details>
      )}

      <nav className="bottom-nav single">
        <button type="button" className="btn ghost" onClick={onBack}>Editar respuestas</button>
      </nav>

      <div className="reset">
        {!confirmReset ? (
          <button type="button" className="link danger" onClick={() => setConfirmReset(true)}>Borrar mis respuestas de este móvil</button>
        ) : (
          <div className="card">
            <p>¿Seguro? Se borrarán tus respuestas de este móvil. Si ya enviaste el informe, el organizador lo conserva.</p>
            <div className="row">
              <button type="button" className="btn ghost" onClick={() => setConfirmReset(false)}>Cancelar</button>
              <button type="button" className="btn danger" onClick={onReset}>Sí, borrar</button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
