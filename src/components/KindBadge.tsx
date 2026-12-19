import type { QuestionKind } from '../data/types'

export function KindBadge({ kind }: { kind: QuestionKind }) {
  switch (kind) {
    case 'restriccion':
      return <span className="badge restr" title="Se usará como filtro: ninguna propuesta válida la incumplirá">⛔ Condición obligatoria</span>
    case 'decide':
      return <span className="badge decide" title="Te preguntaremos si es una condición o solo una preferencia">⚖️ Tú decides si es obligatoria</span>
    case 'preferencia':
      return <span className="badge pref">💙 Preferencia</span>
    case 'revision':
      return <span className="badge opt">👀 Lo revisa el organizador</span>
    default:
      return null
  }
}
