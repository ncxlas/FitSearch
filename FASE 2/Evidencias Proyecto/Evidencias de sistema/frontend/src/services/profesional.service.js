import { solicitar } from './api.js';

// Filtros de la URL de /profesionales y el nombre del parámetro que espera la API.
const PARAMETROS_API = {
  q: 'q', especialidad: 'especialidad', comuna: 'comuna', region: 'region', modalidad: 'modalidad', calificacion: 'calificacionMin',
  distancia: 'distanciaKm', orden: 'orden', pagina: 'pagina', limite: 'limite',
  // Con horas libres hoy, en 3 días o en la semana (09-11-2026).
  disponible: 'disponible',
};

// La ubicación (si la hay) solo viaja a la API para calcular distancias; no se agrega a la URL de la página.
export function buscarProfesionales(filtros = {}, ubicacion = null) {
  const parametros = new URLSearchParams();
  for (const [clave, nombreApi] of Object.entries(PARAMETROS_API)) {
    if (filtros[clave]) parametros.set(nombreApi, filtros[clave]);
  }
  if (ubicacion) {
    parametros.set('lat', ubicacion.lat);
    parametros.set('lng', ubicacion.lng);
  }
  const consulta = parametros.toString();
  return solicitar(`/profesionales${consulta ? `?${consulta}` : ''}`);
}

// Revisión del PO del 01-12-2026: todos los resultados de la búsqueda (sin página) para el mapa del buscador.
export function buscarProfesionalesMapa(filtros = {}, ubicacion = null) {
  const parametros = new URLSearchParams();
  for (const [clave, nombreApi] of Object.entries(PARAMETROS_API)) {
    if (filtros[clave] && !['pagina', 'limite'].includes(clave)) parametros.set(nombreApi, filtros[clave]);
  }
  if (ubicacion) {
    parametros.set('lat', ubicacion.lat);
    parametros.set('lng', ubicacion.lng);
  }
  const consulta = parametros.toString();
  return solicitar(`/profesionales/mapa${consulta ? `?${consulta}` : ''}`);
}

export const obtenerFiltros = () => solicitar('/profesionales/filtros');
export const obtenerProfesional = (id) => solicitar(`/profesionales/${id}`);
// tipo: positivas o negativas (09-11-2026); sin tipo, todas.
export const listarResenas = (id, pagina = 1, tipo = '') => solicitar(`/profesionales/${id}/resenas?pagina=${pagina}${tipo ? `&tipo=${tipo}` : ''}`);
export const guardarResena = (id, datos) => solicitar(`/profesionales/${id}/resenas`, { metodo: 'PUT', cuerpo: datos });
export const eliminarResena = (id) => solicitar(`/profesionales/${id}/resenas`, { metodo: 'DELETE' });
// Ficha propia del profesional (FS-HU-04).
export const obtenerMiFicha = () => solicitar('/profesionales/mi-ficha');
export const guardarMiFicha = (ficha) => solicitar('/profesionales/mi-ficha', { metodo: 'PUT', cuerpo: ficha });
// SC-28: coordenadas de la comuna y la dirección de atención; las busca el backend (DAS, D36).
// Comuna, región y dirección del punto donde el profesional dejó el marcador de su ficha (15-11-2026).
export function direccionDelPunto({ lat, lng }) {
  return solicitar(`/profesionales/mi-ficha/ubicacion/punto?${new URLSearchParams({ lat, lng })}`);
}

export function ubicarDireccion({ comuna, direccion }) {
  const parametros = new URLSearchParams({ comuna });
  if (direccion) parametros.set('direccion', direccion);
  return solicitar(`/profesionales/mi-ficha/ubicacion?${parametros}`);
}
