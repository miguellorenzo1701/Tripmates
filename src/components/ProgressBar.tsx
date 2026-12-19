export function ProgressBar({ current, total, label }: { current: number; total: number; label: string }) {
  const pct = Math.round((current / total) * 100)
  return (
    <div className="progress">
      <div className="progress-meta"><span>{label}</span><span>{current} de {total}</span></div>
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={total}
        aria-valuenow={current} aria-label="Progreso del cuestionario">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
