import type { Invitacion } from '../lib/invite'

export function Welcome({ invitacion, inviteError, hasProgress, storageOk, onStart, onResume, onReset }: {
  invitacion?: Invitacion; inviteError: string | null
  hasProgress: boolean; storageOk: boolean
  onStart: () => void; onResume: () => void; onReset: () => void
}) {
  return (
    <main className="screen welcome">
      <div className="hero">
        <div className="logo">TRIP<span>MATES</span></div>
        <p className="tagline">La decisión del viaje empieza aquí</p>
      </div>
      {inviteError && <p className="error" role="alert">{inviteError}</p>}
      {invitacion && (
        <div className="card invite-banner">
          <span className="badge pref">✈️ Invitación</span>
          <strong>{invitacion.nombre}</strong>
          <span>Organiza {invitacion.organizador}{invitacion.horizonte ? ` · del ${invitacion.horizonte.desde.split('-').reverse().join('/')} al ${invitacion.horizonte.hasta.split('-').reverse().join('/')}` : ''}</span>
        </div>
      )}
      <div className="card intro">
        <h1>Cuéntanos tu viaje ideal</h1>
        <ul className="steps">
          <li>⏱️ Unos 5 minutos, 8 pantallas cortas.</li>
          <li>🤷 Puedes saltar preguntas o decir «No lo sé».</li>
          <li>📲 Al final envías tu informe al organizador{invitacion?.servidor ? ' con un botón (o por WhatsApp)' : ' por WhatsApp'}.</li>
        </ul>
        <p className="note">
          {storageOk
            ? '💾 Tus respuestas se guardan solo en este navegador de este móvil. Si cambias de móvil o borras los datos del navegador, se pierden. Nadie las ve hasta que tú envías el informe.'
            : '⚠️ Este navegador no permite guardar (¿modo incógnito?). No cierres la página hasta enviar el informe.'}
        </p>
        <p className="note">🤖 El organizador usará un asistente de IA (Claude) para analizar las respuestas del grupo y proponer el viaje.</p>
      </div>
      <div className="stack">
        {hasProgress ? (
          <>
            <button type="button" className="btn primary" onClick={onResume}>Continuar donde lo dejé</button>
            <button type="button" className="btn ghost" onClick={onReset}>Empezar de cero</button>
          </>
        ) : (
          <button type="button" className="btn primary" onClick={onStart}>Empezar</button>
        )}
      </div>
      <p className="draft-note"><a href="#organizador">¿Organizas tú el viaje? Entra aquí</a></p>
      <p className="draft-note">Versión de prueba · cuestionario núcleo v0.2</p>
    </main>
  )
}
