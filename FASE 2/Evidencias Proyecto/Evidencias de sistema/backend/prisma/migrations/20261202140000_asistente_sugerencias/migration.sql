-- Revisión del PO del 02-12-2026: el asistente del profesional propone preguntas para seguir la conversación; se guardan
-- con su respuesta para mostrarlas al volver a abrirla.
ALTER TABLE `mensajes` ADD COLUMN `sugerencias` JSON NULL;
