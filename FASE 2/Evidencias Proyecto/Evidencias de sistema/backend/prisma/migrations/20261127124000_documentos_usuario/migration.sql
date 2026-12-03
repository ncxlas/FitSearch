-- SC-49 (feedback de usuaria, 27-11-2026): «Mis documentos». Recetas, licencias, exámenes y otros papeles que la persona
-- sube o guarda desde el chat con un profesional. Cada cuenta ve solo los suyos; el archivo vive en el almacenamiento del
-- backend con una clave aleatoria.
-- CreateTable
CREATE TABLE `documentos_usuario` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER NOT NULL,
    `tipo` VARCHAR(20) NOT NULL,
    `titulo` VARCHAR(120) NOT NULL,
    `emisor` VARCHAR(120) NULL,
    `profesional_id` INTEGER NULL,
    `fecha_documento` DATE NULL,
    `nota` VARCHAR(300) NULL,
    `origen` VARCHAR(20) NOT NULL DEFAULT 'propio',
    `mensaje_id` INTEGER NULL,
    `clave` VARCHAR(60) NOT NULL,
    `nombre_archivo` VARCHAR(150) NOT NULL,
    `mime` VARCHAR(40) NOT NULL,
    `tamano` INTEGER NOT NULL,
    `fecha_creacion` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `documentos_usuario_clave_key`(`clave`),
    INDEX `documentos_usuario_usuario_id_fecha_creacion_idx`(`usuario_id`, `fecha_creacion`),
    INDEX `documentos_usuario_profesional_id_idx`(`profesional_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `documentos_usuario` ADD CONSTRAINT `documentos_usuario_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documentos_usuario` ADD CONSTRAINT `documentos_usuario_profesional_id_fkey` FOREIGN KEY (`profesional_id`) REFERENCES `profesionales`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

