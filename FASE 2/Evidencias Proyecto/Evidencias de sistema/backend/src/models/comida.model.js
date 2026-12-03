// Acceso a datos del gestor de alimentación (FS-HU-09 y FS-HU-10): catálogo de alimentos y comidas registradas. Toda
// consulta de registros filtra por el dueño: un registro ajeno se comporta como inexistente.
const prisma = require('./prisma');

const ALIMENTO = { id: true, nombre: true, sinonimos: true, calorias: true, proteinasG: true, carbohidratosG: true, grasasG: true, activo: true };
const REGISTRO = {
  id: true, fecha: true, momento: true, alimentoId: true, descripcionAlimento: true, gramos: true, unidad: true, cantidad: true,
  calorias: true, proteinasG: true, carbohidratosG: true, grasasG: true, origen: true, fechaCreacion: true,
};
const comoDia = (fecha) => new Date(`${fecha}T00:00:00Z`);

// Cada palabra debe aparecer en el nombre o en los sinónimos. La intercalación utf8mb4_unicode_ci de MySQL ignora
// mayúsculas y tildes: «platano» encuentra «Plátano». Solo los alimentos activos (FS-HU-30): uno desactivado por el
// administrador conserva sus registros, pero ya no se ofrece.
function buscarAlimentos(palabras, limite) {
  return prisma.alimento.findMany({
    where: { activo: true, AND: palabras.map((palabra) => ({ OR: [{ nombre: { contains: palabra } }, { sinonimos: { contains: palabra } }] })) },
    orderBy: { nombre: 'asc' },
    take: limite,
    select: ALIMENTO,
  });
}

const obtenerAlimento = (id) => prisma.alimento.findUnique({ where: { id }, select: ALIMENTO });

function delDia(usuarioId, fecha) {
  return prisma.registroComida.findMany({
    where: { usuarioId, fecha: comoDia(fecha) },
    orderBy: [{ fechaCreacion: 'asc' }, { id: 'asc' }],
    select: REGISTRO,
  });
}

// Calorías de cada día entre dos fechas, para el progreso semanal.
function caloriasPorDia(usuarioId, desde, hasta) {
  return prisma.registroComida.groupBy({
    by: ['fecha'],
    where: { usuarioId, fecha: { gte: comoDia(desde), lte: comoDia(hasta) } },
    _sum: { calorias: true },
  });
}

// Calorías y macronutrientes de cada día entre dos fechas, para las estadísticas (FS-HU-26).
function totalesPorDia(usuarioId, desde, hasta) {
  return prisma.registroComida.groupBy({
    by: ['fecha'],
    where: { usuarioId, fecha: { gte: comoDia(desde), lte: comoDia(hasta) } },
    _sum: { calorias: true, proteinasG: true, carbohidratosG: true, grasasG: true },
  });
}

// Calorías de cada momento del día (desayuno, almuerzo…) entre dos fechas, para las estadísticas (11-11-2026).
function caloriasPorMomento(usuarioId, desde, hasta) {
  return prisma.registroComida.groupBy({
    by: ['momento'],
    where: { usuarioId, fecha: { gte: comoDia(desde), lte: comoDia(hasta) } },
    _sum: { calorias: true },
  });
}

// `db` es la transacción en curso, si la hay (alimentos agregados desde el chat).
const crear = ({ fecha, ...datos }, db = prisma) => db.registroComida.create({ data: { ...datos, fecha: comoDia(fecha) }, select: REGISTRO });
const obtener = (id, usuarioId) => prisma.registroComida.findFirst({ where: { id, usuarioId }, select: REGISTRO });
const actualizar = (id, datos) => prisma.registroComida.update({ where: { id }, data: datos, select: REGISTRO });
const eliminar = (id, usuarioId) => prisma.registroComida.deleteMany({ where: { id, usuarioId } });

// SC-49: gramos de las unidades caseras de unos alimentos: las del catálogo y, si se indica la persona, sus medidas propias.
function equivalencias(alimentoIds) {
  return prisma.equivalenciaAlimento.findMany({ where: { alimentoId: { in: alimentoIds } }, select: { alimentoId: true, unidad: true, gramos: true } });
}
function porcionesDe(usuarioId, alimentoIds) {
  return prisma.porcionUsuario.findMany({ where: { usuarioId, alimentoId: { in: alimentoIds } }, select: { alimentoId: true, unidad: true, gramos: true } });
}
const guardarPorcion = (usuarioId, alimentoId, unidad, gramos) => prisma.porcionUsuario.upsert({
  where: { usuarioId_alimentoId_unidad: { usuarioId, alimentoId, unidad } },
  create: { usuarioId, alimentoId, unidad, gramos },
  update: { gramos },
});

module.exports = {
  buscarAlimentos, obtenerAlimento, delDia, caloriasPorDia, totalesPorDia, caloriasPorMomento, crear, obtener, actualizar, eliminar,
  equivalencias, porcionesDe, guardarPorcion,
};
