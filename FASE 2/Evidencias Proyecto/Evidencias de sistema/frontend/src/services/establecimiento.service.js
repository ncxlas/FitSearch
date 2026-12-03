import { solicitar } from './api.js';

// Directorio de gimnasios (FS-HU-25; solo gimnasios desde el 30-11-2026, SC-50). La ubicación (si la hay) solo viaja a
// la API para calcular distancias y ordenar por cercanía; no se agrega a la URL de la página.
// Revisión del PO del 01-12-2026: también la búsqueda por texto (q), la calificación mínima en Google y el orden elegido.
function parametrosDe(filtros, ubicacion) {
  const parametros = new URLSearchParams();
  if (filtros.q) parametros.set('q', filtros.q);
  if (filtros.calificacion) parametros.set('calificacion', filtros.calificacion);
  if (filtros.region) parametros.set('region', filtros.region);
  if (filtros.comuna) parametros.set('comuna', filtros.comuna);
  if (filtros.servicio) parametros.set('servicio', filtros.servicio);
  if (filtros.pagina) parametros.set('pagina', filtros.pagina);
  if (filtros.limite) parametros.set('limite', filtros.limite);
  if (ubicacion) {
    parametros.set('lat', ubicacion.lat);
    parametros.set('lng', ubicacion.lng);
    parametros.set('orden', 'cercania');
    if (filtros.distancia) parametros.set('distanciaKm', filtros.distancia);
  }
  // El orden elegido: nombre o mejor calificados en Google (con o sin ubicación). Sin elegir, con ubicación van los más
  // cercanos (lo pone arriba).
  if (filtros.orden === 'calificacion' || filtros.orden === 'nombre') parametros.set('orden', filtros.orden);
  return parametros.toString();
}

export function buscarEstablecimientos(filtros = {}, ubicacion = null) {
  const texto = parametrosDe(filtros, ubicacion);
  return solicitar(`/establecimientos${texto ? `?${texto}` : ''}`);
}

// Todos los gimnasios de la búsqueda (sin página) para el mapa.
export function buscarEstablecimientosMapa(filtros = {}, ubicacion = null) {
  const texto = parametrosDe({ ...filtros, pagina: '', limite: '', orden: '' }, ubicacion);
  return solicitar(`/establecimientos/mapa${texto ? `?${texto}` : ''}`);
}

export const obtenerComunasEstablecimientos = () => solicitar('/establecimientos/filtros');
export const obtenerEstablecimiento = (id) => solicitar(`/establecimientos/${id}`);

// Reseñas de gimnasios (revisión del PO del 01-12-2026): las mismas funciones que las de profesionales.
export const listarResenasGimnasio = (id, pagina = 1, tipo = '') => solicitar(`/establecimientos/${id}/resenas?pagina=${pagina}${tipo ? `&tipo=${tipo}` : ''}`);
export const guardarResenaGimnasio = (id, datos) => solicitar(`/establecimientos/${id}/resenas`, { metodo: 'PUT', cuerpo: datos });
export const eliminarResenaGimnasio = (id) => solicitar(`/establecimientos/${id}/resenas`, { metodo: 'DELETE' });
