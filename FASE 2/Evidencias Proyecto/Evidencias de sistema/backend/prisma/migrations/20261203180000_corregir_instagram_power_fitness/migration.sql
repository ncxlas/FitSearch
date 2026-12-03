-- El perfil público corresponde al local de Centenario. Preserva otros perfiles.
UPDATE `establecimientos`
SET `instagram` = 'powerfitnesssanantonio'
WHERE `tipo` = 'Gimnasio'
  AND `comuna` = 'San Antonio'
  AND `nombre` = 'Gimnasio Power Fitness - San Antonio'
  AND `direccion` = 'Centenario 396'
  AND (`instagram` IS NULL OR `instagram` = '');

UPDATE `establecimientos`
SET `instagram` = NULL
WHERE `tipo` = 'Gimnasio'
  AND `comuna` = 'San Antonio'
  AND `nombre` = 'Gimnasio Power Fitness'
  AND `direccion` = 'Lautaro 1940, Barrancas'
  AND `instagram` = 'powerfitnesssanantonio';
