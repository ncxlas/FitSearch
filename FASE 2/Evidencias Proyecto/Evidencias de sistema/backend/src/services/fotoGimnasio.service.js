// Fotos de un gimnasio (SC-50, 30-11-2026): hasta 6, la primera por orden es la portada. El administrador las sube desde
// Contenido; el navegador las achica antes (máximo 600 KB) y aquí se reconoce el formato por su contenido, no por el
// nombre ni por la cabecera. Se guardan en la base (establecimiento_fotos) y se muestran sin sesión en
// /api/establecimientos/fotos/:id, porque son la imagen pública del gimnasio.
const prisma = require('../models/prisma');
const ErrorHttp = require('../utils/ErrorHttp');
const { contenido } = require('../../../shared/reglas.json');

const reglas = contenido.establecimiento.fotos;
const MAX_BYTES = reglas.maxKb * 1024;
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function tipoDe(buffer) {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(FIRMA_PNG)) return 'image/png';
  if (buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

const urlFoto = (id) => `/api/establecimientos/fotos/${id}`;
const ORDEN = [{ orden: 'asc' }, { id: 'asc' }];

async function listarDe(establecimientoId, db = prisma) {
  const filas = await db.establecimientoFoto.findMany({ where: { establecimientoId }, select: { id: true }, orderBy: ORDEN });
  return filas.map(({ id }) => ({ id, url: urlFoto(id) }));
}

const fotoInvalida = (mensaje) => new ErrorHttp(400, mensaje, { foto: mensaje });

async function agregar(establecimientoId, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw fotoInvalida(`Adjunta una foto ${reglas.formatos}`);
  if (buffer.length > MAX_BYTES) throw fotoInvalida(`La foto debe pesar hasta ${reglas.maxKb} KB`);
  const tipo = tipoDe(buffer);
  if (!tipo) throw fotoInvalida(`Adjunta una foto ${reglas.formatos}`);
  return prisma.$transaction(async (tx) => {
    // Bloquea el gimnasio: dos subidas al mismo tiempo no pueden pasar juntas del máximo.
    const [gimnasio] = await tx.$queryRaw`SELECT id FROM establecimientos WHERE id = ${establecimientoId} FOR UPDATE`;
    if (!gimnasio) throw new ErrorHttp(404, 'No encontramos ese elemento');
    const actuales = await tx.establecimientoFoto.findMany({ where: { establecimientoId }, select: { orden: true } });
    if (actuales.length >= reglas.max) throw new ErrorHttp(409, `El gimnasio ya tiene ${reglas.max} fotos: quita una para subir otra`);
    const orden = actuales.reduce((mayor, { orden: valor }) => Math.max(mayor, valor), -1) + 1;
    await tx.establecimientoFoto.create({ data: { establecimientoId, imagen: buffer, tipo, orden } });
    return { fotos: await listarDe(establecimientoId, tx) };
  });
}

async function quitar(establecimientoId, fotoId) {
  const { count } = await prisma.establecimientoFoto.deleteMany({ where: { id: fotoId, establecimientoId } });
  if (!count) throw new ErrorHttp(404, 'No encontramos esa foto');
  return { fotos: await listarDe(establecimientoId) };
}

// El nuevo orden trae todas las fotos del gimnasio, una vez cada una; la primera queda de portada.
async function ordenar(establecimientoId, ids) {
  return prisma.$transaction(async (tx) => {
    const actuales = await listarDe(establecimientoId, tx);
    if (actuales.length !== ids.length || actuales.some(({ id }) => !ids.includes(id))) {
      throw new ErrorHttp(400, 'El orden debe incluir todas las fotos del gimnasio, una vez cada una');
    }
    for (const [orden, id] of ids.entries()) await tx.establecimientoFoto.update({ where: { id }, data: { orden } });
    return { fotos: await listarDe(establecimientoId, tx) };
  });
}

async function leer(fotoId) {
  const foto = await prisma.establecimientoFoto.findUnique({ where: { id: fotoId }, select: { imagen: true, tipo: true } });
  if (!foto) throw new ErrorHttp(404, 'No encontramos esa foto');
  return { imagen: Buffer.from(foto.imagen), tipo: foto.tipo };
}

module.exports = { agregar, quitar, ordenar, leer, listarDe, urlFoto, tipoDe };
