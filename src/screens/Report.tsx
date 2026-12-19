import { useMemo, useState } from 'react'
import type { Answers } from '../data/types'
import { fullReport, humanSummary, whatsappUrl } from '../lib/report'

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

export function Report({ answers, onBack, onReset }: { answers: Answers; onBack: () => void; onReset: () => void }) {
  const report = useMemo(() => fullReport(answers), [answers])
  const summary = useMemo(() => humanSummary(answers), [answers])
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const canShare = typeof navigator.share === 'function'
  const name = answers.nombre?.status === 'answered' ? String(answers.nombre.value).trim() : 'participante'

  const copy = async () => {
    const ok = await copyText(report)
    setStatus(ok
      ? { ok: true, msg: '✅ Informe copiado. Pégalo en el chat con el organizador.' }
      : { ok: false, msg: 'No se ha podido copiar automáticamente. Mantén pulsado el texto de abajo y cópialo a mano.' })
  }
  const share = async () => {
    try {
      await navigator.share({ title: `TRIPMATES · ${name}`, text: report })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setStatus({ ok: false, msg: 'No se ha podido abrir el menú de compartir. Usa «Copiar informe».' })
    }
  }
  const download = () => {
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `tripmates-${name.toLowerCase().replace(/[^a-z0-9áéíóúñü]+/gi, '-')}.txt`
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

      <div className="stack">
        <a className="btn whatsapp" href={whatsappUrl(report)} target="_blank" rel="noopener noreferrer">
          Enviar por WhatsApp
        </a>
        <p className="hint">Se abrirá WhatsApp con el mensaje ya escrito. Elige al organizador (o el grupo) y pulsa enviar. Nosotros no lo enviamos por ti.</p>
        {canShare && <button type="button" className="btn ghost" onClick={share}>Compartir por otra app…</button>}
        <button type="button" className="btn ghost" onClick={copy}>Copiar informe</button>
        <button type="button" className="btn ghost" onClick={download}>Descargar como archivo .txt</button>
        {status && <p className={status.ok ? 'ok' : 'error'} role="status">{status.msg}</p>}
      </div>

      <h2>Vista previa</h2>
      <pre className="preview card">{summary}</pre>
      <details className="card raw">
        <summary>Ver el mensaje completo (con los datos para el organizador)</summary>
        <pre className="preview">{report}</pre>
      </details>

      <nav className="bottom-nav">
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
