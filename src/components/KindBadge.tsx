import type { QuestionKind } from '../data/types'

export function KindBadge({ kind }: { kind: QuestionKind }) {
  if (kind === 'restriccion')
    return <span className="badge restr" title="Se usará como filtro: ninguna propuesta válida la incumplirá">⛔ Condición obligatoria</span>
  if (kind === 'preferencia') return <span className="badge pref">💙 Preferencia</span>
  return null
}
