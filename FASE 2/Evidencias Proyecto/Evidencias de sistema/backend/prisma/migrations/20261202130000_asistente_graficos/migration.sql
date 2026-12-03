-- Revisión del PO del 02-12-2026: el asistente del administrador responde con gráficos; se guardan con el mensaje.
ALTER TABLE `mensajes` ADD COLUMN `graficos` JSON NULL;
