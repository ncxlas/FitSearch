-- SC-49 (feedback de usuaria, 27-11-2026): la persona confirma que asistirá a una cita confirmada; el profesional lo ve
-- en su agenda y recibe un aviso. Null mientras no la confirma.
ALTER TABLE `reservas` ADD COLUMN `asistencia_confirmada` DATETIME(0) NULL;
