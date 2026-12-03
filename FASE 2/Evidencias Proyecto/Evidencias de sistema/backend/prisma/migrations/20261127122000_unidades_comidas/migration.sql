-- SC-49 (feedback de usuaria, 27-11-2026): registrar comidas por unidad (plato, porción, taza, vaso, cucharada, litros…)
-- además de gramos. registro_comida guarda cómo se anotó («1 plato»); los gramos siguen siendo la base del cálculo.
-- equivalencias_alimentos: gramos de una unidad casera de cada alimento del catálogo. porciones_usuario: la medida propia
-- de cada persona («mi plato de arroz = 180 g»), con prioridad sobre las demás.
-- AlterTable
ALTER TABLE `registro_comida` ADD COLUMN `cantidad` DECIMAL(7, 2) NULL,
    ADD COLUMN `unidad` VARCHAR(20) NULL;

-- CreateTable
CREATE TABLE `equivalencias_alimentos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `alimento_id` INTEGER NOT NULL,
    `unidad` VARCHAR(20) NOT NULL,
    `gramos` DECIMAL(6, 1) NOT NULL,

    UNIQUE INDEX `equivalencias_alimentos_alimento_id_unidad_key`(`alimento_id`, `unidad`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `porciones_usuario` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER NOT NULL,
    `alimento_id` INTEGER NOT NULL,
    `unidad` VARCHAR(20) NOT NULL,
    `gramos` DECIMAL(6, 1) NOT NULL,
    `fecha_actualizacion` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `porciones_usuario_alimento_id_idx`(`alimento_id`),
    UNIQUE INDEX `porciones_usuario_usuario_id_alimento_id_unidad_key`(`usuario_id`, `alimento_id`, `unidad`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `equivalencias_alimentos` ADD CONSTRAINT `equivalencias_alimentos_alimento_id_fkey` FOREIGN KEY (`alimento_id`) REFERENCES `alimentos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `porciones_usuario` ADD CONSTRAINT `porciones_usuario_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `porciones_usuario` ADD CONSTRAINT `porciones_usuario_alimento_id_fkey` FOREIGN KEY (`alimento_id`) REFERENCES `alimentos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Equivalencias por alimento (gramos aproximados de una unidad casera). Se cruzan por nombre con el catálogo: si un
