// Directorio de gimnasios (FS-HU-25; desde el 30-11-2026, SC-50, solo gimnasios y con su ficha completa): listado con
// filtros por comuna, distancia y servicio, y la ficha con contacto, redes, horario, servicios, planes y fotos.
const modelo = require('../models/establecimiento.model');
const { agruparPorRegion, nombreOficial } = require('../utils/regiones');
const ErrorHttp = require('../utils/ErrorHttp');
const { fotoUrlDe } = require('../utils/fotos');
const { urlFoto } = require('./fotoGimnasio.service');
const { profesionales: reglas } = require('../../../shared/reglas.json');
const resenas = require('./resenaGimnasio.service');

const redondear = (valor) => Math.round(Number(valor) * 10) / 10;
// MySQL entrega las columnas JSON ya leídas con Prisma y como texto en algunas consultas directas.
const json = (valor) => (typeof valor === 'string' ? JSON.parse(valor) : valor ?? null);

// Lo que muestran la tarjeta de la lista y el detalle bajo el mapa. MySQL entrega conteos como BigInt y coordenadas y
// distancias como Decimal.
function formatear(fila) {
  const portadaId = fila.portadaId == null ? null : Number(fila.portadaId);
  return {
    id: Number(fila.id),
    nombre: fila.nombre,
    comuna: nombreOficial(fila.comuna),
    direccion: fila.direccion,
    instagram: fila.instagram ?? null,
    telefono: fila.telefono ?? null,
    whatsapp: fila.whatsapp ?? null,
    horario: json(fila.horario),
    servicios: json(fila.servicios) ?? [],
    planes: json(fila.planes) ?? [],
    // Datos de Google Maps (revisión del PO del 01-12-2026): tipo de lugar, calificación, reseñas y cuándo se revisaron.
    tipo: fila.tipo ?? null,
    calificacionGoogle: fila.calificacionGoogle == null ? null : Number(fila.calificacionGoogle),
    resenasGoogle: fila.resenasGoogle == null ? null : Number(fila.resenasGoogle),
    googleRevisado: fila.googleRevisado ? new Date(fila.googleRevisado).toISOString().slice(0, 10) : null,
    // Reseñas de las personas de FitSearch (revisión del PO del 01-12-2026), con la misma forma que las de profesionales.
    calificacion: { promedio: fila.promedio == null ? null : redondear(fila.promedio), total: Number(fila.totalResenas ?? 0) },
    portadaUrl: portadaId ? urlFoto(portadaId) : null,
    ubicacionLat: Number(fila.ubicacionLat),
    ubicacionLng: Number(fila.ubicacionLng),
    distanciaKm: fila.distanciaKm === null || fila.distanciaKm === undefined ? null : redondear(fila.distanciaKm),
    totalProfesionales: Number(fila.totalProfesionales ?? 0),
  };
}

async function listar({ limite = reglas.porPagina, pagina = 1, ...filtros }) {
  const { filas, total } = await modelo.listar({ ...filtros, pagina, limite });
  return {
    establecimientos: filas.map(formatear),
    pagina,
    total,
    totalPaginas: Math.ceil(total / limite),
    hayMas: pagina * limite < total,
  };
}

// Revisión del PO del 01-12-2026: el mapa muestra todos los gimnasios de la búsqueda, con los mismos filtros, y no solo
// los de la página que se ve en la lista.
const MAPA_MAXIMO = 500;
async function mapa(filtros) {
  const { establecimientos, total } = await listar({ ...filtros, pagina: 1, limite: MAPA_MAXIMO });
  return { establecimientos, total, maximo: MAPA_MAXIMO };
}

// Un gimnasio desactivado por el administrador ya no tiene ficha: responde igual que uno inexistente.
async function ficha(id, usuario = null) {
  const fila = await modelo.buscarPorId(id);
  if (!fila) throw new ErrorHttp(404, 'No encontramos ese gimnasio');
  const { profesionales, fotos, descripcion, sitioWeb, facebook, tiktok, horarioNota, ...datos } = fila;
  const { resumenResenas, miResena, puedeResenar } = await resenas.deLaFicha(id, usuario);
  return {
    // Reseñas de FitSearch (revisión del PO del 01-12-2026): resumen por estrellas, la propia y si puede calificar.
    resumenResenas, miResena, puedeResenar,
    establecimiento: {
      ...formatear({
        ...datos, distanciaKm: null, totalProfesionales: profesionales.length, portadaId: fotos[0]?.id ?? null,
        promedio: resumenResenas.promedio, totalResenas: resumenResenas.total,
      }),
      descripcion: descripcion ?? null,
      sitioWeb: sitioWeb ?? null,
      facebook: facebook ?? null,
      tiktok: tiktok ?? null,
      horarioNota: horarioNota ?? null,
      fotos: fotos.map((foto) => ({ id: foto.id, url: urlFoto(foto.id) })),
      profesionales: profesionales.map((p) => ({
        id: p.id, nombre: p.usuario.nombre, fotoUrl: fotoUrlDe(p.usuario), especialidad: p.especialidad, modalidad: p.modalidad, verificado: p.verificado,
      })),
    },
  };
}

// Regiones con sus comunas y todas las comunas con gimnasios, con su nombre oficial (14-11-2026).
const filtros = async () => agruparPorRegion(await modelo.comunas());

module.exports = { listar, mapa, ficha, filtros };
