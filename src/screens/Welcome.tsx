export function Welcome({ hasProgress, storageOk, onStart, onResume, onReset }: {
  hasProgress: boolean; storageOk: boolean
  onStart: () => void; onResume: () => void; onReset: () => void
}) {
  return (
    <main className="screen welcome">
      <div className="hero">
        <div className="logo">TRIP<span>MATES</span></div>
        <p className="tagline">La decisión del viaje empieza aquí</p>
      </div>
      <div className="card intro">
        <h1>Cuéntanos tu viaje ideal</h1>
        <ul className="steps">
          <li>⏱️ Unos 5 minutos, 8 pantallas cortas.</li>
          <li>🤷 Puedes saltar preguntas o decir «No lo sé».</li>
          <li>📲 Al final envías tu informe al organizador por WhatsApp.</li>
        </ul>
        <p className="note">
          {storageOk
            ? '💾 Tus respuestas se guardan solo en este navegador de este móvil. Si cambias de móvil o borras los datos del navegador, se pierden. Nadie las ve hasta que tú envías el informe.'
            : '⚠️ Este navegador no permite guardar (¿modo incógnito?). No cierres la página hasta enviar el informe.'}
        </p>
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
      <p className="draft-note">Versión de prueba · cuestionario núcleo v0.2</p>
    </main>
  )
}
