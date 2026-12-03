// Directorio de profesionales: listado con búsqueda y filtros (FS-HU-03, FS-HU-05, FS-HU-22) y ficha individual.
const modelo = require('../models/profesional.model');
const { agruparPorRegion, nombreOficial, nombreCompletoRegion, ubicarComuna } = require('../utils/regiones');
const resenaModel = require('../models/resena.model');
const especialidadModel = require('../models/especialidad.model');
const ErrorHttp = require('../utils/ErrorHttp');
// SC-49: otros lugares de atención de cada profesional (además del principal de la ficha).
const lugaresAtencion = require('./lugarAtencion.service');
const { fotoUrlConClave } = require('../utils/fotos');
const { profesionales: reglas, agenda: reglasAgenda } = require('../../../shared/reglas.json');
const { fechaEnChile, horaEnChile, sumarDias } = require('../utils/fechaChile');

// Momento actual en Chile para calcular las horas libres: el día y los segundos desde la medianoche.
function ahoraEnChile(ahora = new Date()) {
  const hora = horaEnChile(ahora);
  return { hoy: fechaEnChile(ahora), hora, segundos: Number(hora.slice(0, 2)) * 3600 + Number(hora.slice(3, 5)) * 60 };
}
const lista = (valor) => {
  if (Array.isArray(valor)) return valor;
  if (typeof valor === 'string') { try { const leido = JSON.parse(valor); return Array.isArray(leido) ? leido : []; } catch { return []; } }
  return [];
};

const redondear = (valor, decimales = 1) => Math.round(Number(valor) * 10 ** decimales) / 10 ** decimales;

