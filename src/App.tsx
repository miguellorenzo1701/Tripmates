import { useEffect, useMemo, useState } from 'react'
import { QUESTIONNAIRE_VERSION, allQuestionIds, visibleQuestions } from './data/questionnaire'
import type { Answer, Answers } from './data/types'
import { clearState, loadState, saveState, storageAvailable, type SavedState } from './lib/storage'
import { QuestionScreen } from './screens/QuestionScreen'
import { Report } from './screens/Report'
import { Review } from './screens/Review'
import { Welcome } from './screens/Welcome'

type Screen = SavedState['screen']

/** Recupera lo guardado y descarta respuestas de preguntas que ya no existen. */
function initial() {
  const saved = loadState()
  if (!saved) return { answers: {} as Answers, step: 0, hasProgress: false }
  const ids = new Set(allQuestionIds())
  const answers: Answers = {}
  for (const [k, v] of Object.entries(saved.answers)) if (ids.has(k)) answers[k] = v
  return { answers, step: saved.step, hasProgress: Object.keys(answers).length > 0, resumeScreen: saved.screen, versionChanged: saved.questionnaireVersion !== QUESTIONNAIRE_VERSION }
}

export default function App() {
  const init = useMemo(initial, [])
  const storageOk = useMemo(storageAvailable, [])
  const [answers, setAnswers] = useState<Answers>(init.answers)
  const [step, setStep] = useState(init.step)
  const [screen, setScreen] = useState<Screen>('welcome')
  const [returnToReview, setReturnToReview] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)

  const items = visibleQuestions(answers)
  const safeStep = Math.min(step, items.length - 1)

  // Guardado automático tras cada cambio
  useEffect(() => {
    if (!storageOk || (screen === 'welcome' && Object.keys(answers).length === 0)) return
    const at = saveState({ questionnaireVersion: QUESTIONNAIRE_VERSION, answers, step: safeStep, screen: screen === 'welcome' ? 'questions' : screen })
    setSavedAt(at)
    setSaveFailed(at === null)
  }, [answers, safeStep, screen, storageOk])

  const onAnswer = (id: string, a: Answer | undefined) =>
    setAnswers((prev) => {
      const next = { ...prev }
      if (a === undefined) delete next[id]; else next[id] = a
      return next
    })

  const reset = () => {
    clearState()
    setAnswers({})
    setStep(0)
    setSavedAt(null)
    setReturnToReview(false)
    setScreen('welcome')
  }

  const current = items[safeStep]

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setScreen('welcome')} aria-label="Ir al inicio">TRIP<span>MATES</span></button>
        {screen !== 'welcome' && (
          <span className={`save-state${saveFailed || !storageOk ? ' bad' : ''}`} role="status">
            {!storageOk || saveFailed ? '⚠️ No se puede guardar en este navegador'
              : savedAt ? `💾 Guardado en este móvil · ${new Date(savedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}
          </span>
        )}
      </header>

      {screen === 'welcome' && (
        <Welcome
          hasProgress={Object.keys(answers).length > 0}
          storageOk={storageOk}
          onStart={() => { setStep(0); setScreen('questions') }}
          onResume={() => setScreen(init.resumeScreen && init.resumeScreen !== 'welcome' ? init.resumeScreen : 'questions')}
          onReset={reset}
        />
      )}

      {screen === 'questions' && current && (
        <QuestionScreen
          block={current.block} question={current.question}
          index={safeStep} total={items.length} answers={answers}
          returnToReview={returnToReview}
          onAnswer={onAnswer}
          onBack={() => {
            if (returnToReview) { setReturnToReview(false); setScreen('review') }
            else if (safeStep === 0) setScreen('welcome')
            else setStep(safeStep - 1)
          }}
          onNext={() => {
            if (returnToReview || safeStep + 1 >= items.length) { setReturnToReview(false); setScreen('review') }
            else setStep(safeStep + 1)
          }}
        />
      )}

      {screen === 'review' && (
        <Review answers={answers}
          onEdit={(i) => { setStep(i); setReturnToReview(true); setScreen('questions') }}
          onBack={() => { setStep(items.length - 1); setScreen('questions') }}
          onFinish={() => setScreen('report')} />
      )}

      {screen === 'report' && (
        <Report answers={answers} onBack={() => setScreen('review')} onReset={reset} />
      )}

      {init.versionChanged && screen === 'welcome' && Object.keys(answers).length > 0 && (
        <p className="draft-note">El cuestionario se ha actualizado desde tu última visita: revisa tus respuestas antes de enviar.</p>
      )}
    </div>
  )
}
