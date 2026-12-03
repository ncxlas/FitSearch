import { solicitar } from './api.js';
import { ubicarParaClima } from './ubicacionClima.js';

// La ubicación aproximada viaja al backend en el cuerpo; no se guarda en el perfil ni en la URL.
export async function obtenerClima() {
  const punto = await ubicarParaClima();
  return solicitar('/clima', { metodo: 'POST', cuerpo: punto });
}

// SC-49 (revisión del 28-11-2026, D57): el clima de uno de los lugares de atención del profesional. Viajan sus
// coordenadas redondeadas a 2 decimales, igual que la ubicación del navegador.
const redondear = (valor) => Math.round(Number(valor) * 100) / 100;
export const obtenerClimaDe = (lugar) => solicitar('/clima', { metodo: 'POST', cuerpo: { lat: redondear(lugar.lat), lng: redondear(lugar.lng) } });

// Lugares para el clima a partir de la ficha propia y de sus otros lugares de atención: solo los que tienen coordenadas,
// con el principal primero.
export function lugaresParaClima(ficha, otros = []) {
  if (!ficha) return [];
  const principal = ficha.ubicacionLat != null && ficha.ubicacionLng != null && ficha.comuna
    ? [{ clave: 'principal', nombre: `${ficha.comuna} (lugar principal)`, comuna: ficha.comuna, lat: ficha.ubicacionLat, lng: ficha.ubicacionLng }] : [];
  const demas = (otros ?? []).filter((l) => Number.isFinite(l.ubicacionLat) && Number.isFinite(l.ubicacionLng))
    .map((l) => ({ clave: `lugar-${l.id}`, nombre: `${l.nombre} · ${l.comuna}`, comuna: l.comuna, lat: l.ubicacionLat, lng: l.ubicacionLng }));
  return [...principal, ...demas];
}
