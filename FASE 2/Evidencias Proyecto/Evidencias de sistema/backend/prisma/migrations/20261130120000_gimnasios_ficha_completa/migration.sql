-- SC-50 (pedido del PO, 30-11-2026): el directorio queda solo con gimnasios y cada gimnasio tiene una ficha completa.
--
-- 1. Los centros de salud salen de FitSearch. Los profesionales asociados a uno quedan sin establecimiento (la clave
--    foránea ya lo haría con ON DELETE SET NULL; se deja explícito para que se lea en la migración). Sin otra categoría,
--    la columna categoria deja de existir.
UPDATE `profesionales` SET `establecimiento_id` = NULL
WHERE `establecimiento_id` IN (SELECT `id` FROM `establecimientos` WHERE `categoria` <> 'gimnasio');
DELETE FROM `establecimientos` WHERE `categoria` <> 'gimnasio';

-- 2. Datos de la ficha, todos opcionales y cargados por el administrador: descripción, teléfono y WhatsApp, sitio web,
--    Facebook y TikTok (Instagram ya existía), horario por día con una nota, servicios y comodidades, y planes con su
--    precio de referencia. El horario, los servicios y los planes son JSON: se leen y se guardan siempre completos con
--    el gimnasio y no se consultan por separado (solo los servicios, para el filtro, con JSON_CONTAINS).
-- AlterTable
ALTER TABLE `establecimientos` DROP COLUMN `categoria`,
    ADD COLUMN `descripcion` VARCHAR(500) NULL,
    ADD COLUMN `facebook` VARCHAR(100) NULL,
    ADD COLUMN `horario` JSON NULL,
    ADD COLUMN `horario_nota` VARCHAR(150) NULL,
    ADD COLUMN `planes` JSON NULL,
    ADD COLUMN `servicios` JSON NULL,
    ADD COLUMN `sitio_web` VARCHAR(255) NULL,
    ADD COLUMN `telefono` VARCHAR(20) NULL,
    ADD COLUMN `tiktok` VARCHAR(30) NULL,
    ADD COLUMN `whatsapp` VARCHAR(20) NULL;

-- 3. Fotos del gimnasio: hasta 6 por gimnasio, la primera por orden es la portada. Se borran con el gimnasio.
-- CreateTable
CREATE TABLE `establecimiento_fotos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `establecimiento_id` INTEGER NOT NULL,
    `imagen` MEDIUMBLOB NOT NULL,
    `tipo` VARCHAR(20) NOT NULL,
    `orden` INTEGER NOT NULL DEFAULT 0,
    `fecha_creacion` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `establecimiento_fotos_establecimiento_id_orden_idx`(`establecimiento_id`, `orden`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `establecimiento_fotos` ADD CONSTRAINT `establecimiento_fotos_establecimiento_id_fkey` FOREIGN KEY (`establecimiento_id`) REFERENCES `establecimientos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
