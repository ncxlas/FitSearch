import { solicitar } from './api.js';

// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026): la ruta la calcula el backend (GET /api/rutas) con
// OpenStreetMap. La ubicación de la persona solo viaja para esta consulta y no se guarda.
export function calcularRuta(origen, destino, modo = 'auto') {
  const parametros = new URLSearchParams({
    origenLat: origen.lat, origenLng: origen.lng, destinoLat: destino.lat, destinoLng: destino.lng, modo,
  });
  return solicitar(`/rutas?${parametros}`);
}

const numero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });
// «850 m» o «4,3 km».
export const textoDistancia = (metros) => (metros < 1000 ? `${Math.round(metros / 10) * 10 || metros} m` : `${numero.format(metros / 1000)} km`);
// «12 min» o «1 h 5 min».
export function textoDuracion(segundos) {
  const minutos = Math.max(1, Math.round(segundos / 60));
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}
