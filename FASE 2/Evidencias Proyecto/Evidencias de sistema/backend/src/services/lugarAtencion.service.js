// Lugares de atención de un profesional (SC-49, feedback de usuaria del 27-11-2026): «si atiende en San Antonio y en
// Melipilla, que el mapa muestre todos sus lugares y que la reserva tenga una agenda por lugar, sin choques».
// El lugar principal sigue en la ficha (profesionales.direccion, comuna y coordenadas, SC-24); aquí se agregan los demás,
// hasta el máximo de shared/reglas.json. La dirección se ubica en el mapa igual que la principal (geocodificacion.service).
const prisma = require('../models/prisma');
const geocodificacion = require('./geocodificacion.service');
const ErrorHttp = require('../utils/ErrorHttp');
const { nombreOficial } = require('../utils/regiones');
const { profesionales: reglas } = require('../../../shared/reglas.json');

const LIMITES = reglas.lugares;
const limpiar = (texto) => (typeof texto === 'string' ? texto.replace(/\s+/g, ' ').trim() : '');

const formatear = (l) => ({
  id: l.id,
  nombre: l.nombre,
  comuna: nombreOficial(l.comuna),
  direccion: l.direccion,
  ubicacionLat: Number(l.ubicacionLat),
  ubicacionLng: Number(l.ubicacionLng),
});

async function fichaDe(usuarioId) {
  const ficha = await prisma.profesional.findUnique({ where: { usuarioId }, select: { id: true, modalidad: true, comuna: true, direccion: true } });
  if (!ficha) throw new ErrorHttp(409, 'Completa tu ficha profesional antes de agregar lugares de atención');
  return ficha;
}

async function listarPropios(usuarioId) {
  const ficha = await fichaDe(usuarioId);
  const lugares = await prisma.ubicacionProfesional.findMany({ where: { profesionalId: ficha.id, activa: true }, orderBy: { id: 'asc' } });
  return { lugares: lugares.map(formatear) };
}

// Coordenadas marcadas en el mapa: números dentro del territorio de Chile (incluida Isla de Pascua), con 7 decimales.
function puntoEnChile(lat, lng) {
  if (lat === undefined || lat === null || lng === undefined || lng === null || lat === '' || lng === '') return null;
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || la < -56.6 || la > -17.4 || ln < -110 || ln > -66.3) {
    throw new ErrorHttp(400, 'El punto marcado en el mapa no está en Chile', { ubicacion: 'Marca el lugar dentro de Chile' });
  }
  return { lat: Math.round(la * 1e7) / 1e7, lng: Math.round(ln * 1e7) / 1e7 };
}

async function crear(usuarioId, datos) {
  const ficha = await fichaDe(usuarioId);
  if (ficha.modalidad === 'online') throw new ErrorHttp(409, 'Agrega lugares de atención cuando atiendas de forma presencial');
  if (!ficha.direccion) throw new ErrorHttp(409, 'Primero completa la dirección de tu lugar principal');
  const nombre = limpiar(datos.nombre);
  const comuna = limpiar(datos.comuna);
  const direccion = limpiar(datos.direccion);
  const detalles = {};
  if (nombre.length < LIMITES.nombre.min || nombre.length > LIMITES.nombre.max) detalles.nombre = `Ponle un nombre de ${LIMITES.nombre.min} a ${LIMITES.nombre.max} caracteres (ej.: «Consulta San Antonio»)`;
  if (comuna.length < 2 || comuna.length > reglas.comuna.max) detalles.comuna = 'Indica la comuna';
  if (direccion.length < LIMITES.direccion.min || direccion.length > LIMITES.direccion.max) detalles.direccion = 'Indica la calle y el número';
  if (Object.keys(detalles).length) throw new ErrorHttp(400, Object.values(detalles)[0], detalles);
  const activos = await prisma.ubicacionProfesional.count({ where: { profesionalId: ficha.id, activa: true } });
  if (activos >= LIMITES.max) throw new ErrorHttp(409, `Puedes agregar hasta ${LIMITES.max} lugares además del principal`);
  // Revisión del 28-11-2026: si el profesional marcó el lugar en el mapa, se usan esas coordenadas (dentro de Chile);
  // si no, se ubica la dirección escrita como siempre.
  const punto = puntoEnChile(datos.ubicacionLat, datos.ubicacionLng);
  const ubicacion = punto ? { ...punto, precision: 'mapa' } : await geocodificacion.ubicar({ comuna, direccion });
  const lugar = await prisma.ubicacionProfesional.create({
    data: { profesionalId: ficha.id, nombre, comuna: nombreOficial(comuna), direccion, ubicacionLat: ubicacion.lat, ubicacionLng: ubicacion.lng },
  });
  return { lugar: { ...formatear(lugar), precision: ubicacion.precision } };
}

// Un lugar con horarios por venir no se quita (se le pide retirarlos antes). Con historial queda inactivo; sin él se borra.
async function eliminar(usuarioId, id, hoy) {
  const ficha = await fichaDe(usuarioId);
  const lugar = await prisma.ubicacionProfesional.findFirst({ where: { id, profesionalId: ficha.id, activa: true } });
  if (!lugar) throw new ErrorHttp(404, 'No encontramos ese lugar');
  const futuros = await prisma.disponibilidad.count({ where: { ubicacionId: id, retirado: false, fecha: { gte: new Date(`${hoy}T00:00:00Z`) } } });
  if (futuros) throw new ErrorHttp(409, `Este lugar tiene ${futuros} ${futuros === 1 ? 'horario publicado' : 'horarios publicados'}. Retíralos antes de quitarlo`);
  const conHistorial = await prisma.disponibilidad.count({ where: { ubicacionId: id } });
  if (conHistorial) await prisma.ubicacionProfesional.update({ where: { id }, data: { activa: false } });
  else await prisma.ubicacionProfesional.delete({ where: { id } });
  return { id };
}

// Lugares activos de varios profesionales (buscador y ficha pública): Map profesionalId → lista.
async function lugaresDe(profesionalIds) {
  if (!profesionalIds.length) return new Map();
  const filas = await prisma.ubicacionProfesional.findMany({ where: { profesionalId: { in: profesionalIds }, activa: true }, orderBy: { id: 'asc' } });
  const mapa = new Map();
  for (const fila of filas) mapa.set(fila.profesionalId, [...(mapa.get(fila.profesionalId) ?? []), formatear(fila)]);
  return mapa;
}

// El lugar de un horario debe ser del profesional y estar activo (null = el principal).
async function exigirPropio(tx, profesionalId, ubicacionId) {
  if (ubicacionId === null || ubicacionId === undefined) return null;
  const lugar = await tx.ubicacionProfesional.findFirst({ where: { id: ubicacionId, profesionalId, activa: true }, select: { id: true } });
  if (!lugar) throw new ErrorHttp(400, 'Elige uno de tus lugares de atención', { ubicacionId: 'Elige uno de tus lugares de atención' });
  return lugar.id;
}

module.exports = { listarPropios, crear, eliminar, lugaresDe, exigirPropio, formatear };
