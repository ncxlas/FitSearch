-- Pedido del 03-12-2026: el asistente del usuario arma planes de macronutrientes y de comidas; la persona los guarda en
-- Comidas con un botón, una sola vez.
ALTER TABLE `mensajes` ADD COLUMN `plan_propuesto` JSON NULL,
    ADD COLUMN `plan_guardado_en` DATETIME(0) NULL;
