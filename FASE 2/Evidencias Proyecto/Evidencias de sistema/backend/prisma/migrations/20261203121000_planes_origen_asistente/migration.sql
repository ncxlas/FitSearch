-- Pedido del 03-12-2026: los planes de comidas que arma el asistente del usuario se guardan con origen «asistente».
ALTER TABLE `planes_comida` DROP CHECK `planes_comida_origen_chk`;
ALTER TABLE `planes_comida` ADD CONSTRAINT `planes_comida_origen_chk` CHECK (`origen` IN ('propio', 'profesional', 'asistente'));
