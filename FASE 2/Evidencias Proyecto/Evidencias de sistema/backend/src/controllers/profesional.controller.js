const servicio = require('../services/profesional.service');
const geocodificacion = require('../services/geocodificacion.service');
const { profesionales: reglas } = require('../../../shared/reglas.json');
const { unirEspacios } = require('../utils/regiones');

// Express 5 entrega req.query de solo lectura: los valores ya validados se normalizan aquí.
const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');
const entero = (valor, porDefecto) => (valor === undefined ? porDefecto : Number(valor));
// La ubicación se redondea a 3 decimales (unos 100 m): basta para la distancia y no se guarda en ninguna parte.
const coordenada = (valor) => Math.round(Number(valor) * 1000) / 1000;

function filtrosDesdeConsulta(query) {
  return {
    q: texto(query.q),
    especialidad: texto(query.especialidad),
    comuna: unirEspacios(query.comuna),
    region: texto(query.region),
    modalidad: query.modalidad || '',
    calificacionMin: entero(query.calificacionMin, null),
    soloVerificados: query.verificado === 'true',
    ubicacion: query.lat === undefined ? null : { lat: coordenada(query.lat), lng: coordenada(query.lng) },
    distanciaKm: entero(query.distanciaKm, null),
    orden: query.orden || 'nombre',
    pagina: entero(query.pagina, 1),
    limite: entero(query.limite, reglas.porPagina),
    // Con horas libres hoy, en 3 días o en la semana (09-11-2026); solo si se pidió.
    ...(query.disponible && { disponible: query.disponible }),
  };
}

async function listar(req, res) {
  res.json(await servicio.listar({ ...filtrosDesdeConsulta(req.query), usuarioId: req.usuario.id }));
}
async function mapa(req, res) {
  res.json(await servicio.mapa({ ...filtrosDesdeConsulta(req.query), usuarioId: req.usuario.id }));
}
async function ficha(req, res) { res.json(await servicio.ficha(Number(req.params.id), req.usuario)); }
async function filtros(req, res) { res.json(await servicio.filtros()); }

// Ficha propia del profesional (FS-HU-04): solo se toman los campos permitidos del cuerpo ya validado.
async function obtenerMiFicha(req, res) { res.json(await servicio.obtenerMiFicha(req.usuario.id)); }
async function guardarMiFicha(req, res) {
  const { especialidad, descripcion, comuna, direccion, modalidad, ubicacionLat, ubicacionLng } = req.body;
  res.json(await servicio.guardarMiFicha(req.usuario.id, {
    especialidad, descripcion: descripcion || null, comuna, direccion: direccion?.trim() || null, modalidad, ubicacionLat, ubicacionLng,
  }));
}

// SC-28: la comuna y la dirección se convierten en coordenadas en el backend (DAS, D36).
// Comuna, región y dirección del punto donde el profesional dejó el marcador (15-11-2026).
async function direccionDelPunto(req, res) {
  res.json(await geocodificacion.direccionDelPunto({ lat: Number(req.query.lat), lng: Number(req.query.lng) }));
}

async function ubicarDireccion(req, res) {
  res.json(await geocodificacion.ubicar({ comuna: texto(req.query.comuna), direccion: texto(req.query.direccion) }));
}

// FS-HU-12: Administrador verifica un perfil profesional
async function verificarPerfil(req, res) {
  res.json(await servicio.verificarPerfil(Number(req.params.id), req.usuario.id));
}

module.exports = {
  listar, mapa, ficha, filtros, filtrosDesdeConsulta, obtenerMiFicha, guardarMiFicha, ubicarDireccion, direccionDelPunto, verificarPerfil,
};
