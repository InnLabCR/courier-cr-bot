# Guía de operación — Asistente Virtual Courier

Para quien opera el servicio (InnLab CR). No contiene claves: las claves viven como variables de entorno en Render y en el `.env` local.

## Antes de una demostración

1. **Despertar el servicio:** abre `https://courier-cr-bot.onrender.com/health` 2 o 3 minutos antes. En el plan gratis de Render el servicio se duerme tras 15 minutos sin tráfico y la primera respuesta tarda unos 45 segundos. La respuesta debe traer `"db":"ok"` y `"ai":"ok"`.
2. **Refrescar los paquetes de ejemplo:** desde la carpeta del proyecto, `npm run db:reset-demo`. Restaura 8 paquetes en estados variados con fechas frescas, sin tocar tarifas, información ni conversaciones.
3. **Abrir la demo:** `/demo`. Si se definió `DEMO_ACCESS_KEY`, usar el enlace completo `/demo?k=<clave>`.
4. Los estados de los paquetes quedan fijos (`PACKAGE_SIMULATION=off`). Para mostrar avance en vivo, usar el botón **Avanzar** en el panel (Paquetes).

## Desplegar un cambio

```bash
git push origin main
render deploys create srv-daf2aion74is7380udug --confirm
```

El auto-deploy de Render **no funciona** con este repositorio (se conectó por URL pública, sin autorización de GitHub), así que el segundo comando es obligatorio. Las migraciones de base de datos se aplican solas al arrancar (`prisma migrate deploy`).

Para cambiar una variable de entorno en Render: dashboard → servicio → Environment, **y luego hacer un deploy** (un simple restart no recarga las variables).

## Si el bot no responde

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `/health` tarda ~45 s | Render estaba dormido | Esperar y reintentar |
| `/health` con `"db":"error"` | Supabase pausó el proyecto por inactividad | Supabase → el proyecto → Restore project |
| `/health` con `"ai":"error"` o respuestas "problema técnico" | Sin saldo en Anthropic | console.anthropic.com → Billing |
| Los mensajes por WhatsApp no llegan al cliente | La cuenta de Twilio sigue en modo trial (error 21654) | Subir saldo y usar un número oficial de WhatsApp Business |
| El despliegue falla al arrancar | Base de datos pausada (las migraciones no pueden correr) | Restaurar Supabase y volver a desplegar |

La tarea "Keep alive" de GitHub Actions falla (y GitHub avisa por correo) cuando `db` o `ai` están en error.

## Claves y accesos

Claves en uso: `ADMIN_API_KEY` (panel y API `/admin`), `ANTHROPIC_API_KEY`, `TWILIO_AUTH_TOKEN`, contraseña de la base de datos (dentro de `DATABASE_URL` y `DIRECT_URL`) y `DEMO_ACCESS_KEY` (opcional). Para rotar una: cambiarla en su proveedor, actualizarla en Render y en el `.env` local, y desplegar. Rotar siempre que una clave se haya compartido por chat o correo.

## Privacidad y datos personales

- **Retención:** la purga corre sola cada 6 horas y elimina lo que supere `RETENTION_DAYS` (90 por defecto).
- **Solicitud de un titular** (acceso, corrección o borrado): el bot la pasa a una persona del equipo. Para borrar: panel → Conversaciones → abrir la conversación → **Borrar datos de este número**; o `POST /admin/personal-data/delete` con el header `x-admin-key`. Queda un registro con cantidades en la tabla `DeletionLog`.
- **Política pública:** `/privacidad`. Los términos de uso están en `/terminos`. Definir `PUBLIC_BASE_URL` y `PRIVACY_CONTACT`. Ambos textos deben revisarlos asesoría legal antes de usarse con clientes reales.

## Respaldos

**Automático (gratis):** el workflow `.github/workflows/backup.yml` saca un respaldo cada día (≈ 3 a. m. de Costa Rica), lo **cifra** con AES-256 y lo guarda 30 días como artefacto en GitHub → pestaña *Actions* → *Backup base de datos*. Necesita dos secretos del repositorio (Settings → Secrets and variables → Actions): `DATABASE_URL` (la cadena de conexión que usa Render) y `BACKUP_PASSPHRASE` (una frase larga que solo tú guardas; sin ella el respaldo no se puede abrir). Si falla, GitHub avisa por correo. También se puede lanzar a mano con *Run workflow*.

**Restaurar:** descarga el artefacto, descifra y restaura (no borra ni sobrescribe nada, solo inserta lo que falte):

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in courier-AAAA-MM-DD.json.enc -out courier.json
npm run db:restore -- courier.json
```

**Manual:** `npm run db:backup` guarda un JSON con todas las tablas en `backups/` (sin cifrar; contiene datos personales: guardarlo en un lugar privado y no subirlo a git).

Este respaldo cubre la falta de copias de Supabase gratis, pero no reemplaza al plan Pro (restauración puntual y copias gestionadas).

## Costos y límites

El detalle por cliente y por plan está en el archivo de costos y precios. Con el prompt cacheado, el costo de IA medido es de ≈ US$0.007 por mensaje con Claude Sonnet 5.5. Desde el 1-oct-2026 Meta cobra las respuestas después de 1,000 gratis al mes por número.
