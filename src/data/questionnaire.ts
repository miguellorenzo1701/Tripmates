import { overlappingRanges } from '../lib/validation'
import type { Answers, Block, DateRange, Question } from './types'

/**
 * Cuestionario núcleo según el BORRADOR v0.1 ("TRIPMATES · Cuestionario núcleo
 * y modelo de datos"). 18 preguntas en 8 pantallas (se retiró la de acompañantes:
 * el grupo son 14 amigos sin acompañantes). Los ids coinciden con los campos de
 * `Nucleo` en ese documento.
 */
export const QUESTIONNAIRE_VERSION = 'nucleo-0.2'

const answered = (a: Answers, id: string) => a[id]?.status === 'answered'
const val = (a: Answers, id: string) => {
  const x = a[id]
  return x?.status === 'answered' ? x.value : undefined
}
const num = (a: Answers, id: string) => {
  const v = val(a, id)
  return typeof v === 'number' ? v : null
}
/** Si dice que esta vez no puede, saltamos al final (comentarios). */
const viene = (a: Answers) => val(a, 'participacion') !== 'no_disponible'

const ME_DA_IGUAL = { value: 'me_da_igual', label: 'Me da igual', emoji: '👌' }

export const BLOCKS: Block[] = [
  {
    id: 'tu', title: 'Tú', emoji: '👋',
    questions: [
      {
        id: 'nombre', type: 'text', kind: 'dato', required: true, allowUnsure: false,
        title: '¿Cómo te llamas?',
        description: 'Como te conoce el grupo. Así el organizador sabrá de quién es el informe.',
        placeholder: 'Ej.: Laura', maxLength: 30,
      },
      {
        id: 'participacion', type: 'single', kind: 'dato', required: true, allowUnsure: false,
        title: '¿Cómo estás con este viaje?',
        options: [
          { value: 'confirmado', label: 'Me apunto', emoji: '✅' },
          { value: 'condicionado', label: 'Me apetece, pero depende de algo', emoji: '🤔' },
          { value: 'indeciso', label: 'Aún no lo sé', emoji: '❔' },
          { value: 'no_disponible', label: 'Esta vez me quedo fuera', hint: 'Puedes cambiarlo más tarde y reenviar el informe', emoji: '🙅' },
        ],
      },
      {
        id: 'condicionParticipacion', type: 'text', kind: 'dato', allowUnsure: false,
        showIf: (a) => val(a, 'participacion') === 'condicionado',
        title: '¿De qué depende?',
        description: 'Una línea basta. Es opcional.',
        placeholder: 'Ej.: de que me den las vacaciones', maxLength: 120,
      },
    ],
  },
  {
    id: 'dinero', title: 'Dinero', emoji: '💶',
    intro: 'Hablamos del total por persona, desde que sales de casa hasta que vuelves: transporte, alojamiento, comidas, actividades y extras.',
    questions: [
      {
        id: 'presupuestoIdeal', type: 'number', kind: 'preferencia', showIf: viene,
        title: '¿Cuánto te gustaría gastar en total?',
        min: 50, max: 10000, unit: '€', shortcuts: [300, 500, 800, 1200], placeholder: 'Ej.: 500',
        dilemma: {
          id: 'presupuesto-dias',
          prompt: 'Imagina que tienes 500 €. ¿Qué preferirías?',
          a: { label: '4 días con buen alojamiento', pros: 'Más comodidad.', cons: 'Menos días.' },
          b: { label: '7 días con alojamiento más sencillo', pros: 'Más tiempo de viaje.', cons: 'Menos comodidad.' },
        },
      },
      {
        id: 'presupuestoMaximo', type: 'number', kind: 'decide', showIf: viene,
        title: '¿Cuál es lo máximo que podrías gastar?',
        min: 50, max: 10000, unit: '€', placeholder: 'Ej.: 700',
        validate: (v, a) => {
          const ideal = num(a, 'presupuestoIdeal')
          return typeof v === 'number' && ideal !== null && v < ideal
            ? `Tu máximo (${v} €) es menor que lo que te gustaría gastar (${ideal} €). Corrige una de las dos cifras.`
            : null
        },
        dilemma: {
          id: 'cercano-lejano',
          prompt: '¿Qué te tira más?',
          a: { label: 'Destino cercano y económico', pros: 'Más barato y fácil de cuadrar.', cons: 'Menos «viaje especial».' },
          b: { label: 'Destino lejano y especial', pros: 'Experiencia más memorable.', cons: 'Más caro y más días.' },
        },
      },
      {
        id: 'presupuestoMaximoExcluyente', type: 'single', kind: 'decide', allowUnsure: false,
        showIf: (a) => viene(a) && answered(a, 'presupuestoMaximo'),
        title: 'Si el viaje costara más de esa cantidad, ¿irías?',
        options: [
          { value: 'si', label: 'No, es mi tope real', emoji: '⛔' },
          { value: 'no', label: 'Quizá, si merece la pena', emoji: '🤝' },
        ],
      },
    ],
  },
  {
    id: 'fechas', title: 'Fechas', emoji: '📅',
    questions: [
      {
        id: 'ventanas', type: 'dateRanges', kind: 'preferencia', showIf: viene, withType: true,
        title: '¿Cuándo podrías viajar?',
        description: 'Añade uno o varios periodos. Los días que no marques se consideran desconocidos, no disponibles.',
        addLabel: 'Añadir periodo',
      },
      {
        id: 'fechasImposibles', type: 'dateRanges', kind: 'restriccion', showIf: viene,
        title: '¿Hay fechas en las que seguro que NO puedes?',
        addLabel: 'Añadir fechas imposibles', noneLabel: 'Ninguna',
        validate: (v, a) => {
          const disp = val(a, 'ventanas')
          return Array.isArray(disp) && overlappingRanges(disp as DateRange[], v as DateRange[]).length
            ? 'Has marcado como imposibles unas fechas que antes pusiste como disponibles. Corrige cuál de las dos es la buena (puedes volver atrás).'
            : null
        },
      },
    ],
  },
  {
    id: 'duracion', title: 'Duración', emoji: '🌙',
    questions: [
      {
        id: 'noches', type: 'range', kind: 'decide', showIf: viene,
        title: '¿Cuántas noches te gustaría?',
        description: 'Mínimo, ideal y máximo. Escapada 2–3 · puente 3–4 · semana 5–7 · largas 8–10.',
        unit: 'noches', min: 1, max: 15,
        dilemma: {
          id: 'actividades-tiempo-libre',
          prompt: '¿Qué prefieres?',
          a: { label: 'Más días, más tranquilo', pros: 'Tiempo libre y descanso.', cons: 'Más caro y más difícil cuadrar fechas.' },
          b: { label: 'Menos días, más aprovechados', pros: 'Más barato y fácil de organizar.', cons: 'Ritmo más intenso.' },
        },
      },
      {
        id: 'nochesExcluyente', type: 'single', kind: 'decide', allowUnsure: false,
        showIf: (a) => {
          const v = val(a, 'noches') as { max: number | null } | undefined
          return viene(a) && !!v && v.max !== null
        },
        title: 'Si el viaje durara más de tu máximo, ¿podrías?',
        options: [
          { value: 'si', label: 'No, no puedo más días', emoji: '⛔' },
          { value: 'no', label: 'Sí, si hace falta', emoji: '🤝' },
        ],
      },
    ],
  },
  {
    id: 'destino', title: 'Destino y tipo de viaje', emoji: '🗺️',
    questions: [
      {
        id: 'tiposViaje', type: 'multi', kind: 'preferencia', showIf: viene, max: 3, exclusive: 'me_da_igual',
        title: '¿Qué tipo de viaje te apetece?',
        description: 'Elige hasta 3.',
        options: [
          { value: 'playa', label: 'Playa', emoji: '🏖️' },
          { value: 'fiesta', label: 'Fiesta', emoji: '🎉' },
          { value: 'ciudad', label: 'Ciudad y monumentos', emoji: '🏛️' },
          { value: 'naturaleza', label: 'Naturaleza', emoji: '🏔️' },
          { value: 'aventura', label: 'Aventura', emoji: '🧗' },
          { value: 'gastronomia', label: 'Gastronomía', emoji: '🥘' },
          { value: 'relax', label: 'Relax', emoji: '🧘' },
          { value: 'parques', label: 'Parques temáticos', emoji: '🎢' },
          { value: 'road_trip', label: 'Road trip', emoji: '🚗' },
          ME_DA_IGUAL,
        ],
        dilemma: {
          id: 'playa-turismo',
          prompt: 'Si tuvieras que elegir…',
          a: { label: 'Playa y fiesta', pros: 'Sol, ambiente y noches largas.', cons: 'Poco descanso; en temporada alta, caro.' },
          b: { label: 'Turismo y gastronomía', pros: 'Mucho que ver, buena en cualquier época.', cons: 'Más caminar, menos desconexión.' },
        },
      },
      {
        id: 'regiones', type: 'multi', kind: 'preferencia', showIf: viene, exclusive: 'me_da_igual',
        title: '¿Por dónde te apetece?',
        description: 'Elegir una zona no descarta las demás.',
        options: [
          { value: 'espana', label: 'España', emoji: '🇪🇸' },
          { value: 'portugal', label: 'Portugal', emoji: '🇵🇹' },
          { value: 'francia', label: 'Francia', emoji: '🇫🇷' },
          { value: 'italia', label: 'Italia', emoji: '🇮🇹' },
          { value: 'europa_central', label: 'Europa central', emoji: '🏰' },
          { value: 'europa_este', label: 'Europa del este', emoji: '🗿' },
          { value: 'islas_mediterraneo', label: 'Islas mediterráneas', emoji: '🏝️' },
          { value: 'norte_europa', label: 'Norte de Europa', emoji: '❄️' },
          { value: 'tropical', label: 'Destino tropical', emoji: '🌴' },
          { value: 'fuera_europa', label: 'Fuera de Europa', emoji: '🌎' },
          ME_DA_IGUAL,
        ],
        dilemma: {
          id: 'temporada',
          prompt: '¿Qué prefieres?',
          a: { label: 'Temporada baja, más barato', pros: 'Precios bajos y menos gente.', cons: 'Peor clima o cosas cerradas.' },
          b: { label: 'Mejor clima pagando más', pros: 'Aprovechas el destino al máximo.', cons: 'Más caro y más masificado.' },
        },
      },
      {
        id: 'destinosVetados', type: 'vetoList', kind: 'decide', showIf: viene, max: 5,
        title: '¿Hay algún sitio al que no irías?',
        description: 'Para cada uno, di si es un «nunca» o solo un «prefiero que no». Si no hay ninguno, salta la pregunta.',
        placeholder: 'Ej.: Ibiza',
      },
    ],
  },
  {
    id: 'logistica', title: 'Transporte y alojamiento', emoji: '🧳',
    questions: [
      {
        id: 'ciudadSalida', type: 'text', kind: 'dato', showIf: viene,
        title: '¿Desde qué ciudad saldrías?',
        placeholder: 'Ej.: Madrid', maxLength: 60,
      },
      {
        id: 'transportesRechazados', type: 'multi', kind: 'restriccion', showIf: viene, exclusive: 'ninguno',
        title: '¿Hay algún medio de transporte que no aceptes?',
        description: 'Lo que marques aquí se tratará como condición obligatoria.',
        options: [
          { value: 'avion', label: 'Avión', emoji: '✈️' },
          { value: 'coche', label: 'Coche', emoji: '🚗' },
          { value: 'tren', label: 'Tren', emoji: '🚆' },
          { value: 'autobus', label: 'Autobús', emoji: '🚌' },
          { value: 'barco', label: 'Barco / ferry', emoji: '⛴️' },
          { value: 'ninguno', label: 'Ninguno, acepto todos', emoji: '👍' },
        ],
      },
      {
        id: 'dormirMinimo', type: 'single', kind: 'decide', showIf: viene,
        title: 'Para dormir, lo mínimo que necesito es…',
        options: [
          { value: 'comparto_cama', label: 'Compartir cama no me importa', emoji: '🛌' },
          { value: 'comparto_habitacion', label: 'Compartir habitación, cada uno en su cama', emoji: '🛏️' },
          { value: 'habitacion_propia', label: 'Habitación para mí (o mi pareja)', emoji: '🚪' },
        ],
      },
      {
        id: 'dormirExcluyente', type: 'single', kind: 'decide', allowUnsure: false,
        showIf: (a) => viene(a) && answered(a, 'dormirMinimo'),
        title: '¿Es imprescindible?',
        options: [
          { value: 'si', label: 'Sí, es imprescindible', emoji: '⛔' },
          { value: 'no', label: 'Lo prefiero, pero me adapto', emoji: '🤝' },
        ],
      },
    ],
  },
  {
    id: 'estilo', title: 'Estilo', emoji: '🎯',
    questions: [
      {
        id: 'intereses', type: 'scale', kind: 'preferencia', showIf: viene, allowUnsure: false,
        title: '¿Cuánto te apetece…?',
        description: '1 = poco, 5 = muchísimo. Un 1 no es un veto. Usa «?» si no lo sabes.',
        items: [
          { value: 'fiesta', label: 'Fiesta', emoji: '🍹' },
          { value: 'cultura', label: 'Cultura', emoji: '🏛️' },
          { value: 'playa', label: 'Playa y agua', emoji: '🌊' },
          { value: 'naturaleza', label: 'Naturaleza y aventura', emoji: '🥾' },
          { value: 'gastronomia', label: 'Gastronomía', emoji: '🍤' },
          { value: 'relax', label: 'Relax', emoji: '😴' },
        ],
      },
      {
        id: 'ritmo', type: 'single', kind: 'preferencia', showIf: viene,
        title: '¿Qué ritmo prefieres?',
        options: [
          { value: 'tranquilo', label: 'Tranquilo', hint: 'Pocas cosas al día, mucho tiempo libre', emoji: '🐢' },
          { value: 'equilibrado', label: 'Equilibrado', hint: 'Algún plan fijo y tiempo libre', emoji: '⚖️' },
          { value: 'intenso', label: 'Intenso', hint: 'Aprovechar cada hora', emoji: '⚡' },
        ],
        dilemma: {
          id: 'planificar-improvisar',
          prompt: '¿Cómo te gusta viajar?',
          a: { label: 'Todo planificado', pros: 'Se aprovecha mejor y sin sorpresas.', cons: 'Menos flexibilidad.' },
          b: { label: 'Improvisando', pros: 'Libertad y planes espontáneos.', cons: 'Se pierde tiempo decidiendo.' },
        },
      },
    ],
  },
  {
    id: 'prioridades', title: 'Prioridades y cierre', emoji: '⭐',
    questions: [
      {
        id: 'prioridades', type: 'ranked', kind: 'preferencia', showIf: viene, max: 3,
        title: 'Elige y ordena lo que más te importa',
        description: 'Toca hasta 3, en orden: el primero que toques es el más importante.',
        items: [
          { value: 'precio', label: 'Precio', emoji: '💸' },
          { value: 'fechas', label: 'Fechas', emoji: '📅' },
          { value: 'destino', label: 'Destino', emoji: '📍' },
          { value: 'duracion', label: 'Duración', emoji: '🌙' },
          { value: 'alojamiento', label: 'Buen alojamiento', emoji: '🛎️' },
          { value: 'transporte', label: 'Transporte cómodo', emoji: '💺' },
          { value: 'fiesta', label: 'Fiesta', emoji: '🎉' },
          { value: 'playa', label: 'Playa', emoji: '🏖️' },
          { value: 'cultura', label: 'Cultura', emoji: '🏛️' },
          { value: 'gastronomia', label: 'Gastronomía', emoji: '🥘' },
          { value: 'actividades', label: 'Actividades', emoji: '🎟️' },
          { value: 'descanso', label: 'Descanso', emoji: '🧘' },
        ],
      },
      {
        id: 'innegociables', type: 'text', kind: 'revision', showIf: viene, allowUnsure: false,
        title: '¿Hay algo innegociable que no te hayamos preguntado?',
        description: 'Lo leerá el organizador. La app no lo interpreta sola.',
        placeholder: 'Opcional', maxLength: 200,
      },
      {
        id: 'comentarios', type: 'longtext', kind: 'dato', allowUnsure: false,
        title: '¿Algo más que debamos saber para que estés a gusto?',
        placeholder: 'Opcional', maxLength: 500,
      },
    ],
  },
]

