# Mejoras del feedback de una usuaria (SC-49) — 27-11-2026

Una usuaria probó FitSearch y dejó sus comentarios en un documento. El PO los ordenó en doce puntos, aclaró las dudas y aprobó implementarlos todos:

1. El buscador del Inicio se confundía con el asistente IA: ahora busca en toda la aplicación.
2. Accesos «Consultar hora», «Confirmar hora» y «Anular hora» en el Inicio y en la portada.
3. Las tarjetas de especialidad del Inicio se expanden y explican qué hace cada especialidad.
4. Recuadro «Mis documentos» bajo «Próximas citas».
5. Confirmación de asistencia un día antes, con aviso al profesional.
6. Comidas por unidad casera (plato, porción, taza, vaso, cucharada, litros…), con medidas generales y por alimento.
7. Ventana «Antes de elegir» al entrar a Profesionales, con «No volver a mostrar».
8. Varios lugares de atención por profesional, con agenda por lugar y sin choques.
9. «Mis documentos»: recetas, licencias y exámenes, también enviados por el chat.
10. RUT único por tipo de cuenta, pedido al reservar la primera hora (recomendación aceptada por el PO).
11. «Otra» condición médica con su descripción.
12. Cambiar de cuenta sin cerrar sesión, en celular y escritorio.

Casos: CP-292 a CP-303 de la Planilla. DAS 1.43 (D51 a D56). Rama `feat/mejoras-feedback-usuario`.

## Resultados

| Verificación | Resultado |
|---|---|
| Pruebas backend (Jest) | 828/828 aprobadas |
| Pruebas frontend (Vitest) | 641/641 aprobadas |
| `npm run test:mysql:feedback` (MySQL real, cuentas temporales) | 52/52 comprobaciones |
| Migraciones contra `schema.prisma` | Sin diferencias (`prisma migrate diff` vacío) |
| Lint backend y frontend | Sin errores |
| Build de producción del frontend | Correcto |
| Revisión en el navegador (escritorio 1440 px y celular 390 px) | Capturas 01 a 11 |

## Capturas

| N.° | Qué muestra |
|---|---|
| 01 | Inicio: buscador «Buscar en FitSearch», accesos a las citas y recuadro «Mis documentos» bajo «Próximas citas». |
| 02 | Buscador con el campo vacío: ideas para buscar en toda la aplicación. |
| 03 | «bajar de peso»: respuesta con los datos propios, acciones y, aparte, «Preguntarle al asistente IA». |
| 04 | Tarjeta de Kinesiología expandida: qué hace, cuándo conviene y qué esperar. |
| 05 | Ventana «Antes de elegir» al entrar a Profesionales. |
| 06 | Profesional con dos lugares: un marcador por lugar y «Ver horas en Melipilla» y «Ver horas en San Antonio». |
| 07 | Reserva con «¿Dónde quieres atenderte?» y la agenda del lugar elegido. |
| 08 | Ventana «Cambiar de cuenta» con la cuenta de usuario y la profesional. |
| 09 | Registrar comida: 1,5 platos de arroz = 300 g con la medida del alimento. |
| 10 | Después de cambiar a la cuenta profesional, sin cerrar la de usuario. |
| 11 | Inicio en el celular con los accesos a las citas. |

## Observaciones

- La geocodificación de los lugares nuevos usa la misma búsqueda de la ficha (Nominatim); en la prueba con MySQL real se simula para no consultar servicios externos.
- Los archivos de «Mis documentos» se guardan en `DOCUMENTS_STORAGE_DIR` (por defecto `backend/storage/documentos`, fuera de Git); `docker-compose.yml` agrega su volumen.
- Las cuentas de la revisión visual fueron temporales y se borraron al terminar.