// Resumen de la presentación del profesional para el buscador y el mapa (pedido del PO del 16-11-2026): ahí se muestra
// resumida; completa, solo en su perfil. Corta en una palabra completa y termina con «…».
const LARGO_RESUMEN = 160;
function resumir(texto, largo = LARGO_RESUMEN) {
  const limpio = (texto ?? '').replace(/\s+/g, ' ').trim();
  if (!limpio) return null;
  if (limpio.length <= largo) return limpio;
  const corte = limpio.slice(0, largo + 1);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > largo * 0.6 ? corte.slice(0, espacio) : limpio.slice(0, largo)).replace(/[\s,.;:!?¡¿-]+$/u, '')}…`;
}

// MySQL entrega conteos como BigInt, promedios y coordenadas como Decimal y booleanos como 0/1. Desde el 16-11-2026 la
// ficha pública no lleva la descripción de la ficha: en su lugar se muestra la presentación del profesional.
function formatearFicha(fila) {
  const totalResenas = Number(fila.totalResenas);
  return {
    id: Number(fila.id),
    nombre: fila.nombre,
    // Dirección de su foto de perfil, o null si no tiene (15-11-2026).
    fotoUrl: fotoUrlConClave(fila.usuarioId, fila.fotoClave),
    especialidad: fila.especialidad,
    // Con su nombre oficial («san antonio» se muestra San Antonio; 14-11-2026).
    comuna: fila.modalidad === 'online' ? null : nombreOficial(fila.comuna),
    direccion: fila.modalidad === 'online' ? null : fila.direccion ?? null,
    modalidad: fila.modalidad,
    verificado: Boolean(Number(fila.verificado)),
    ubicacionLat: fila.modalidad === 'online' || fila.ubicacionLat == null ? null : Number(fila.ubicacionLat),
    ubicacionLng: fila.modalidad === 'online' || fila.ubicacionLng == null ? null : Number(fila.ubicacionLng),
    establecimiento: fila.modalidad !== 'online' && fila.establecimientoNombre ? { nombre: fila.establecimientoNombre, direccion: fila.establecimientoDireccion } : null,
    calificacion: { promedio: totalResenas ? redondear(fila.promedio) : null, total: totalResenas },
    distanciaKm: fila.modalidad === 'online' || fila.distanciaKm == null ? null : redondear(fila.distanciaKm),
    esFavorito: Boolean(Number(fila.esFavorito)),
    // FS-HU-29 y precio referencial (09-11-2026). MySQL entrega JSON ya leído; por las dudas también se acepta texto.
    aniosExperiencia: fila.aniosExperiencia === null || fila.aniosExperiencia === undefined ? null : Number(fila.aniosExperiencia),
    formacion: lista(fila.formacion),
    atiendeA: lista(fila.atiendeA),
    registroSis: fila.registroSis ?? null,
    precioDesde: fila.precioDesde === null || fila.precioDesde === undefined ? null : Number(fila.precioDesde),
  };
}

async function listar({ limite = reglas.porPagina, pagina = 1, disponible, ...filtros }) {
  const ahora = ahoraEnChile();
  const dias = reglasAgenda.filtroDisponible.find((opcion) => opcion.valor === disponible)?.dias;
  const conHorasHasta = dias === undefined ? null : sumarDias(ahora.hoy, dias);
  const { filas, total } = await modelo.listar({ ...filtros, ahora, conHorasHasta, pagina, limite });
  // Próximas horas libres de cada tarjeta: se muestran y se pueden elegir desde el buscador.
  const { cantidad, dias: horizonte } = reglasAgenda.proximasHoras;
  const ids = filas.map((fila) => Number(fila.id));
  const [horas, lugares] = await Promise.all([modelo.proximasHoras(ids, ahora, sumarDias(ahora.hoy, horizonte)), lugaresAtencion.lugaresDe(ids)]);
  // SC-49 (revisión del 28-11-2026): además de las primeras horas de todas, las de cada lugar, para que la tarjeta muestre
  // una agenda por lugar cuando el profesional atiende en varios.
  const porProfesional = new Map();
  const porLugar = new Map();
  for (const h of horas) {
    const id = Number(h.profesionalId);
    const ubicacionId = h.ubicacionId == null ? null : Number(h.ubicacionId);
    const hora = { id: Number(h.id), fecha: h.fecha, horaInicio: h.horaInicio, horaFin: h.horaFin };
    const delProfesional = porProfesional.get(id) || [];
    if (delProfesional.length < cantidad) porProfesional.set(id, [...delProfesional, hora]);
    const clave = `${id}-${ubicacionId ?? 'principal'}`;
    const delLugar = porLugar.get(clave) || [];
    if (delLugar.length < cantidad) porLugar.set(clave, [...delLugar, hora]);
  }
  const agendasDe = (fila, otros) => (otros.length ? [
    { id: null, nombre: 'Lugar principal', comuna: fila.comuna ?? null, direccion: fila.direccion ?? null, horas: porLugar.get(`${Number(fila.id)}-principal`) || [] },
    ...otros.map((l) => ({ id: l.id, nombre: l.nombre, comuna: l.comuna, direccion: l.direccion, horas: porLugar.get(`${Number(fila.id)}-${l.id}`) || [] })),
  ] : []);
  return {
    profesionales: filas.map((fila) => ({
      ...formatearFicha(fila),
      presentacion: resumir(fila.presentacion),
      proximaHora: fila.proximaHora ? { fecha: fila.proximaHora.slice(0, 10), horaInicio: fila.proximaHora.slice(11, 16) } : null,
      proximasHoras: porProfesional.get(Number(fila.id)) || [],
      lugares: fila.modalidad === 'online' ? [] : lugares.get(Number(fila.id)) ?? [],
      agendas: agendasDe(fila, fila.modalidad === 'online' ? [] : lugares.get(Number(fila.id)) ?? []),
    })),
    pagina,
    total,
    totalPaginas: Math.ceil(total / limite),
    hayMas: pagina * limite < total,
  };
}

// Promedio, cantidad y cantidad por estrella a partir de la distribución de puntajes.
function resumirResenas(grupos) {
  const distribucion = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const { puntaje, cantidad } of grupos) distribucion[puntaje] = cantidad;
  const total = Object.values(distribucion).reduce((suma, cantidad) => suma + cantidad, 0);
  const suma = Object.entries(distribucion).reduce((acumulado, [puntaje, cantidad]) => acumulado + Number(puntaje) * cantidad, 0);
  return { promedio: total ? redondear(suma / total) : null, total, distribucion };
}

// Nombre visible del autor de una reseña: nombre y la inicial del apellido ("Rodrigo C."), nunca el correo.
function nombrePublico(nombre) {
  // Reseñas de cuentas eliminadas (SC-42): se muestran como «Usuario eliminado», sin abreviar.
  if (nombre === 'Usuario eliminado') return nombre;
  const [primero, segundo] = nombre.trim().split(/\s+/);
  return segundo ? `${primero} ${segundo[0].toUpperCase()}.` : primero;
}

function formatearResena(fila, usuarioId) {
  return {
    id: fila.id,
    autor: nombrePublico(fila.usuario.nombre),
    puntaje: fila.puntaje,
    comentario: fila.comentario ?? null,
    // «Cita verificada»: la reseña está respaldada por una cita confirmada que ya ocurrió (09-11-2026).
    verificada: Boolean(fila.reservaId),
    fecha: fila.fechaActualizacion.toISOString(),
    propia: fila.usuarioId === usuarioId,
  };
}

// Solo las cuentas de usuario califican, y nadie puede calificar su propia ficha profesional.
const puedeResenar = (usuario, fila) => usuario.rol === 'usuario' && Number(fila.usuarioId) !== usuario.id;

async function ficha(id, usuario) {
  const fila = await modelo.buscarPorId(id, usuario.id);
  if (!fila) throw new ErrorHttp(404, 'No encontramos este profesional');
  const habilitado = puedeResenar(usuario, fila);
  const { hoy: fecha, hora } = ahoraEnChile();
  const [grupos, propia, cita, lugares] = await Promise.all([
    resenaModel.distribucion(id),
    resenaModel.buscarDelUsuario(usuario.id, id),
    habilitado ? resenaModel.citaVerificable(usuario.id, id, { fecha, hora }) : null,
    lugaresAtencion.lugaresDe([Number(id)]),
  ]);
  // Reseñas verificadas (09-11-2026): una reseña nueva exige una cita confirmada que ya ocurrió; la propia se puede editar.
  const conCita = Boolean(propia || cita);
  const presencial = fila.modalidad !== 'online';
  return {
    // La ficha pública suma la presentación del profesional (su «Sobre mí») y la región de su comuna (15-11-2026).
    profesional: {
      ...formatearFicha(fila),
      presentacion: fila.presentacion?.trim() || null,
      region: presencial ? nombreCompletoRegion(ubicarComuna(fila.comuna)?.region) : null,
      lugares: presencial ? lugares.get(Number(id)) ?? [] : [],
    },
    resumenResenas: resumirResenas(grupos),
    miResena: propia ? formatearResena(propia, usuario.id) : null,
    puedeResenar: habilitado && conCita,
    ...(habilitado && !conCita && { motivoSinResena: 'sin_cita' }),
  };
}

// Valores de los filtros del buscador: especialidades, regiones con sus comunas y todas las comunas, con su nombre
// oficial (14-11-2026).
async function filtros() {
  const { especialidades, comunas } = await modelo.filtros();
  return { especialidades, ...agruparPorRegion(comunas) };
}

// Ficha propia del profesional (FS-HU-04): null mientras no la complete.
const formatearMiFicha = (fila) => fila && {
  id: fila.id,
  especialidad: fila.especialidad,
  descripcion: fila.descripcion ?? '',
  comuna: fila.modalidad === 'online' ? '' : fila.comuna ?? '',
  direccion: fila.modalidad === 'online' ? '' : fila.direccion ?? '',
  modalidad: fila.modalidad,
  verificado: Boolean(Number(fila.verificado)),
  ubicacionLat: fila.modalidad === 'online' || fila.ubicacionLat == null ? null : Number(fila.ubicacionLat),
  ubicacionLng: fila.modalidad === 'online' || fila.ubicacionLng == null ? null : Number(fila.ubicacionLng),
};

async function obtenerMiFicha(usuarioId) { return { ficha: formatearMiFicha(await modelo.obtenerPorUsuario(usuarioId)) }; }
// FS-HU-30: la especialidad, ya validada contra el catálogo (ficha.validators), se guarda con el nombre del catálogo
// («nutricion» queda «Nutrición»). Si es la que ya tenía la ficha y ahora está desactivada, se guarda tal cual.
async function guardarMiFicha(usuarioId, datos) {
  const delCatalogo = await especialidadModel.activaPorNombre(datos.especialidad);
  const ubicacion = datos.modalidad === 'online'
    ? { comuna: null, direccion: null, ubicacionLat: null, ubicacionLng: null, establecimientoId: null }
    : {};
  return { ficha: formatearMiFicha(await modelo.guardarFicha(usuarioId, { ...datos, ...ubicacion, especialidad: delCatalogo ?? datos.especialidad })) };
}

// FS-HU-12: Administrador verifica un perfil profesional
async function verificarPerfil(id, administradorId) {
  if (!await modelo.existe(id)) throw new ErrorHttp(404, 'No encontramos este profesional');
  const ficha = await modelo.verificarPerfil(id, administradorId);
  return { id: ficha.id, verificado: ficha.verificado };
}

// Revisión del PO del 01-12-2026: el mapa del buscador muestra todos los resultados de la búsqueda con los mismos
// filtros, no solo los de la página que se ve en la lista. Hasta MAPA_MAXIMO, los primeros según el orden elegido.
const MAPA_MAXIMO = 500;
async function mapa(filtros) {
  const { profesionales, total } = await listar({ ...filtros, pagina: 1, limite: MAPA_MAXIMO });
  return { profesionales, total, maximo: MAPA_MAXIMO };
}

module.exports = {
  mapa,
  ahoraEnChile, listar, ficha, filtros, formatearFicha, resumir, resumirResenas, nombrePublico, formatearResena, obtenerMiFicha, guardarMiFicha, verificarPerfil,
};
