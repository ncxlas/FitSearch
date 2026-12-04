const { Prisma } = require('@prisma/client');
const prisma = require('./prisma');
const { formasDeComuna, formasDeRegion } = require('../utils/regiones');
const { CON_FOTO } = require('../utils/fotos');

// Directorio de gimnasios (FS-HU-25; solo gimnasios desde el 30-11-2026, SC-50). Muestra los activos, tal como los
// registró el administrador (FS-HU-30). Igual que el buscador de profesionales, usa SQL parametrizado para calcular la
// distancia en MySQL (ST_Distance_Sphere) y ordenar y paginar en una sola consulta (DAS, D23).

// «Mejor evaluados» (revisión del PO del 01-12-2026) usa la calificación de Google ponderada por su número de reseñas:
// un 5,0 con una sola reseña no pasa delante de un 4,7 con 50. Es un promedio bayesiano, (n · nota + 10 · 4,5) / (n + 10):
// con pocas reseñas la nota se acerca a 4,5 y con muchas pesa la propia. Los que no tienen calificación van al final.
const NOTA_PONDERADA = Prisma.sql`(COALESCE(e.resenas_google, 0) * e.calificacion_google + 10 * 4.5) / (COALESCE(e.resenas_google, 0) + 10)`;
const ORDENES = {
  nombre: Prisma.sql`e.nombre ASC, e.id ASC`,
  cercania: Prisma.sql`distanciaKm ASC, e.id ASC`,
  calificacion: Prisma.sql`(e.calificacion_google IS NULL) ASC, ${NOTA_PONDERADA} DESC, e.resenas_google DESC, e.nombre ASC, e.id ASC`,
};

// Los profesionales asociados que se cuentan y se muestran son fichas de cuentas profesionales activas.
const PROFESIONALES_VISIBLES = Prisma.sql`
  FROM profesionales p
  JOIN usuarios u ON u.id = p.usuario_id
  JOIN roles r ON r.id = u.rol_id
  WHERE r.nombre = 'profesional' AND u.activo = true`;
const DONDE_PROFESIONAL_VISIBLE = { usuario: { activo: true, rol: { nombre: 'profesional' } } };

// La comuna guardada con sus espacios unidos, como unirEspacios de utils/regiones.js (15-11-2026).
const COMUNA = Prisma.sql`TRIM(REGEXP_REPLACE(e.comuna, '[[:space:]]+', ' '))`;

function construirConsulta({ q, calificacionMin, comuna, region, servicio, ubicacion, distanciaKm }) {
  const distancia = ubicacion
    ? Prisma.sql`ST_Distance_Sphere(POINT(e.ubicacion_lng, e.ubicacion_lat), POINT(${ubicacion.lng}, ${ubicacion.lat})) / 1000`
    : Prisma.sql`NULL`;
  const condiciones = [Prisma.sql`e.activo = true`];
  // Con una comuna basta; con solo la región, cualquiera de sus comunas (14-11-2026). Se compara con los espacios
  // unidos para que también aparezca una comuna guardada antes como «San  Antonio» (15-11-2026).
  if (comuna) condiciones.push(Prisma.sql`${COMUNA} IN (${Prisma.join(formasDeComuna(comuna))})`);
  else if (region) condiciones.push(Prisma.sql`${COMUNA} IN (${Prisma.join(formasDeRegion(region))})`);
  // Un servicio de la ficha (SC-50): la columna es una lista JSON de valores de shared/reglas.json.
  if (servicio) condiciones.push(Prisma.sql`JSON_CONTAINS(e.servicios, JSON_QUOTE(${servicio}))`);
  if (ubicacion && distanciaKm) condiciones.push(Prisma.sql`${distancia} <= ${distanciaKm}`);
  // Revisión del PO del 01-12-2026: texto en el nombre, la dirección o la comuna, y calificación mínima en Google.
  if (q) {
    // «%» y «_» se buscan como texto, no como comodines de LIKE.
    const patron = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    condiciones.push(Prisma.sql`(e.nombre LIKE ${patron} OR e.direccion LIKE ${patron} OR e.comuna LIKE ${patron} OR e.tipo LIKE ${patron})`);
  }
  if (calificacionMin) condiciones.push(Prisma.sql`e.calificacion_google >= ${calificacionMin}`);
  return { desde: Prisma.sql`FROM establecimientos e WHERE ${Prisma.join(condiciones, ' AND ')}`, distancia };
}

async function listar({ orden = 'nombre', pagina = 1, limite = 12, ...filtros }) {
  const { desde, distancia } = construirConsulta(filtros);
  const [filas, [{ total }]] = await Promise.all([
    prisma.$queryRaw`
      SELECT e.id, e.nombre, e.comuna, e.direccion, e.instagram, e.telefono, e.whatsapp, e.horario, e.servicios, e.planes,
        e.tipo, e.calificacion_google AS calificacionGoogle, e.resenas_google AS resenasGoogle, e.google_revisado AS googleRevisado,
        e.ubicacion_lat AS ubicacionLat, e.ubicacion_lng AS ubicacionLng,
        ${distancia} AS distanciaKm,
        (SELECT COUNT(*) ${PROFESIONALES_VISIBLES} AND p.establecimiento_id = e.id) AS totalProfesionales,
        (SELECT f.id FROM establecimiento_fotos f WHERE f.establecimiento_id = e.id ORDER BY f.orden, f.id LIMIT 1) AS portadaId,
        (SELECT AVG(r.puntaje) FROM resenas_gimnasio r WHERE r.establecimiento_id = e.id) AS promedio,
        (SELECT COUNT(*) FROM resenas_gimnasio r WHERE r.establecimiento_id = e.id) AS totalResenas
      ${desde}
      ORDER BY ${ORDENES[orden] || ORDENES.nombre}
      LIMIT ${limite} OFFSET ${(pagina - 1) * limite}`,
    prisma.$queryRaw`SELECT COUNT(*) AS total ${desde}`,
  ]);
  return { filas, total: Number(total) };
}

// Ficha de un gimnasio activo: todos sus datos, sus fotos (la portada primero) y sus profesionales asociados, primero los
// verificados por la plataforma.
function buscarPorId(id) {
  return prisma.establecimiento.findFirst({
    where: { id, activo: true },
    select: {
      id: true, nombre: true, comuna: true, direccion: true, instagram: true, ubicacionLat: true, ubicacionLng: true,
      descripcion: true, telefono: true, whatsapp: true, sitioWeb: true, facebook: true, tiktok: true,
      horario: true, horarioNota: true, servicios: true, planes: true, tipo: true, calificacionGoogle: true, resenasGoogle: true, googleRevisado: true,
      fotos: { select: { id: true }, orderBy: [{ orden: 'asc' }, { id: 'asc' }] },
      profesionales: {
        where: DONDE_PROFESIONAL_VISIBLE,
        // Con la foto de cada profesional (15-11-2026).
        select: { id: true, especialidad: true, modalidad: true, verificado: true, usuario: { select: { id: true, nombre: true, ...CON_FOTO } } },
        orderBy: [{ verificado: 'desc' }, { id: 'asc' }],
      },
    },
  });
}

// Comunas con gimnasios activos, para reconocer datos guardados y comprobar cobertura.
async function comunas(db = prisma) {
  const filas = await db.establecimiento.findMany({
    where: { activo: true, comuna: { not: null } },
    select: { comuna: true },
    distinct: ['comuna'],
    orderBy: { comuna: 'asc' },
  });
  return filas.map((fila) => fila.comuna);
}

module.exports = { listar, buscarPorId, comunas };
