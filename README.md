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

- **Invitación del organizador** (`#organizador`): crea el viaje (periodo, 3–6
  destinos candidatos, mínimo de asistentes) y genera el enlace `#g=TI1…`.
- **Envío directo con servidor** (Cloudflare Worker + KV, carpeta `worker/`):
  el informe se cifra en el móvil (ECDH P-256 + AES-GCM) con la clave pública
  del organizador. El servidor solo guarda texto cifrado (`TE1.…`).
- **Panel mínimo del organizador**: recibe y descifra respuestas, importa las
  que lleguen por WhatsApp, avisa de duplicados y permite excluir a alguien.
- Copia de seguridad de la clave del organizador (sin ella, si se borra el
  navegador, no se pueden leer las respuestas del servidor).

## Qué NO hace todavía

- Comparar presupuestos y fechas, detectar conflictos y generar propuestas.
- Bloques opcionales «Afinar mis respuestas» (O1–O10).

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm run build    # genera dist/index.html (un único archivo)
```

Las preguntas están en `src/data/questionnaire.ts`: cambiarlas no obliga a tocar
los componentes. El formato de exportación está en `src/lib/report.ts`.

## Publicación

Cada cambio en la rama `main` se publica solo (`.github/workflows/deploy.yml`):

1. Si existen los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`
   en GitHub, se publica el servidor (`worker/`) y se crea el almacenamiento KV.
2. Se compila la web con la dirección del servidor y se publica en GitHub Pages.

Sin esos secretos, la web funciona igual pero las respuestas solo llegan por
WhatsApp.

## API del servidor

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| POST | `/api/grupos` | organizador | Crea un viaje. Devuelve `grupoId` y `adminToken` |
| PUT | `/api/grupos/:g/informes/:id` | participante | Guarda `{ revision, cifrado }` si la revisión no es menor |
| GET | `/api/grupos/:g/informes` | organizador (`Bearer adminToken`) | Lista los informes cifrados |
| GET | `/api/salud` | — | Comprobación |

Servidor local: `cd worker && npm install && npm run dev`, y la web con
`VITE_API_URL=http://localhost:8787 npm run dev`.
