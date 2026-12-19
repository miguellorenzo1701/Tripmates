import type { Answers, Block } from './types'

/**
 * ⚠️ CUESTIONARIO PROVISIONAL.
 * Selección de ~20 preguntas sacada de PROMPT_MAESTRO.md para poder probar el
 * flujo. El cuestionario núcleo definitivo se está acordando aparte; cuando
 * llegue, se sustituye este archivo sin tocar los componentes.
 */
export const QUESTIONNAIRE_VERSION = 'borrador-0.1'

const num = (a: Answers, id: string): number | null => {
  const x = a[id]
  return x?.status === 'answered' && typeof x.value === 'number' ? x.value : null
}

export const BLOCKS: Block[] = [
  {
    id: 'tu', title: 'Sobre ti', emoji: '👋',
    questions: [
      {
        id: 'nombre', type: 'text', kind: 'dato', required: true,
        title: '¿Cómo te llamas?',
        description: 'Como te conoce el grupo. Así el organizador sabrá de quién es el informe.',
        placeholder: 'Ej.: Laura', maxLength: 40,
      },
      {
        id: 'participacion', type: 'single', kind: 'dato', required: true,
        title: '¿Cómo de seguro estás de venir?',
        options: [
          { value: 'confirmado', label: 'Me apunto seguro', emoji: '✅' },
          { value: 'interesado', label: 'Me interesa mucho', emoji: '🙌' },
          { value: 'condicionado', label: 'Depende de fechas o precio', emoji: '🤔' },
          { value: 'indeciso', label: 'Aún no lo sé', emoji: '❔' },
        ],
      },
      {
        id: 'acompanantes', type: 'number', kind: 'dato',
        title: '¿Vendría alguien más contigo que no rellena el cuestionario?',
        description: 'Pareja, hermano/a… Se cuentan aparte, no como participantes que han respondido. Pon 0 si vienes solo.',
        min: 0, max: 6, step: 1, unit: 'personas',
      },
    ],
  },
  {
    id: 'presupuesto', title: 'Presupuesto', emoji: '💶',
    questions: [
      {
        id: 'presupuesto_ideal', type: 'number', kind: 'preferencia', allowUnsure: true,
        title: '¿Cuánto te gustaría gastar en total?',
        description: 'Por persona y para todo el viaje (transporte, alojamiento, comidas…).',
        min: 50, max: 10000, step: 10, unit: '€', placeholder: 'Ej.: 500',
      },
      {
        id: 'presupuesto_max', type: 'number', kind: 'restriccion', allowUnsure: true,
        title: '¿Cuál es tu límite máximo?',
        description: 'La cifra que NO puedes superar. Ninguna propuesta que la supere se considerará válida para ti.',
        min: 50, max: 10000, step: 10, unit: '€', placeholder: 'Ej.: 700',
        validate: (v, a) => {
          const ideal = num(a, 'presupuesto_ideal')
          return typeof v === 'number' && ideal !== null && v < ideal
            ? `Tu límite (${v} €) es menor que lo que te gustaría gastar (${ideal} €). Revisa alguna de las dos cifras.`
            : null
        },
      },
      {
        id: 'presupuesto_incluye', type: 'multi', kind: 'dato', required: true,
        showIf: (a) => num(a, 'presupuesto_ideal') !== null || num(a, 'presupuesto_max') !== null,
        title: '¿Qué incluye la cifra que has puesto?',
        description: 'Es clave para no comparar presupuestos que cubren cosas distintas.',
        options: [
          { value: 'transporte', label: 'Ida y vuelta', emoji: '✈️' },
          { value: 'alojamiento', label: 'Alojamiento', emoji: '🏨' },
          { value: 'comidas', label: 'Comidas y bebidas', emoji: '🍽️' },
          { value: 'actividades', label: 'Actividades y entradas', emoji: '🎟️' },
          { value: 'transporte_local', label: 'Transporte en destino', emoji: '🚕' },
          { value: 'extras', label: 'Extras e imprevistos', emoji: '🧾' },
        ],
      },
    ],
  },
  {
    id: 'fechas', title: 'Fechas y duración', emoji: '📅',
    questions: [
      {
        id: 'fechas_disponibles', type: 'dateRanges', kind: 'preferencia', allowUnsure: true,
        title: '¿Cuándo podrías viajar?',
        description: 'Añade uno o varios periodos en los que estás disponible.',
        addLabel: 'Añadir periodo disponible',
      },
      {
        id: 'fechas_imposibles', type: 'dateRanges', kind: 'restriccion',
        title: '¿Hay fechas en las que NO puedes de ninguna manera?',
        description: 'Exámenes, trabajo, bodas… Si no hay ninguna, sigue adelante.',
        addLabel: 'Añadir fechas imposibles',
      },
      {
        id: 'duracion_ideal', type: 'single', kind: 'preferencia', allowUnsure: true,
        title: '¿Qué duración te apetece?',
        options: [
          { value: 'escapada', label: 'Escapada', hint: '2-3 días', emoji: '⚡' },
          { value: 'finde_largo', label: 'Fin de semana largo', hint: '3-4 días', emoji: '🗓️' },
          { value: 'intermedio', label: 'Viaje intermedio', hint: '5-7 días', emoji: '🧳' },
          { value: 'largo', label: 'Vacaciones largas', hint: '8-10 días', emoji: '🌴' },
          { value: 'extendido', label: 'Más de 10 días', emoji: '🌍' },
          { value: 'me_da_igual', label: 'Me da igual, cualquiera me va bien', emoji: '👌' },
        ],
        help: {
          intro: 'Piensa en qué te pesa más: los días libres o el dinero.',
          alternatives: [
            { label: 'Escapada corta', pros: 'Más barata y fácil de cuadrar con todos.', cons: 'Se aprovecha menos un destino lejano.', value: 'finde_largo' },
            { label: 'Una semana', pros: 'Da tiempo a descansar y hacer de todo.', cons: 'Más cara y más difícil coincidir en fechas.', value: 'intermedio' },
          ],
        },
      },
      {
        id: 'duracion_limites', type: 'minmax', kind: 'restriccion', allowUnsure: true,
        title: '¿Cuántos días como mínimo y como máximo?',
        description: 'Fuera de este rango no podrías venir. Deja en blanco el lado que no te limite.',
        unit: 'días', min: 1, max: 30,
      },
    ],
  },
  {
    id: 'destino', title: 'Destino y tipo de viaje', emoji: '🗺️',
    questions: [
      {
        id: 'tipos_viaje', type: 'multi', kind: 'preferencia', allowUnsure: true, max: 3,
        title: '¿Qué tipo de viaje te apetece?',
        description: 'Elige hasta 3.',
        exclusive: 'me_da_igual',
        options: [
          { value: 'playa', label: 'Playa y sol', emoji: '🏖️' },
          { value: 'fiesta', label: 'Fiesta', emoji: '🎉' },
          { value: 'ciudad', label: 'Ciudad y cultura', emoji: '🏛️' },
          { value: 'naturaleza', label: 'Naturaleza y montaña', emoji: '🏔️' },
          { value: 'aventura', label: 'Aventura', emoji: '🧗' },
          { value: 'gastronomia', label: 'Gastronomía', emoji: '🥘' },
          { value: 'relax', label: 'Relax', emoji: '🧘' },
          { value: 'road_trip', label: 'Road trip', emoji: '🚗' },
          { value: 'me_da_igual', label: 'Me da igual', emoji: '👌' },
        ],
        help: {
          intro: 'Si dudas, quédate con lo que más te apetecería contar a la vuelta.',
          alternatives: [
            { label: 'Playa y fiesta', pros: 'Ambiente, sol y noches largas.', cons: 'Poco descanso y temporada alta más cara.', value: ['playa', 'fiesta'] },
            { label: 'Ciudad y gastronomía', pros: 'Mucho que ver, buena en cualquier época.', cons: 'Más caminar y menos desconexión.', value: ['ciudad', 'gastronomia'] },
            { label: 'Naturaleza y relax', pros: 'Desconexión total, suele ser más barato.', cons: 'Menos vida nocturna.', value: ['naturaleza', 'relax'] },
          ],
        },
      },
      {
        id: 'regiones', type: 'multi', kind: 'preferencia', allowUnsure: true,
        title: '¿Por dónde te gustaría ir?',
        exclusive: 'me_da_igual',
        options: [
          { value: 'espana', label: 'España', emoji: '🇪🇸' },
          { value: 'portugal', label: 'Portugal', emoji: '🇵🇹' },
          { value: 'francia_italia', label: 'Francia / Italia', emoji: '🇮🇹' },
          { value: 'europa_central', label: 'Europa central', emoji: '🏰' },
          { value: 'europa_este', label: 'Europa del este', emoji: '🗿' },
          { value: 'islas', label: 'Islas mediterráneas', emoji: '🏝️' },
          { value: 'norte', label: 'Norte de Europa', emoji: '❄️' },
          { value: 'fuera_europa', label: 'Fuera de Europa', emoji: '🌎' },
          { value: 'me_da_igual', label: 'Me da igual', emoji: '👌' },
        ],
      },
      {
        id: 'destinos_descartados', type: 'text', kind: 'restriccion',
        title: '¿Algún sitio al que NO irías?',
        description: 'Solo lo que de verdad no aceptarías. Que te guste más otro sitio no significa descartar este.',
        placeholder: 'Ej.: Ibiza, cualquier sitio con más de 4 h de vuelo', maxLength: 140,
      },
    ],
  },
  {
    id: 'logistica', title: 'Transporte y alojamiento', emoji: '🧳',
    questions: [
      {
        id: 'ciudad_salida', type: 'text', kind: 'dato',
        title: '¿Desde dónde saldrías?',
        placeholder: 'Ej.: Madrid', maxLength: 60,
      },
      {
        id: 'transporte', type: 'multi', kind: 'preferencia', allowUnsure: true,
        title: '¿Cómo te parecería bien ir?',
        exclusive: 'me_da_igual',
        options: [
          { value: 'avion', label: 'Avión', emoji: '✈️' },
          { value: 'tren', label: 'Tren', emoji: '🚆' },
          { value: 'coche', label: 'Coche', emoji: '🚗' },
          { value: 'autobus', label: 'Autobús', emoji: '🚌' },
          { value: 'ferry', label: 'Ferry', emoji: '⛴️' },
          { value: 'me_da_igual', label: 'Me da igual', emoji: '👌' },
        ],
      },
      {
        id: 'alojamiento', type: 'multi', kind: 'preferencia', allowUnsure: true,
        title: '¿Qué alojamiento prefieres?',
        exclusive: 'me_da_igual',
        options: [
          { value: 'hotel', label: 'Hotel', emoji: '🏨' },
          { value: 'apartamento', label: 'Apartamento / casa', emoji: '🏠' },
          { value: 'hostal', label: 'Hostal / albergue', emoji: '🛏️' },
          { value: 'camping', label: 'Camping', emoji: '⛺' },
          { value: 'me_da_igual', label: 'Me da igual', emoji: '👌' },
        ],
        help: {
          intro: 'La gran diferencia suele ser precio frente a intimidad.',
          alternatives: [
            { label: 'Apartamento compartido', pros: 'Más barato, cocina y zonas comunes para el grupo.', cons: 'Menos intimidad y hay que repartir tareas.', value: ['apartamento'] },
            { label: 'Hotel', pros: 'Comodidad, limpieza y cada uno a su aire.', cons: 'Más caro y menos vida en grupo.', value: ['hotel'] },
          ],
        },
      },
      {
        id: 'compartir_habitacion', type: 'single', kind: 'restriccion',
        title: '¿Compartirías habitación?',
        options: [
          { value: 'si_cama', label: 'Sí, incluso cama', emoji: '🛌' },
          { value: 'si_sin_cama', label: 'Sí, pero en camas separadas', emoji: '🛏️' },
          { value: 'no', label: 'No, necesito habitación propia', emoji: '🚪' },
          { value: 'me_da_igual', label: 'Me da igual', emoji: '👌' },
        ],
      },
    ],
  },
  {
    id: 'actividades', title: 'Actividades', emoji: '🎯',
    questions: [
      {
        id: 'interes_actividades', type: 'scale', kind: 'preferencia',
        title: '¿Cuánto te interesa cada cosa?',
        description: '1 = nada, 5 = muchísimo. Puedes dejar alguna sin valorar.',
        items: [
          { value: 'fiesta', label: 'Fiesta, bares y discotecas', emoji: '🍹' },
          { value: 'cultura', label: 'Museos y monumentos', emoji: '🏛️' },
          { value: 'playa', label: 'Playa y actividades acuáticas', emoji: '🌊' },
          { value: 'naturaleza', label: 'Excursiones y naturaleza', emoji: '🥾' },
          { value: 'gastronomia', label: 'Comer bien y compras', emoji: '🍤' },
          { value: 'relax', label: 'Relax y descanso', emoji: '😴' },
        ],
      },
    ],
  },
  {
    id: 'prioridades', title: 'Prioridades', emoji: '⭐',
    questions: [
      {
        id: 'prioridades', type: 'priority', kind: 'preferencia',
        title: '¿Qué es imprescindible para ti?',
        description: 'Clasifica cada cosa. "Imprescindible" se tratará como condición; úsalo con cuidado.',
        items: [
          { value: 'precio', label: 'Que sea barato', emoji: '💸' },
          { value: 'destino', label: 'Un destino concreto', emoji: '📍' },
          { value: 'fechas', label: 'Mis fechas preferidas', emoji: '📅' },
          { value: 'alojamiento', label: 'Buen alojamiento', emoji: '🛎️' },
          { value: 'fiesta', label: 'Fiesta', emoji: '🎉' },
          { value: 'descanso', label: 'Descanso', emoji: '🧘' },
          { value: 'transporte', label: 'Transporte cómodo', emoji: '💺' },
        ],
      },
      {
        id: 'restricciones', type: 'longtext', kind: 'restriccion',
        title: '¿Alguna limitación que debamos tener en cuenta?',
        description: 'Trabajo, movilidad, alimentación… Solo lo que quieras contar: el organizador lo leerá.',
        placeholder: 'Ej.: no puedo coger más de 3 días libres seguidos', maxLength: 400,
      },
      {
        id: 'comentarios', type: 'longtext', kind: 'dato',
        title: '¿Algo más para que estés realmente a gusto en el viaje?',
        placeholder: 'Escribe lo que quieras (opcional)', maxLength: 600,
      },
    ],
  },
]

/** Preguntas visibles en orden, teniendo en cuenta las condiciones. */
export function visibleQuestions(answers: Answers) {
  return BLOCKS.flatMap((block) =>
    block.questions
      .filter((q) => !q.showIf || q.showIf(answers))
      .map((q) => ({ block, question: q })),
  )
}

export function allQuestionIds() {
  return BLOCKS.flatMap((b) => b.questions.map((q) => q.id))
}
