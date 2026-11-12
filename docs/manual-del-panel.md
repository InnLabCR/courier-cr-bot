# Manual del panel — Asistente Virtual Courier

Para el equipo de operaciones. Se entra en `/panel` con la contraseña que te entregó InnLab CR. La sesión dura 12 horas; después hay que volver a entrar.

## Paquetes

Lista de todos los paquetes con su estado. Se puede buscar por número de guía, contenido o destinatario.

- **Agregar paquete:** formulario al final de la página. Solo la guía es obligatoria.
- **Avanzar:** pasa el paquete a su siguiente estado (pendiente → recolectado → en tránsito → en reparto → entregado). Cada cambio queda en el historial.
- **Detalle** (clic en la guía): línea de tiempo del paquete y la opción **Forzar estado**, para poner cualquier estado (por ejemplo "Incidencia") con una ubicación y una nota.

Lo que el bot le responde a un cliente sale de esta información.

## Tarifas

Los precios que usa el bot al responder cuánto cuesta enviar. Se puede editar cada tarifa, agregar nuevas y **Desactivar** las que ya no se ofrecen (el bot deja de mencionarlas, pero no se pierden).

## Información

La base de conocimiento del bot: horarios, zonas de cobertura, cómo enviar, política de reclamos, etc. Cada entrada tiene un tema y una respuesta. Si el bot no sabe algo, agrega aquí la respuesta oficial; se refleja en la siguiente pregunta, sin instalar nada.

## Conversaciones

Historial de las conversaciones con el bot.

- **Solo escaladas:** las que pasaron a una persona del equipo. Abre la conversación para ver el motivo y, cuando la atiendas, **Marcar como resuelta**. Si el cliente se atendió solo después de escalar, el bot la cierra por sí mismo.
- **Borrar datos de este número:** elimina las conversaciones y escalaciones de esa persona y anonimiza sus encuestas y sus datos de destinatario. Úsalo cuando un cliente pida que borren sus datos. No se puede deshacer.

Las conversaciones se eliminan solas a los 90 días.

## Estadísticas

Se puede filtrar por 7, 30 o 90 días, o ver todo.

| Indicador | Qué significa |
|---|---|
| Mensajes contestados | Respuestas que dio el bot. Es la base del plan contratado. |
| Conversaciones | Conversaciones iniciadas en el periodo. |
| Resueltas sin humano | Conversaciones que no pasaron a una persona. |
| Tiempo de respuesta | Promedio de lo que tarda el bot en contestar. |
| Costo de IA (estimado) | Gasto estimado en inteligencia artificial, total y por mensaje. |
| Entregas a tiempo | Paquetes entregados a más tardar el día estimado. |
| NPS promedio | Calificación de 0 a 10 de la encuesta de satisfacción. |
| Escalaciones abiertas | Casos pendientes de atender por una persona. |

También hay mensajes por día (últimos 14 días), las consultas más frecuentes y los paquetes por estado.
