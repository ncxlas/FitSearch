-- SC-49 (feedback de usuaria, 27-11-2026): al marcar «Otra» en las condiciones médicas, la persona escribe cuál es.
ALTER TABLE `informacion_salud` ADD COLUMN `condicion_otra` VARCHAR(100) NULL;
