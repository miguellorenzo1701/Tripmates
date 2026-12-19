import { useCallback, useEffect, useMemo, useState } from 'react'
import { BLOCKS, QUESTIONNAIRE_VERSION, allQuestionIds, visibleQuestions } from './data/questionnaire'
import type { Answer, Answers, IndecisionHint } from './data/types'
import { putReport } from './lib/api'
import { encryptFor } from './lib/crypto'
import { decodeInvitation, type Invitacion } from './lib/invite'
import { buildInforme, encodeTM1, humanSummary } from './lib/report'
import { clearState, loadState, newMeta, saveState, storageAvailable, type Meta, type SavedState } from './lib/storage'
import { Organizer } from './screens/Organizer'
import { QuestionScreen } from './screens/QuestionScreen'
import { Report } from './screens/Report'
import { Review } from './screens/Review'
import { Welcome } from './screens/Welcome'

type Screen = SavedState['screen']

/** Recupera lo guardado y descarta respuestas de preguntas que ya no existen. */
function initial() {
  const saved = loadState()
  if (!saved) return { answers: {} as Answers, hints: {}, meta: newMeta(), step: 0, resumeScreen: 'questions' as Screen, versionChanged: false, invitacion: undefined, enviado: undefined }
  const ids = new Set(allQuestionIds())
  const answers: Answers = {}
  for (const [k, v] of Object.entries(saved.answers)) if (ids.has(k)) answers[k] = v
  return {
    answers, hints: saved.hints ?? {}, meta: saved.meta, step: saved.step,
    resumeScreen: saved.screen === 'welcome' ? 'questions' : saved.screen,
    versionChanged: saved.questionnaireVersion !== QUESTIONNAIRE_VERSION,
    invitacion: saved.invitacion, enviado: saved.enviado,
  }
}

const isOrganizerHash = () => window.location.hash.startsWith('#organizador')

