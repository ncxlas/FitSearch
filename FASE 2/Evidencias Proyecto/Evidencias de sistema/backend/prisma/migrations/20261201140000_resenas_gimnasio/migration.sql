-- Reseñas de gimnasios (revisión del PO del 01-12-2026): como las de los profesionales (FS-HU-24), una por persona y
-- gimnasio, de 1 a 5 estrellas con un comentario opcional. Se borran con el gimnasio; al eliminar la cuenta, la reseña
-- queda con el nombre «Usuario eliminado» (la fila de la persona se anonimiza, SC-42).
-- CreateTable
CREATE TABLE `resenas_gimnasio` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER NOT NULL,
    `establecimiento_id` INTEGER NOT NULL,
    `puntaje` TINYINT NOT NULL,
    `comentario` VARCHAR(500) NULL,
    `fecha_creacion` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `fecha_actualizacion` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `resenas_gimnasio_establecimiento_id_idx`(`establecimiento_id`),
    UNIQUE INDEX `resenas_gimnasio_usuario_id_establecimiento_id_key`(`usuario_id`, `establecimiento_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `resenas_gimnasio` ADD CONSTRAINT `resenas_gimnasio_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resenas_gimnasio` ADD CONSTRAINT `resenas_gimnasio_establecimiento_id_fkey` FOREIGN KEY (`establecimiento_id`) REFERENCES `establecimientos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

