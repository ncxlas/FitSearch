// Validaciones del gestor de alimentación (FS-HU-09 y FS-HU-10). Los límites vienen de shared/reglas.json.
const { body, param, query } = require('express-validator');
const { comidas: reglas, perfil: reglasPerfil } = require('../../../shared/reglas.json');

const MOMENTOS = reglas.momentos.map(({ valor }) => valor);
const esFecha = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor) && new Date(`${valor}T00:00:00Z`).toISOString().slice(0, 10) === valor;
const mensajeFecha = 'La fecha debe tener el formato AAAA-MM-DD';
const mensajeGramos = `Indica entre ${reglas.gramos.min} y ${reglas.gramos.max} gramos`;

const id = param('id').isInt({ min: 1 }).withMessage('El registro indicado no es válido');
const fechaConsulta = query('fecha').optional().custom(esFecha).withMessage(mensajeFecha);
const fecha = body('fecha').optional().custom(esFecha).withMessage(mensajeFecha);

const busqueda = query('q')
  .isString().withMessage(`Escribe al menos ${reglas.busqueda.min} letras`).bail()
  .trim()
  .isLength({ min: reglas.busqueda.min, max: reglas.busqueda.max })
  .withMessage(`Escribe entre ${reglas.busqueda.min} y ${reglas.busqueda.max} caracteres`);

const periodo = query('periodo').optional().isIn(['semana', 'mes']).withMessage('Elige semana o mes');
const momento = body('momento').isIn(MOMENTOS).withMessage('Elige el momento del día');
const momentoOpcional = body('momento').optional().isIn(MOMENTOS).withMessage('Elige el momento del día');
const alimentoId = body('alimentoId').isInt({ min: 1 }).withMessage('Elige un alimento del catálogo').bail().toInt();
const gramos = body('gramos')
  .isFloat({ min: reglas.gramos.min, max: reglas.gramos.max }).withMessage(mensajeGramos).bail()
  .toFloat()
  .customSanitizer((valor) => Math.round(valor * 10) / 10);
const gramosOpcional = body('gramos').optional()
  .isFloat({ min: reglas.gramos.min, max: reglas.gramos.max }).withMessage(mensajeGramos).bail()
  .toFloat()
  .customSanitizer((valor) => Math.round(valor * 10) / 10);
// SC-49: con «unidad» (distinta de gramos) se indica la cantidad de esa unidad en vez de los gramos; «gramosPorUnidad» es
// la medida que ajustó la persona y «recordar» la guarda para ese alimento.
const UNIDADES = reglas.unidades.map(({ valor }) => valor);
const conUnidad = (req) => req.body?.unidad !== undefined && req.body.unidad !== 'g';
const unidad = body('unidad').optional().isIn(UNIDADES).withMessage('Elige una unidad de la lista');
const cantidad = body('cantidad').if((_valor, { req }) => conUnidad(req))
  .isFloat({ min: reglas.cantidad.min, max: reglas.cantidad.max }).withMessage(`Indica una cantidad entre ${reglas.cantidad.min} y ${reglas.cantidad.max}`).bail()
  .toFloat()
  .customSanitizer((valor) => Math.round(valor * 100) / 100);
const gramosPorUnidad = body('gramosPorUnidad').optional({ values: 'null' })
  .isFloat({ min: reglas.gramosPorUnidad.min, max: reglas.gramosPorUnidad.max })
  .withMessage(`Cada unidad debe pesar entre ${reglas.gramosPorUnidad.min} y ${reglas.gramosPorUnidad.max} g`).bail()
  .toFloat()
  .customSanitizer((valor) => Math.round(valor * 10) / 10);
const recordar = body('recordar').optional().isBoolean({ strict: true }).withMessage('Indica si quieres recordar esta medida');
// Los gramos son obligatorios solo si se anota en gramos.
const gramosSiCorresponde = body('gramos').if((_valor, { req }) => !conUnidad(req))
  .isFloat({ min: reglas.gramos.min, max: reglas.gramos.max }).withMessage(mensajeGramos).bail()
  .toFloat()
  .customSanitizer((valor) => Math.round(valor * 10) / 10);
