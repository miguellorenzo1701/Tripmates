import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_API, createGroup, listReports } from '../lib/api'
import { decryptWith, generateOrganizerKeys } from '../lib/crypto'
import { b64url } from '../lib/envelope'
import { encodeInvitation, inviteLink, type Invitacion } from '../lib/invite'
import {
  downloadJson, loadOrganizer, mergeReport, saveOrganizer, slug, type OrganizerState, type Viaje,
} from '../lib/organizerStore'
import { decodeTM1, humanSummary } from '../lib/report'

const fmt = (iso: string) => iso.split('-').reverse().join('/')
const hhmm = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function Organizer() {
  const [state, setState] = useState<OrganizerState>(loadOrganizer)
  const [saveOk, setSaveOk] = useState(true)
  const update = useCallback((viaje: Viaje | undefined) => {
    setState(() => {
      const next: OrganizerState = { version: 1, viaje }
      setSaveOk(saveOrganizer(next))
      return next
    })
  }, [])

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => { window.location.hash = '' }}>TRIP<span>MATES</span></a>
        <span className="save-state">{saveOk ? '🧭 Panel del organizador' : '⚠️ No se puede guardar en este navegador'}</span>
      </header>
      {state.viaje ? <Panel viaje={state.viaje} onChange={update} /> : <CreateTrip onCreated={update} />}
    </div>
  )
}

/* ───────────────────────── Crear viaje ───────────────────────── */

function CreateTrip({ onCreated }: { onCreated: (v: Viaje) => void }) {
  const [nombre, setNombre] = useState('')
  const [organizador, setOrganizador] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [candidatos, setCandidatos] = useState('')
  const [minAsistentes, setMin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const lista = candidatos.split('\n').map((c) => c.trim()).filter(Boolean)

  const validar = (): string | null => {
    if (!nombre.trim()) return 'Ponle nombre al viaje.'
    if (!organizador.trim()) return 'Escribe tu nombre.'
    if ((desde && !hasta) || (!desde && hasta)) return 'Pon las dos fechas del periodo o ninguna.'
    if (desde && hasta && desde > hasta) return 'La fecha final del periodo es anterior a la inicial.'
    if (lista.length > 0 && (lista.length < 3 || lista.length > 6)) return 'Pon entre 3 y 6 destinos candidatos, o ninguno.'
    if (new Set(lista.map((c) => c.toLowerCase())).size !== lista.length) return 'Hay destinos repetidos.'
    if (minAsistentes && (!/^\d+$/.test(minAsistentes) || Number(minAsistentes) < 2 || Number(minAsistentes) > 50))
      return 'El mínimo de asistentes debe ser un número entre 2 y 50.'
    return null
  }

  const [offerOffline, setOfferOffline] = useState(false)

  const crear = async (sinServidor = false) => {
    const err = validar()
    if (err) { setError(err); return }
    setBusy(true); setError(null); setOfferOffline(false)
    const usarServidor = !!DEFAULT_API && !sinServidor
    try {
      let grupoId: string, adminToken: string | undefined, privateJwk: JsonWebKey | undefined
      let clave: Invitacion['clave']
      if (usarServidor) {
        const g = await createGroup(DEFAULT_API!)
        const keys = await generateOrganizerKeys()
        grupoId = g.grupoId; adminToken = g.adminToken; privateJwk = keys.privateJwk; clave = keys.publicJwk
      } else {
        grupoId = b64url(crypto.getRandomValues(new Uint8Array(12)))
      }
      const invitacion: Invitacion = {
        schema: 'tripmates.invitacion', version: 1, grupoId, revision: 1,
        nombre: nombre.trim(), organizador: organizador.trim(),
        ...(desde && hasta ? { horizonte: { desde, hasta } } : {}),
        candidatos: lista,
        ...(minAsistentes ? { minAsistentes: Number(minAsistentes) } : {}),
        ...(usarServidor && clave ? { servidor: DEFAULT_API, clave } : {}),
      }
      const codigo = await encodeInvitation(invitacion)
      onCreated({ invitacion, codigo, adminToken, privateJwk, recibidos: {}, excluidos: {}, copiaHecha: !privateJwk })
    } catch (e) {
      setError((e as Error).message)
      if (usarServidor) setOfferOffline(true)
    } finally {
      setBusy(false)
    }
  }

  const restaurar = async (file: File) => {
    try {
      const v = JSON.parse(await file.text()) as { tipo?: string; viaje?: Viaje }
      if (v.tipo !== 'tripmates.copia-organizador' || !v.viaje?.invitacion?.grupoId) throw new Error()
      onCreated({ ...v.viaje, copiaHecha: true })
    } catch {
      setError('Ese archivo no es una copia de seguridad de TRIPMATES.')
    }
  }

  return (
    <main className="screen">
      <h1>Crea vuestro viaje</h1>
      <p className="desc">Con esto generas el enlace que mandarás al grupo de WhatsApp. Todos responderán sobre el mismo periodo y los mismos destinos.</p>
      {!DEFAULT_API && (
        <p className="warn">⚠️ Esta versión de la app no tiene servidor configurado. Las respuestas solo podrán llegarte por WhatsApp.</p>
      )}
      <div className="form">
        <label>Nombre del viaje<input className="input" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Verano 2027" /></label>
        <label>Tu nombre<input className="input" maxLength={30} value={organizador} onChange={(e) => setOrganizador(e.target.value)} placeholder="Ej.: Miguel" /></label>
        <fieldset>
          <legend>Periodo en el que podría ser el viaje (opcional)</legend>
          <div className="range">
            <label>Desde<input className="input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label>Hasta<input className="input" type="date" min={desde} value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
          </div>
        </fieldset>
        <label>Destinos candidatos (opcional, de 3 a 6, uno por línea)
          <textarea className="input" rows={4} value={candidatos} onChange={(e) => setCandidatos(e.target.value)} placeholder={'Lisboa\nMenorca\nPraga'} />
        </label>
        <label>Mínimo de asistentes para que el viaje salga (opcional)
          <input className="input number" inputMode="numeric" value={minAsistentes} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} placeholder="Ej.: 10" />
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack">
        <button type="button" className="btn primary big" onClick={() => crear()} disabled={busy}>{busy ? 'Creando…' : 'Crear viaje y enlace'}</button>
        {offerOffline && (
          <>
            <button type="button" className="btn ghost" onClick={() => crear(true)} disabled={busy}>Crear el viaje solo con WhatsApp</button>
            <p className="hint">Las respuestas te llegarán por WhatsApp y las pegarás en este panel. El enlace sirve igual para el periodo y los destinos.</p>
          </>
        )}
        <label className="btn ghost file">Restaurar desde copia de seguridad
          <input type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && restaurar(e.target.files[0])} />
        </label>
      </div>
    </main>
  )
}

