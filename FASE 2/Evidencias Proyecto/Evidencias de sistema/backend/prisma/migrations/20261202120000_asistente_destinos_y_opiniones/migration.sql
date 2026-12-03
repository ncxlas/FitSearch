-- Revisión del PO del 02-12-2026: el asistente lleva a la sección de la app que se le pide y el administrador revisa las
-- opiniones de todos los asistentes. Cada mensaje guarda qué asistente respondió (usuario, profesional o administrador),
-- a qué sección llevó (clave de reglas.asistente.destinos) y, si se marcó como no útil, el motivo y un comentario.

-- AlterTable
ALTER TABLE `mensajes` ADD COLUMN `comentario_valoracion` VARCHAR(300) NULL,
    ADD COLUMN `destino` VARCHAR(40) NULL,
    ADD COLUMN `espacio` VARCHAR(20) NOT NULL DEFAULT 'usuario',
    ADD COLUMN `motivo_valoracion` VARCHAR(30) NULL;


-- Las conversaciones que ya tenía un profesional (su asistente existe desde el 01-12-2026) quedan con su espacio.
UPDATE `mensajes` m
  JOIN `conversaciones` c ON c.`id` = m.`conversacion_id`
  JOIN `usuarios` u ON u.`id` = c.`usuario_id`
  JOIN `roles` r ON r.`id` = u.`rol_id`
SET m.`espacio` = r.`nombre`
WHERE r.`nombre` IN ('profesional', 'administrador');
