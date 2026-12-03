import reglas from '@shared/reglas.json';

// FitSearch funciona en Chile: el mapa no se aleja ni se mueve fuera del Chile continental (con un margen que incluye
// Juan Fernández). [suroeste, noreste] en [longitud, latitud], como usa MapLibre. Una ubicación fuera de este recuadro
// no se dibuja ni se usa para encuadrar: antes, una sola ficha con coordenadas erróneas alejaba el mapa hasta mostrar
// medio continente. Desde la SC-24 el mismo recuadro (shared/reglas.json) valida las coordenadas al guardar la ficha.
const { latMin, latMax, lngMin, lngMax } = reglas.profesionales.ubicacionChile;
export const CHILE = [[lngMin, latMin], [lngMax, latMax]];

export const coordenadas = (p) => (p.modalidad !== 'online' && p.ubicacionLat != null && p.ubicacionLng != null
  && Number.isFinite(Number(p.ubicacionLat)) && Number.isFinite(Number(p.ubicacionLng))
  ? [Number(p.ubicacionLng), Number(p.ubicacionLat)] : null);

export const enChile = ([lng, lat]) => lng >= CHILE[0][0] && lng <= CHILE[1][0] && lat >= CHILE[0][1] && lat <= CHILE[1][1];
const principalEnMapa = (p) => Boolean(coordenadas(p)) && enChile(coordenadas(p));

// SC-49 (feedback de usuaria): todos los lugares donde atiende un profesional que se pueden dibujar: el principal de su
// ficha (lugarId null) y los otros lugares que agregó. Los centros y gimnasios no tienen «lugares»: solo el principal.
export function puntosDe(p) {
  const puntos = principalEnMapa(p) ? [{ lugarId: null, comuna: p.comuna ?? null, direccion: p.direccion ?? null, posicion: coordenadas(p) }] : [];
  if (p.modalidad === 'online') return puntos;
  for (const lugar of p.lugares ?? []) {
    const posicion = [Number(lugar.ubicacionLng), Number(lugar.ubicacionLat)];
    if (posicion.every(Number.isFinite) && enChile(posicion)) puntos.push({ lugarId: lugar.id, nombre: lugar.nombre, comuna: lugar.comuna, direccion: lugar.direccion, posicion });
  }
  return puntos;
}

// Tiene marcador en el mapa: coordenadas válidas dentro de Chile (en alguno de sus lugares). La lista usa lo mismo para
// ofrecer «Ver en el mapa».
export const enMapa = (p) => puntosDe(p).length > 0;
// Tiene coordenadas, pero fuera de Chile: no se dibuja y se avisa bajo el mapa.
export const fueraDeChile = (p) => Boolean(coordenadas(p)) && !enChile(coordenadas(p)) && !puntosDe(p).length;

// Distancia en línea recta, en km, entre dos puntos [longitud, latitud] (fórmula del semiverseno). La usa el mapa para
// saber qué resultado queda más cerca de la persona (03-12-2026).
export function kmEntre([lng1, lat1], [lng2, lat2]) {
  const radianes = (grados) => (grados * Math.PI) / 180;
  const a = Math.sin(radianes(lat2 - lat1) / 2) ** 2
    + Math.cos(radianes(lat1)) * Math.cos(radianes(lat2)) * Math.sin(radianes(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}