export default function App() {
  const [organizer, setOrganizer] = useState(isOrganizerHash)
  useEffect(() => {
    const on = () => setOrganizer(isOrganizerHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return organizer ? <Organizer /> : <Participant />
}

function Participant() {
  const init = useMemo(initial, [])
  const storageOk = useMemo(storageAvailable, [])
  const [answers, setAnswers] = useState<Answers>(init.answers)
  const [hints, setHints] = useState<Record<string, IndecisionHint>>(init.hints)
  const [meta, setMeta] = useState<Meta>(init.meta)
  const [step, setStep] = useState(init.step)
  const [screen, setScreen] = useState<Screen>('welcome')
  const [returnToReview, setReturnToReview] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [invitacion, setInvitacion] = useState<Invitacion | undefined>(init.invitacion)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [enviado, setEnviado] = useState(init.enviado)

  // Enlace de invitación: #g=TI1.…
  useEffect(() => {
    const h = window.location.hash
    if (!h.startsWith('#g=')) return
    decodeInvitation(decodeURIComponent(h.slice(3)))
      .then((inv) => {
        setInvitacion(inv)
        setInviteError(null)
        history.replaceState(null, '', window.location.pathname)
      })
      .catch((e: Error) => setInviteError(`El enlace de invitación no funciona: ${e.message} Pide al organizador que te lo reenvíe.`))
  }, [])

  const ctx = invitacion ? { horizonte: invitacion.horizonte, candidatos: invitacion.candidatos } : undefined
  const items = visibleQuestions(answers, ctx)
  const safeStep = Math.max(0, Math.min(step, items.length - 1))
  const hasProgress = Object.keys(answers).length > 0

  // Guardado automático tras cada cambio
  useEffect(() => {
    if (!storageOk || (!hasProgress && screen === 'welcome')) return
    const at = saveState({
      questionnaireVersion: QUESTIONNAIRE_VERSION, answers, hints, meta, invitacion, enviado, step: safeStep,
      screen: screen === 'welcome' ? 'questions' : screen,
    })
    setSavedAt(at)
    setSaveFailed(at === null)
  }, [answers, hints, meta, invitacion, enviado, safeStep, screen, storageOk, hasProgress])

  const onAnswer = (id: string, a: Answer | undefined) =>
    setAnswers((prev) => {
      const next = { ...prev }
      if (a === undefined) delete next[id]; else next[id] = a
      return next
    })
  const onHint = (id: string, h: IndecisionHint | undefined) =>
    setHints((prev) => {
      const next = { ...prev }
      if (h === undefined) delete next[id]; else next[id] = h
      return next
    })

  const reset = () => {
    clearState()
    setAnswers({}); setHints({}); setMeta(newMeta()); setEnviado(undefined)
    setStep(0); setSavedAt(null); setReturnToReview(false)
    setScreen('welcome')
  }

  /** Al llegar al informe: si algo cambió desde el último envío, sube la revisión. */
  const goToReport = () => {
    const fp = JSON.stringify([answers, hints])
    if (meta.exportedFingerprint !== fp) setMeta((m) => ({ ...m, revision: m.revision + 1, exportedFingerprint: fp }))
    setScreen('report')
  }

  const informe = useMemo(
    () => buildInforme(answers, { id: meta.id, revision: meta.revision, creadoEn: meta.creadoEn, actualizadoEn: new Date().toISOString() }, Object.values(hints), invitacion?.grupoId),
    [answers, hints, meta, invitacion],
  )
  const summary = useMemo(() => humanSummary(informe), [informe])
  const makeCode = useCallback(async () => ({ code: await encodeTM1(informe), json: JSON.stringify(informe) }), [informe])

  const canSend = !!(invitacion?.servidor && invitacion.clave)
  const send = useCallback(async () => {
    if (!invitacion?.servidor || !invitacion.clave) throw new Error('Esta invitación no tiene servidor.')
    const code = await encodeTM1(informe)
    const cifrado = await encryptFor(invitacion.clave, code)
    const r = await putReport(invitacion.servidor, invitacion.grupoId, meta.id, meta.revision, cifrado)
    setEnviado({ revision: r.revision, recibido: r.recibido })
  }, [invitacion, informe, meta])

  const current = items[safeStep]
  const visibleBlocks = BLOCKS.filter((b) => items.some((x) => x.block.id === b.id))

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
        <>
          <Welcome
            invitacion={invitacion}
            inviteError={inviteError}
            hasProgress={hasProgress}
            storageOk={storageOk}
            onStart={() => { setStep(0); setScreen('questions') }}
            onResume={() => setScreen(init.resumeScreen === 'report' ? 'review' : init.resumeScreen)}
            onReset={reset}
          />
          {init.versionChanged && hasProgress && (
            <p className="draft-note">El cuestionario ha cambiado desde tu última visita: revisa tus respuestas antes de enviar.</p>
          )}
        </>
      )}

      {screen === 'questions' && current && (
        <QuestionScreen
          block={current.block}
          blockIndex={visibleBlocks.findIndex((b) => b.id === current.block.id)}
          blockCount={visibleBlocks.length}
          question={current.question}
          index={safeStep} total={items.length} answers={answers} hints={hints}
          returnToReview={returnToReview}
          onAnswer={onAnswer} onHint={onHint}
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
        <Review answers={answers} ctx={ctx}
          onEdit={(i) => { setStep(i); setReturnToReview(true); setScreen('questions') }}
          onBack={() => { setStep(items.length - 1); setScreen('questions') }}
          onFinish={goToReport} />
      )}

      {screen === 'report' && (
        <Report
          name={informe.nucleo.nombre || 'participante'}
          summary={summary} makeCode={makeCode} revision={meta.revision}
          canSend={canSend} onSend={send} enviado={enviado} organizador={invitacion?.organizador}
          onBack={() => setScreen('review')} onReset={reset} />
      )}
    </div>
  )
}
