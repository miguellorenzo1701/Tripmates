# TRIPMATES

> La decisión del viaje empieza aquí.

App web para que un grupo de amigos decida un viaje. Esta primera parte es el
**cuestionario del participante**: cada amigo responde desde su móvil y envía su
informe al organizador por WhatsApp.

## Qué hace (v0.1)

- Cuestionario núcleo de 18 preguntas en 8 pantallas (unos 5 minutos).
- Distingue *respondida*, *me da igual*, *no lo sé* y *sin responder*.
- Marca qué es condición obligatoria (⛔) y qué es preferencia.
- Guarda las respuestas automáticamente **en el navegador de ese móvil** (no se
  sincronizan con nadie).
- Revisión editable antes de enviar.
- Informe con resumen legible + código `TM1` (comprimido, con control de
  integridad) para que el panel del organizador lo importe.
- Enviar por WhatsApp, compartir, copiar o descargar copia `.json`.

## Qué NO hace todavía

- Panel del organizador (importar informes, cruzar datos). Es la siguiente fase.
- Enlace de invitación del organizador (`#g=TI1…`).
- Bloques opcionales «Afinar mis respuestas» (O1–O10).
- No hay servidor: nada se guarda fuera del móvil de cada persona.

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm run build    # genera dist/index.html (un único archivo)
```

Las preguntas están en `src/data/questionnaire.ts`: cambiarlas no obliga a tocar
los componentes. El formato de exportación está en `src/lib/report.ts`.

## Publicación

Cada cambio en la rama `main` se publica solo en GitHub Pages
(`.github/workflows/deploy.yml`).
