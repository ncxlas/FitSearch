// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026): la ruta desde la ubicación de la persona hasta un
// gimnasio o un profesional, en auto, a pie o en bicicleta, dibujada en el mapa de la aplicación. La calcula OSRM con los
// datos de OpenStreetMap (los mismos del mapa, D31) en los servidores públicos de FOSSGIS (routing.openstreetmap.de):
// gratuitos, sin clave ni cuenta. Como con Nominatim (D36), la consulta pasa por el backend: el servicio ve al servidor
// de FitSearch y no a la persona, la ubicación de origen se redondea y no se guarda ni se registra, y las rutas se
// recuerdan una hora para no repetir consultas.
const ErrorHttp = require('../utils/ErrorHttp');

const URL_BASE = (process.env.RUTAS_URL_BASE || 'https://routing.openstreetmap.de').replace(/\/$/, '');
const AGENTE = 'FitSearch/1.0 (+https://github.com/rodriacr/FitSearch)';
const PERFILES = { auto: 'routed-car', pie: 'routed-foot', bicicleta: 'routed-bike' };
const MODOS = Object.keys(PERFILES);
const TIEMPO_ESPERA_MS = 10000;
const DURACION_CACHE_MS = 60 * 60 * 1000;
const MAXIMO_EN_CACHE = 300;
const cache = new Map();

// Unos 11 m: basta para trazar la ruta y no identifica la casa exacta de la persona.
const redondear = (valor, decimales = 4) => Math.round(Number(valor) * 10 ** decimales) / 10 ** decimales;

// Indicaciones en español a partir de cada maniobra de OSRM (tipo, hacia dónde y el nombre de la calle).
const GIRO = {
  uturn: 'Da la vuelta', 'sharp right': 'Gira bruscamente a la derecha', right: 'Gira a la derecha', 'slight right': 'Gira levemente a la derecha',
  straight: 'Sigue derecho', 'slight left': 'Gira levemente a la izquierda', left: 'Gira a la izquierda', 'sharp left': 'Gira bruscamente a la izquierda',
};
const ORDINALES = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'];
const enMinuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);

function instruccion({ maneuver: { type, modifier, exit } = {}, name }) {
  const por = name ? ` por ${name}` : '';
  const hacia = name ? ` hacia ${name}` : '';
  const giro = GIRO[modifier];
  switch (type) {
    case 'depart': return name ? `Avanza por ${name}` : 'Comienza el recorrido';
    case 'arrive': return 'Llegas a tu destino';
    case 'roundabout':
    case 'rotary': return `En la rotonda, toma la ${exit ? `${ORDINALES[exit - 1] ?? `${exit}.ª`} salida` : 'salida'}${hacia}`;
    case 'exit roundabout':
    case 'exit rotary': return `Sal de la rotonda${hacia}`;
    case 'new name':
    case 'continue': return giro && modifier !== 'straight' ? `${giro}${hacia}` : `Continúa${por || ' derecho'}`;
    case 'merge': return `Incorpórate${hacia}`;
    case 'on ramp': return `Toma la entrada${hacia}`;
    case 'off ramp': return `Toma la salida${hacia}`;
    case 'fork': return `En la bifurcación, ${giro ? enMinuscula(giro) : 'sigue'}${hacia}`;
    case 'end of road': return `Al final de la calle, ${giro ? enMinuscula(giro) : 'gira'}${hacia}`;
    default: return giro ? `${giro}${hacia}` : `Continúa${por}`;
  }
}

function guardarEnCache(clave, valor) {
  if (cache.size >= MAXIMO_EN_CACHE) cache.delete(cache.keys().next().value);
  cache.set(clave, { valor, vence: Date.now() + DURACION_CACHE_MS });
}

// origen y destino: { lat, lng }; modo: auto, pie o bicicleta. Devuelve la distancia (m), la duración (s), la línea de
// la ruta ([lng, lat], como la usa MapLibre) y las indicaciones paso a paso.
async function calcular({ origen, destino, modo = 'auto' }) {
  if (!PERFILES[modo]) throw new ErrorHttp(400, 'Elige cómo quieres ir: en auto, a pie o en bicicleta');
  const desde = { lat: redondear(origen.lat), lng: redondear(origen.lng) };
  const hasta = { lat: redondear(destino.lat, 6), lng: redondear(destino.lng, 6) };
  const clave = `${modo}:${desde.lat},${desde.lng};${hasta.lat},${hasta.lng}`;
  const guardada = cache.get(clave);
  if (guardada && guardada.vence > Date.now()) return guardada.valor;

  const url = `${URL_BASE}/${PERFILES[modo]}/route/v1/driving/${desde.lng},${desde.lat};${hasta.lng},${hasta.lat}?overview=full&geometries=geojson&steps=true`;
  let respuesta;
  try {
    respuesta = await fetch(url, { headers: { 'User-Agent': AGENTE, Accept: 'application/json' }, signal: AbortSignal.timeout(TIEMPO_ESPERA_MS) });
  } catch {
    throw new ErrorHttp(503, 'No pudimos calcular la ruta en este momento. Intenta nuevamente en unos minutos.');
  }
  const datos = await respuesta.json().catch(() => null);
  if (datos?.code === 'NoRoute' || datos?.code === 'NoSegment') {
    throw new ErrorHttp(404, 'No encontramos un camino entre tu ubicación y este lugar. Prueba con otro medio de transporte.');
  }
  const ruta = datos?.routes?.[0];
  if (!respuesta.ok || datos?.code !== 'Ok' || !ruta?.geometry?.coordinates?.length) {
    // Solo se registra el código: la ubicación de la persona nunca va a los registros del servidor.
    console.error(`El servicio de rutas respondió ${respuesta.status}`);
    throw new ErrorHttp(503, 'No pudimos calcular la ruta en este momento. Intenta nuevamente en unos minutos.');
  }
  const pasos = (ruta.legs ?? []).flatMap((tramo) => tramo.steps ?? [])
    .filter((paso) => paso.maneuver?.type === 'arrive' || paso.distance > 0)
    .map((paso) => ({ instruccion: instruccion(paso), distanciaM: Math.round(paso.distance ?? 0) }));
  const valor = {
    modo,
    distanciaM: Math.round(ruta.distance),
    duracionS: Math.round(ruta.duration),
    coordenadas: ruta.geometry.coordinates.map(([lng, lat]) => [redondear(lng, 5), redondear(lat, 5)]),
    pasos,
  };
  guardarEnCache(clave, valor);
  return valor;
}

const vaciarCache = () => cache.clear();

module.exports = { calcular, instruccion, MODOS, vaciarCache };