/** Datos de la invitación que cambian el cuestionario. */
export interface QuestionContext {
  horizonte?: { desde: string; hasta: string }
  candidatos?: string[]
}

const fmt = (iso: string) => iso.split('-').reverse().join('/')

/** Ajusta una pregunta a la invitación del organizador (horizonte y destinos candidatos). */
function adapt(q: Question, ctx?: QuestionContext): Question {
  if (!ctx) return q
  if (q.type === 'dateRanges' && ctx.horizonte) {
    const { desde, hasta } = ctx.horizonte
    return {
      ...q, minDate: desde, maxDate: hasta,
      description: `${q.description ? q.description + ' ' : ''}El organizador ha fijado el periodo del ${fmt(desde)} al ${fmt(hasta)}.`,
    }
  }
  if (q.id === 'regiones' && q.type === 'multi' && ctx.candidatos && ctx.candidatos.length > 0) {
    return {
      ...q,
      title: '¿Qué destinos te apetecen?',
      description: 'Los ha propuesto el organizador. Puedes elegir varios; elegir uno no descarta los demás.',
      options: [
        ...ctx.candidatos.map((c) => ({ value: `cand:${c}`, label: c, emoji: '📍' })),
        { value: 'otro', label: 'Otro sitio', emoji: '🌍' },
        ME_DA_IGUAL,
      ],
    }
  }
  return q
}

export function visibleQuestions(answers: Answers, ctx?: QuestionContext) {
  return BLOCKS.flatMap((block) =>
    block.questions
      .filter((q) => !q.showIf || q.showIf(answers))
      .map((q) => ({ block, question: adapt(q, ctx) })),
  )
}

export function allQuestionIds() {
  return BLOCKS.flatMap((b) => b.questions.map((q) => q.id))
}