const medidaComida = [unidad, cantidad, gramosPorUnidad, recordar, gramosSiCorresponde];
const algunCambio = body().custom((cuerpo) => cuerpo?.gramos !== undefined || cuerpo?.momento !== undefined)
  .withMessage('Indica los gramos o el momento del día');

// Plan de alimentación (11-11-2026). Elegir el plan: el de la meta o uno de la lista de personalizados.
const plan = [
  body('tipo').isIn(['meta', 'personalizado']).withMessage('Elige «Según tu meta» o «Personalizado»'),
  body('personalizadoId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Elige uno de tus planes personalizados').toInt(),
];
// Un plan personalizado de la lista: nombre y tres porcentajes enteros (el servicio exige que sumen 100).
const personalizado = [
  body('nombre').isString().withMessage('Ponle un nombre a tu plan'),
  body(['proteinas', 'carbohidratos', 'grasas']).isInt().withMessage('Escribe un porcentaje entero').toInt(),
  body('usar').optional().isBoolean({ strict: true }).withMessage('Indica si quieres usarlo desde hoy'),
];
const idPersonalizado = param('id').isInt({ min: 1 }).withMessage('El plan indicado no es válido').toInt();
// Meta de peso: el peso al que se quiere llegar y el ritmo semanal (el servicio revisa que tengan sentido con el perfil).
const metaPeso = [
  body('pesoObjetivoKg').isFloat({ min: 30, max: 300 }).withMessage('Escribe un peso entre 30 y 300 kg').toFloat(),
  body('ritmoSemanalKg').isFloat({ gt: 0 }).withMessage('Elige a qué ritmo quieres avanzar').toFloat(),
];
// Historial de peso (SC-43): el peso del día, en los mismos límites que el perfil, y la fecha (hoy si no se indica).
const { min: PESO_MIN, max: PESO_MAX } = reglasPerfil.pesoKg;
const peso = [
  body('pesoKg').isFloat({ min: PESO_MIN, max: PESO_MAX }).withMessage(`Escribe un peso entre ${PESO_MIN} y ${PESO_MAX} kg`).toFloat(),
  body('fecha').optional().custom(esFecha).withMessage(mensajeFecha),
];
const idPeso = param('id').isInt({ min: 1 }).withMessage('El pesaje indicado no es válido').toInt();
// Planes de comidas (SC-44): aquí solo la forma; planComida.service valida cada línea y junta los errores.
const planComida = [
  body('nombre').isString().withMessage('Ponle un nombre al plan'),
  body('tipo').isIn(['dia', 'semana']).withMessage('Elige si el plan es para un día o para una semana'),
  body('nota').optional({ values: 'null' }).isString().withMessage('La nota debe ser texto'),
  body('items').isArray({ min: 1, max: 200 }).withMessage('Agrega entre 1 y 200 líneas al plan'),
  body('usar').optional().isBoolean({ strict: true }).withMessage('Indica si quieres usarlo'),
];
const idPlanComida = param('id').isInt({ min: 1 }).withMessage('El plan indicado no es válido').toInt();
const usoPlanComida = body('enUso').isBoolean({ strict: true }).withMessage('Indica si el plan queda en uso');
const registrarPlanComida = [
  body('fecha').optional().custom(esFecha).withMessage(mensajeFecha),
  momento,
  body('items').isArray({ min: 1, max: 12 }).withMessage('Elige qué alimentos del plan comiste'),
];

module.exports = { medidaComida, planComida, idPlanComida, usoPlanComida, registrarPlanComida, peso, idPeso, plan, personalizado, idPersonalizado, metaPeso, id, fechaConsulta, fecha, busqueda, periodo, momento, momentoOpcional, alimentoId, gramos, gramosOpcional, algunCambio };
