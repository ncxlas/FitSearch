// Reseñas de gimnasios (revisión del PO del 01-12-2026): el mismo sistema de las reseñas de profesionales (FS-HU-24),
// con su resumen por estrellas, filtro de positivas y negativas, y una reseña por persona que se puede editar o borrar.
// Cualquier cuenta de usuario puede calificar un gimnasio activo: no hay citas que verificar.
const modelo = require('../models/resenaGimnasio.model');
const { resumirResenas, formatearResena } = require('./profesional.service');
const ErrorHttp = require('../utils/ErrorHttp');
const { resena: reglas } = require('../../../shared/reglas.json');

async function gimnasioExistente(establecimientoId) {
  if (!(await modelo.gimnasioActivo(establecimientoId))) throw new ErrorHttp(404, 'No encontramos ese gimnasio');
}

const resumen = async (establecimientoId) => resumirResenas(await modelo.distribucion(establecimientoId));

// Lo que la ficha muestra de las reseñas: el resumen, la reseña propia y si la persona puede calificar.
async function deLaFicha(establecimientoId, usuario) {
  const [resumenResenas, propia] = await Promise.all([resumen(establecimientoId), usuario ? modelo.buscarDelUsuario(usuario.id, establecimientoId) : null]);
  return { resumenResenas, miResena: propia ? formatearResena(propia, usuario.id) : null, puedeResenar: usuario?.rol === 'usuario' };
}

async function listar(establecimientoId, usuarioId, pagina = 1, tipo = undefined) {
  await gimnasioExistente(establecimientoId);
  const { filas, total } = await modelo.listar(establecimientoId, { pagina, limite: reglas.porPagina, tipo });
  return { resenas: filas.map((fila) => formatearResena(fila, usuarioId)), pagina, total, totalPaginas: Math.ceil(total / reglas.porPagina) };
}

async function guardar(establecimientoId, usuario, { puntaje, comentario }) {
  await gimnasioExistente(establecimientoId);
  const { fila, creada } = await modelo.guardar(usuario.id, establecimientoId, { puntaje, comentario: comentario || null });
  return { creada, resena: formatearResena(fila, usuario.id), resumenResenas: await resumen(establecimientoId) };
}

async function eliminar(establecimientoId, usuarioId) {
  await gimnasioExistente(establecimientoId);
  const { count } = await modelo.eliminar(usuarioId, establecimientoId);
  if (!count) throw new ErrorHttp(404, 'Aún no has calificado este gimnasio');
  return { resumenResenas: await resumen(establecimientoId) };
}

module.exports = { listar, guardar, eliminar, deLaFicha };