/* ───────────────────────── Panel ───────────────────────── */

function Panel({ viaje, onChange }: { viaje: Viaje; onChange: (v: Viaje | undefined) => void }) {
  const inv = viaje.invitacion
  const link = inviteLink(viaje.codigo)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [pasted, setPasted] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [excluding, setExcluding] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const refresh = useCallback(async (v: Viaje, silent = false) => {
    if (!inv.servidor || !v.adminToken || !v.privateJwk) return
    setBusy(true)
    try {
      const { informes } = await listReports(inv.servidor, inv.grupoId, v.adminToken)
      let next = v, nuevos = 0, act = 0
      const fallos: string[] = []
      for (const r of informes) {
        try {
          const code = await decryptWith(v.privateJwk, r.cifrado)
          const { informe, avisos } = await decodeTM1(code)
          if (informe.id !== r.informeId) throw new Error('identificador no coincide')
          const m = mergeReport(next, { informe, origen: 'servidor', recibido: r.recibido, avisos })
          next = m.viaje
          if (m.resultado === 'nuevo') nuevos++
          if (m.resultado === 'actualizado') act++
        } catch {
          fallos.push(r.informeId.slice(0, 8))
        }
      }
      if (next !== v) onChange(next)
      if (!silent || nuevos || act || fallos.length)
        setMsg({
          ok: !fallos.length,
          text: `${informes.length} en el servidor · ${nuevos} nuevos · ${act} actualizados` +
            (fallos.length ? ` · ${fallos.length} no se han podido descifrar (¿clave equivocada?)` : ''),
        })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }, [inv, onChange])

  useEffect(() => { refresh(viaje, true) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const importar = async () => {
    try {
      const { informe, avisos } = await decodeTM1(pasted)
      if (informe.grupoId && informe.grupoId !== inv.grupoId) avisos.push('Este informe es de otro viaje.')
      if (!informe.grupoId) avisos.push('Lo rellenó sin tu enlace de invitación.')
      const m = mergeReport(viaje, { informe, origen: 'whatsapp', recibido: new Date().toISOString(), avisos })
      onChange(m.viaje)
      setPasted('')
      setMsg({
        ok: m.resultado !== 'antiguo',
        text: m.resultado === 'antiguo'
          ? `Ya tienes una versión más reciente del informe de ${informe.nucleo.nombre}. No se ha cambiado nada.`
          : `Informe de ${informe.nucleo.nombre} ${m.resultado === 'nuevo' ? 'añadido' : m.resultado === 'actualizado' ? 'actualizado' : 'ya estaba importado'}.`,
      })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
  }

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setMsg({ ok: true, text: '✅ Enlace copiado.' }) }
    catch { setMsg({ ok: false, text: 'No se ha podido copiar. Mantén pulsado el enlace para copiarlo.' }) }
  }

  const backup = () => {
    downloadJson(`tripmates-organizador-${slug(inv.nombre)}.json`, { tipo: 'tripmates.copia-organizador', creada: new Date().toISOString(), viaje })
    onChange({ ...viaje, copiaHecha: true })
  }

  const lista = Object.values(viaje.recibidos).sort((a, b) => a.informe.nucleo.nombre.localeCompare(b.informe.nucleo.nombre, 'es'))
  const nombres = new Map<string, number>()
  for (const r of lista) { const k = r.informe.nucleo.nombre.trim().toLowerCase(); nombres.set(k, (nombres.get(k) ?? 0) + 1) }
  const excl = lista.filter((r) => viaje.excluidos[r.informe.id]).length
  const fuera = lista.filter((r) => !viaje.excluidos[r.informe.id] && r.informe.nucleo.participacion === 'no_disponible').length
  const cuentan = lista.length - excl - fuera

  const waText = `¡Vamos a decidir el viaje «${inv.nombre}»! Rellena esto desde el móvil (unos 5 minutos): ${link}`

  return (
    <main className="screen">
      <h1>{inv.nombre}</h1>
      <p className="desc">
        Organiza {inv.organizador}
        {inv.horizonte && ` · del ${fmt(inv.horizonte.desde)} al ${fmt(inv.horizonte.hasta)}`}
        {inv.candidatos.length > 0 && ` · ${inv.candidatos.join(', ')}`}
        {inv.minAsistentes && ` · mínimo ${inv.minAsistentes} personas`}
      </p>

      {!viaje.copiaHecha && (
        <div className="warn">
          <strong>Haz una copia de seguridad de tu clave.</strong> Las respuestas llegan cifradas y solo este navegador puede leerlas. Si borras los datos del navegador o cambias de móvil sin copia, no podrás leerlas.
          <div className="row"><button type="button" className="btn small" onClick={backup}>Descargar copia de seguridad</button></div>
        </div>
      )}

      <section className="card">
        <h2 className="mt0">1. Invita al grupo</h2>
        <p className="hint">Manda este enlace al grupo de WhatsApp.</p>
        <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Enlace de invitación" />
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => copy(link)}>Copiar enlace</button>
          <a className="btn whatsapp" href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer">Enviar al grupo</a>
        </div>
      </section>

      <section>
        <div className="section-head">
          <h2>2. Respuestas ({cuentan} cuentan{excl ? ` · ${excl} excluidos` : ''}{fuera ? ` · ${fuera} se quedan fuera` : ''})</h2>
          {inv.servidor && <button type="button" className="btn ghost small-ghost" onClick={() => refresh(viaje)} disabled={busy}>{busy ? 'Actualizando…' : '↻ Actualizar'}</button>}
        </div>
        {inv.minAsistentes && <p className={cuentan >= inv.minAsistentes ? 'ok' : 'hint'}>{cuentan >= inv.minAsistentes ? `✅ Ya llegáis al mínimo de ${inv.minAsistentes}.` : `Hacen falta al menos ${inv.minAsistentes} para que el viaje salga.`}</p>}
        {msg && <p className={msg.ok ? 'ok' : 'error'} role="status">{msg.text}</p>}
        {lista.length === 0 && <p className="hint">Todavía no ha llegado ninguna respuesta.</p>}
        {inv.servidor && <p className="hint">Una respuesta recién enviada puede tardar hasta 1 minuto en aparecer al pulsar «Actualizar».</p>}

        {lista.map((r) => {
          const n = r.informe.nucleo
          const ex = viaje.excluidos[r.informe.id]
          const dup = (nombres.get(n.nombre.trim().toLowerCase()) ?? 0) > 1
          const pres = n.presupuestoMaximo?.estado === 'respondida' ? `máx. ${n.presupuestoMaximo.valor.valor} €${n.presupuestoMaximo.valor.excluyente ? ' ⛔' : ''}` : 'máx. ?'
          return (
            <div key={r.informe.id} className={`card person${ex ? ' excluded' : ''}`}>
              <div className="person-head">
                <strong>{n.nombre || 'Sin nombre'}</strong>
                <span className="badge opt">{r.origen === 'servidor' ? '☁️ App' : '💬 WhatsApp'} · v{r.informe.revision}</span>
              </div>
              <div className="hint">
                {participacionLabel(n.participacion)} · {pres} · recibido {hhmm(r.recibido)}
              </div>
              {dup && <p className="warn">⚠️ Hay otro informe con el mismo nombre. ¿Es la misma persona? Revisa ambos.</p>}
              {r.avisos.map((a) => <p key={a} className="warn">⚠️ {a}</p>)}
              {n.innegociables && <p className="warn">❗ Condición para revisar a mano: «{n.innegociables}»</p>}
              {ex && <p className="hint">🚫 Excluido{ex.motivo ? `: ${ex.motivo}` : ''}. No contará en los cálculos.</p>}
              <div className="row left">
                <button type="button" className="link" onClick={() => setOpen(open === r.informe.id ? null : r.informe.id)}>{open === r.informe.id ? 'Ocultar' : 'Ver respuestas'}</button>
                {ex ? (
                  <button type="button" className="link" onClick={() => { const e = { ...viaje.excluidos }; delete e[r.informe.id]; onChange({ ...viaje, excluidos: e }) }}>Volver a incluir</button>
                ) : (
                  <button type="button" className="link danger" onClick={() => { setExcluding(r.informe.id); setMotivo('') }}>Excluir del viaje</button>
                )}
              </div>
              {excluding === r.informe.id && (
                <div className="card inner">
                  <p>Si excluyes a {n.nombre}, sus respuestas dejarán de contar para buscar el viaje. Se puede deshacer. {n.nombre} no recibe ningún aviso.</p>
                  <input className="input" maxLength={100} placeholder="Motivo (opcional, solo lo ves tú)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                  <div className="row">
                    <button type="button" className="btn ghost" onClick={() => setExcluding(null)}>Cancelar</button>
                    <button type="button" className="btn danger" onClick={() => {
                      onChange({ ...viaje, excluidos: { ...viaje.excluidos, [r.informe.id]: { motivo: motivo.trim() || undefined, fecha: new Date().toISOString() } } })
                      setExcluding(null)
                    }}>Excluir</button>
                  </div>
                </div>
              )}
              {open === r.informe.id && <pre className="preview">{humanSummary(r.informe)}</pre>}
            </div>
          )
        })}
      </section>

      <section className="card">
        <h2 className="mt0">Importar un informe recibido por WhatsApp</h2>
        <p className="hint">Copia el mensaje entero que te mandaron y pégalo aquí.</p>
        <textarea className="input" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Pega aquí el mensaje…" aria-label="Mensaje de WhatsApp" />
        <div className="row"><button type="button" className="btn primary" onClick={importar} disabled={!pasted.trim()}>Importar</button></div>
      </section>

      <p className="hint">Próxima fase: comparar presupuestos y fechas, detectar conflictos y generar propuestas.</p>

      <section className="reset">
        {viaje.copiaHecha && <button type="button" className="link" onClick={backup}>Descargar otra copia de seguridad</button>}
        {!confirmDelete ? (
          <p><button type="button" className="link danger" onClick={() => setConfirmDelete(true)}>Borrar este viaje de este navegador</button></p>
        ) : (
          <div className="card">
            <p>Se borrará el viaje, las respuestas descargadas y tu clave de este navegador. {viaje.privateJwk ? 'Sin copia de seguridad no podrás volver a leer las respuestas del servidor.' : ''}</p>
            <div className="row">
              <button type="button" className="btn ghost" onClick={() => setConfirmDelete(false)}>Cancelar</button>
              <button type="button" className="btn danger" onClick={() => onChange(undefined)}>Sí, borrar</button>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}

function participacionLabel(p: string) {
  return ({ confirmado: '✅ Se apunta', condicionado: '🤔 Depende', indeciso: '❔ No lo sabe', no_disponible: '🙅 Se queda fuera' } as Record<string, string>)[p] ?? p
}
