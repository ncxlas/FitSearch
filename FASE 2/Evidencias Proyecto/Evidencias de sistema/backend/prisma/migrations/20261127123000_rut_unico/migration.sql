-- SC-49 (feedback de usuaria, 27-11-2026): RUT único por tipo de cuenta. Las cuentas de usuario lo guardan en
-- datos_cuenta.rut (se pide al reservar la primera hora) y las profesionales siguen en profesionales.rut (verificación).
-- Ambos se guardan sin puntos y con guion (12345678-5).

-- Los RUT profesionales ya guardados quedan en el mismo formato.
UPDATE `profesionales` SET `rut` = UPPER(REPLACE(REPLACE(`rut`, '.', ''), ' ', '')) WHERE `rut` IS NOT NULL;
-- Si dos fichas tuvieran el mismo RUT, lo conserva la más antigua y las demás deberán volver a indicarlo al verificar.
UPDATE `profesionales` p
JOIN (SELECT `rut`, MIN(`id`) AS `conservar` FROM `profesionales` WHERE `rut` IS NOT NULL GROUP BY `rut` HAVING COUNT(*) > 1) d
  ON p.`rut` = d.`rut` AND p.`id` <> d.`conservar`
SET p.`rut` = NULL;

-- AlterTable
ALTER TABLE `datos_cuenta` ADD COLUMN `rut` VARCHAR(12) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `datos_cuenta_rut_key` ON `datos_cuenta`(`rut`);

-- CreateIndex
CREATE UNIQUE INDEX `profesionales_rut_key` ON `profesionales`(`rut`);
