// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026): GET /api/rutas calcula la ruta con OSRM
// (routing.openstreetmap.de) desde el backend. El servicio externo se simula con fetch.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const rutas = require('../../src/services/ruta.service');

const firmar = (rol = 'usuario', sub = '1') => jwt.sign({ rol }, process.env.JWT_SECRET, { subject: sub, expiresIn: '1h' });
const consulta = (parametros, token = firmar()) => request(app).get('/api/rutas').query(parametros).set('Authorization', `Bearer ${token}`);
const PUNTOS = { origenLat: '-33.598812', origenLng: '-71.614233', destinoLat: '-33.5925064', destinoLng: '-71.6089172' };
const respuestaOsrm = (cuerpo, estado = 200) => ({ ok: estado < 400, status: estado, json: async () => cuerpo });
const OSRM = {
  code: 'Ok',
  routes: [{
    distance: 1114.6,
    duration: 891.7,
    geometry: { coordinates: [[-71.614233, -33.598812], [-71.6125, -33.5961], [-71.6089172, -33.5925064]] },
    legs: [{
      steps: [
        { distance: 66, name: '3 Sur', maneuver: { type: 'depart', modifier: 'left' } },
        { distance: 232, name: '', maneuver: { type: 'turn', modifier: 'left' } },
        { distance: 204, name: 'José Freire Medina', maneuver: { type: 'turn', modifier: 'right' } },
        { distance: 119, name: 'Patria', maneuver: { type: 'end of road', modifier: 'left' } },
        { distance: 50, name: 'Avenida Barros Luco', maneuver: { type: 'roundabout', exit: 2 } },
        { distance: 0, name: '', maneuver: { type: 'arrive' } },
      ],
    }],
  }],
};

beforeEach(() => rutas.vaciarCache());
afterEach(() => jest.restoreAllMocks());

test('calcula la ruta en el modo elegido, con indicaciones en español y el origen redondeado', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(respuestaOsrm(OSRM));
  const res = await consulta({ ...PUNTOS, modo: 'pie' });
  expect(res.status).toBe(200);
  expect(res.body.ruta).toEqual({
    modo: 'pie',
    distanciaM: 1115,
    duracionS: 892,
    coordenadas: [[-71.61423, -33.59881], [-71.6125, -33.5961], [-71.60892, -33.59251]],
    pasos: [
      { instruccion: 'Avanza por 3 Sur', distanciaM: 66 },
      { instruccion: 'Gira a la izquierda', distanciaM: 232 },
      { instruccion: 'Gira a la derecha hacia José Freire Medina', distanciaM: 204 },
      { instruccion: 'Al final de la calle, gira a la izquierda hacia Patria', distanciaM: 119 },
      { instruccion: 'En la rotonda, toma la segunda salida hacia Avenida Barros Luco', distanciaM: 50 },
      { instruccion: 'Llegas a tu destino', distanciaM: 0 },
    ],
  });
  // El servicio externo recibe la ubicación de origen redondeada a 4 decimales (unos 11 m) y el perfil a pie.
  const [url, opciones] = fetch.mock.calls[0];
  expect(url).toBe('https://routing.openstreetmap.de/routed-foot/route/v1/driving/-71.6142,-33.5988;-71.608917,-33.592506?overview=full&geometries=geojson&steps=true');
  expect(opciones.headers['User-Agent']).toMatch(/^FitSearch/);
});

test('sin modo usa el auto, y la misma ruta se recuerda sin volver a consultar', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(respuestaOsrm(OSRM));
  expect((await consulta(PUNTOS)).body.ruta.modo).toBe('auto');
  expect((await consulta(PUNTOS)).status).toBe(200);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toContain('/routed-car/');
});

test('sin camino posible responde 404, y si el servicio falla, 503 con un mensaje para reintentar', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(respuestaOsrm({ code: 'NoRoute' }, 400));
  const sinCamino = await consulta({ ...PUNTOS, modo: 'bicicleta' });
  expect(sinCamino.status).toBe(404);
  expect(sinCamino.body.error).toMatch(/No encontramos un camino/);
  globalThis.fetch.mockRejectedValueOnce(new Error('sin red'));
  const caido = await consulta({ ...PUNTOS, modo: 'auto' });
  expect(caido.status).toBe(503);
  expect(caido.body.error).toMatch(/Intenta nuevamente/);
});

test('pide sesión, puntos en Chile y un modo conocido; no consulta el servicio si algo falta', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  expect((await request(app).get('/api/rutas').query(PUNTOS)).status).toBe(401);
  expect((await consulta({ ...PUNTOS, origenLat: '40.4' })).status).toBe(400);
  const { destinoLng, ...sinDestino } = PUNTOS;
  expect(destinoLng).toBeDefined();
  expect((await consulta(sinDestino)).status).toBe(400);
  expect((await consulta({ ...PUNTOS, modo: 'avion' })).status).toBe(400);
  // El profesional también puede trazar rutas (vista previa de su ficha).
  fetch.mockResolvedValue(respuestaOsrm(OSRM));
  expect((await consulta(PUNTOS, firmar('profesional'))).status).toBe(200);
  expect(fetch).toHaveBeenCalledTimes(1);
});
