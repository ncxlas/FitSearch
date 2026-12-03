// Acceso a datos de la tabla resenas_gimnasio (revisión del PO del 01-12-2026), como resena.model para los profesionales.
const prisma = require('./prisma');

// Sin la foto de quien escribe, como en las reseñas de profesionales (revisión del PR 62): queda el nombre público.
const seleccion = {
  id: true, usuarioId: true, puntaje: true, comentario: true, fechaCreacion: true, fechaActualizacion: true,
  usuario: { select: { nombre: true } },
};
// Filtro de la ficha: positivas (4 y 5 estrellas) o negativas (1 y 2).
const TIPOS = { positivas: { gte: 4 }, negativas: { lte: 2 } };
const clave = (usuarioId, establecimientoId) => ({ usuarioId_establecimientoId: { usuarioId, establecimientoId } });

async function listar(establecimientoId, { pagina, limite, tipo }) {
  const where = { establecimientoId, ...(TIPOS[tipo] && { puntaje: TIPOS[tipo] }) };
  const [filas, total] = await Promise.all([
    prisma.resenaGimnasio.findMany({
      where, select: seleccion, orderBy: [{ fechaActualizacion: 'desc' }, { id: 'desc' }], skip: (pagina - 1) * limite, take: limite,
    }),
    prisma.resenaGimnasio.count({ where }),
  ]);
  return { filas, total };
}

async function distribucion(establecimientoId) {
  const grupos = await prisma.resenaGimnasio.groupBy({ by: ['puntaje'], where: { establecimientoId }, _count: { _all: true } });
  return grupos.map((grupo) => ({ puntaje: grupo.puntaje, cantidad: grupo._count._all }));
}

const buscarDelUsuario = (usuarioId, establecimientoId) => prisma.resenaGimnasio.findUnique({ where: clave(usuarioId, establecimientoId), select: seleccion });

// Una reseña por persona y gimnasio: si ya existe, se reemplaza.
async function guardar(usuarioId, establecimientoId, { puntaje, comentario }) {
  const existente = await prisma.resenaGimnasio.findUnique({ where: clave(usuarioId, establecimientoId), select: { id: true } });
  const fila = await prisma.resenaGimnasio.upsert({
    where: clave(usuarioId, establecimientoId),
    create: { usuarioId, establecimientoId, puntaje, comentario },
    update: { puntaje, comentario },
    select: seleccion,
  });
  return { fila, creada: !existente };
}

// Solo se califican gimnasios activos (uno desactivado ya no tiene ficha).
const gimnasioActivo = (establecimientoId) => prisma.establecimiento.findFirst({ where: { id: establecimientoId, activo: true }, select: { id: true } });

const eliminar = (usuarioId, establecimientoId) => prisma.resenaGimnasio.deleteMany({ where: { usuarioId, establecimientoId } });

module.exports = { listar, distribucion, buscarDelUsuario, guardar, eliminar, gimnasioActivo };
