-- SC-49 (feedback de usuaria, 27-11-2026): un profesional puede atender en varios lugares. ubicaciones_profesional guarda
-- los lugares además del principal de la ficha, y cada horario puede ser de uno (disponibilidades.ubicacion_id; null = el
-- principal). Los horarios nunca chocan entre lugares: el profesional es uno solo.
-- AlterTable
ALTER TABLE `disponibilidades` ADD COLUMN `ubicacion_id` INTEGER NULL;

-- CreateTable
CREATE TABLE `ubicaciones_profesional` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `profesional_id` INTEGER NOT NULL,
    `nombre` VARCHAR(80) NOT NULL,
    `comuna` VARCHAR(80) NOT NULL,
    `direccion` VARCHAR(150) NOT NULL,
    `ubicacion_lat` DECIMAL(10, 7) NOT NULL,
    `ubicacion_lng` DECIMAL(10, 7) NOT NULL,
    `activa` BOOLEAN NOT NULL DEFAULT true,
    `fecha_creacion` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `ubicaciones_profesional_profesional_id_idx`(`profesional_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `disponibilidades_ubicacion_id_idx` ON `disponibilidades`(`ubicacion_id`);

-- AddForeignKey
ALTER TABLE `ubicaciones_profesional` ADD CONSTRAINT `ubicaciones_profesional_profesional_id_fkey` FOREIGN KEY (`profesional_id`) REFERENCES `profesionales`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `disponibilidades` ADD CONSTRAINT `disponibilidades_ubicacion_id_fkey` FOREIGN KEY (`ubicacion_id`) REFERENCES `ubicaciones_profesional`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