-- alimento no existe en la base, simplemente no se carga su equivalencia.
INSERT INTO `equivalencias_alimentos` (`alimento_id`, `unidad`, `gramos`)
SELECT a.`id`, e.`unidad`, e.`gramos` FROM (
  SELECT 'Huevo cocido', 'unidad', 50
  UNION ALL SELECT 'Clara de huevo', 'unidad', 33
  UNION ALL SELECT 'Pan blanco (marraqueta)', 'unidad', 100
  UNION ALL SELECT 'Pan integral', 'unidad', 40
  UNION ALL SELECT 'Plátano', 'unidad', 120
  UNION ALL SELECT 'Manzana', 'unidad', 180
  UNION ALL SELECT 'Naranja', 'unidad', 150
  UNION ALL SELECT 'Pera', 'unidad', 170
  UNION ALL SELECT 'Kiwi', 'unidad', 75
  UNION ALL SELECT 'Palta', 'unidad', 150
  UNION ALL SELECT 'Palta', 'cucharada', 15
  UNION ALL SELECT 'Tomate', 'unidad', 120
  UNION ALL SELECT 'Zanahoria', 'unidad', 80
  UNION ALL SELECT 'Cebolla', 'unidad', 110
  UNION ALL SELECT 'Papa cocida', 'unidad', 150
  UNION ALL SELECT 'Papa cocida', 'plato', 250
  UNION ALL SELECT 'Camote cocido', 'unidad', 130
  UNION ALL SELECT 'Arroz blanco cocido', 'plato', 200
  UNION ALL SELECT 'Arroz blanco cocido', 'taza', 160
  UNION ALL SELECT 'Arroz blanco cocido', 'porcion', 150
  UNION ALL SELECT 'Arroz integral cocido', 'plato', 200
  UNION ALL SELECT 'Arroz integral cocido', 'taza', 195
  UNION ALL SELECT 'Arroz integral cocido', 'porcion', 150
  UNION ALL SELECT 'Fideos cocidos', 'plato', 220
  UNION ALL SELECT 'Fideos cocidos', 'taza', 140
  UNION ALL SELECT 'Fideos cocidos', 'porcion', 180
  UNION ALL SELECT 'Quinoa cocida', 'plato', 200
  UNION ALL SELECT 'Quinoa cocida', 'taza', 185
  UNION ALL SELECT 'Lentejas cocidas', 'plato', 250
  UNION ALL SELECT 'Lentejas cocidas', 'taza', 200
  UNION ALL SELECT 'Garbanzos cocidos', 'plato', 250
  UNION ALL SELECT 'Garbanzos cocidos', 'taza', 165
  UNION ALL SELECT 'Porotos negros cocidos', 'plato', 250
  UNION ALL SELECT 'Porotos negros cocidos', 'taza', 170
  UNION ALL SELECT 'Choclo cocido', 'taza', 165
  UNION ALL SELECT 'Choclo cocido', 'unidad', 100
  UNION ALL SELECT 'Brócoli cocido', 'taza', 90
  UNION ALL SELECT 'Brócoli cocido', 'plato', 150
  UNION ALL SELECT 'Espinaca', 'taza', 30
  UNION ALL SELECT 'Lechuga', 'taza', 50
  UNION ALL SELECT 'Lechuga', 'plato', 100
  UNION ALL SELECT 'Leche entera', 'taza', 245
  UNION ALL SELECT 'Leche entera', 'vaso', 205
  UNION ALL SELECT 'Leche descremada', 'taza', 245
  UNION ALL SELECT 'Leche descremada', 'vaso', 205
  UNION ALL SELECT 'Jugo de naranja', 'vaso', 210
  UNION ALL SELECT 'Jugo de naranja', 'taza', 250
  UNION ALL SELECT 'Bebida cola', 'vaso', 210
  UNION ALL SELECT 'Bebida cola', 'litro', 1040
  UNION ALL SELECT 'Café negro', 'taza', 240
  UNION ALL SELECT 'Yogur natural', 'unidad', 125
  UNION ALL SELECT 'Yogur natural', 'taza', 245
  UNION ALL SELECT 'Yogur griego natural', 'unidad', 150
  UNION ALL SELECT 'Yogur griego natural', 'taza', 245
  UNION ALL SELECT 'Queso cottage', 'taza', 225
  UNION ALL SELECT 'Queso cottage', 'cucharada', 15
  UNION ALL SELECT 'Queso gauda', 'unidad', 20
  UNION ALL SELECT 'Avena en hojuelas', 'taza', 80
  UNION ALL SELECT 'Avena en hojuelas', 'cucharada', 10
  UNION ALL SELECT 'Granola', 'taza', 110
  UNION ALL SELECT 'Granola', 'cucharada', 12
  UNION ALL SELECT 'Aceite de oliva', 'cucharada', 13.5
  UNION ALL SELECT 'Aceite de oliva', 'cucharadita', 4.5
  UNION ALL SELECT 'Mantequilla', 'cucharada', 14
  UNION ALL SELECT 'Mantequilla', 'cucharadita', 5
  UNION ALL SELECT 'Mantequilla de maní', 'cucharada', 16
  UNION ALL SELECT 'Mantequilla de maní', 'cucharadita', 5
  UNION ALL SELECT 'Miel', 'cucharada', 21
  UNION ALL SELECT 'Miel', 'cucharadita', 7
  UNION ALL SELECT 'Azúcar', 'cucharada', 12.5
  UNION ALL SELECT 'Azúcar', 'cucharadita', 4
  UNION ALL SELECT 'Almendras', 'porcion', 30
  UNION ALL SELECT 'Almendras', 'unidad', 1.2
  UNION ALL SELECT 'Nueces', 'porcion', 30
  UNION ALL SELECT 'Nueces', 'unidad', 5
  UNION ALL SELECT 'Maní', 'porcion', 30
  UNION ALL SELECT 'Maní', 'cucharada', 9
  UNION ALL SELECT 'Chocolate amargo 70 %', 'porcion', 25
  UNION ALL SELECT 'Chocolate amargo 70 %', 'unidad', 10
  UNION ALL SELECT 'Frutillas', 'taza', 150
  UNION ALL SELECT 'Frutillas', 'unidad', 12
  UNION ALL SELECT 'Arándanos', 'taza', 145
  UNION ALL SELECT 'Uvas', 'taza', 150
  UNION ALL SELECT 'Uvas', 'unidad', 5
  UNION ALL SELECT 'Pechuga de pollo cocida', 'porcion', 120
  UNION ALL SELECT 'Pechuga de pollo cocida', 'unidad', 170
  UNION ALL SELECT 'Trutro de pollo cocido, sin piel', 'unidad', 95
  UNION ALL SELECT 'Trutro de pollo cocido, sin piel', 'porcion', 120
  UNION ALL SELECT 'Carne molida de vacuno 10 % grasa, cocida', 'porcion', 120
  UNION ALL SELECT 'Salmón cocido', 'porcion', 150
  UNION ALL SELECT 'Pescado blanco cocido (merluza o reineta)', 'porcion', 150
  UNION ALL SELECT 'Atún en agua, escurrido', 'unidad', 120
  UNION ALL SELECT 'Atún en agua, escurrido', 'porcion', 80
  UNION ALL SELECT 'Papas fritas', 'porcion', 115
) AS e (`nombre`, `unidad`, `gramos`)
JOIN `alimentos` a ON a.`nombre` = e.`nombre` COLLATE utf8mb4_unicode_ci;
