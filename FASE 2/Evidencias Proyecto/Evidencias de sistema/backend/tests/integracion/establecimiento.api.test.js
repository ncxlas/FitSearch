// Directorio de gimnasios (FS-HU-25; solo gimnasios y con ficha completa desde el 30-11-2026, SC-50): listado con
// filtros, ficha, comunas y fotos. El acceso a datos se simula.
jest.mock('../../src/models/establecimiento.model');
jest.mock('../../src/models/resenaGimnasio.model');
jest.mock('../../src/services/fotoGimnasio.service', () => ({
  ...jest.requireActual('../../src/services/fotoGimnasio.service'), leer: jest.fn(),
}));
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const modelo = require('../../src/models/establecimiento.model');
const resenasModelo = require('../../src/models/resenaGimnasio.model');
const fotos = require('../../src/services/fotoGimnasio.service');

const firmar = (rol = 'usuario', sub = '1') => jwt.sign({ rol }, process.env.JWT_SECRET, { subject: sub, expiresIn: '1h' });
const consulta = (ruta, token = firmar()) => request(app).get(ruta).set('Authorization', `Bearer ${token}`);

const HORARIO = {
  lun: { abre: '06:00', cierra: '22:00' }, mar: { abre: '06:00', cierra: '22:00' }, mie: { abre: '06:00', cierra: '22:00' },
  jue: { abre: '06:00', cierra: '22:00' }, vie: { abre: '06:00', cierra: '21:00' }, sab: { abre: '09:00', cierra: '14:00' }, dom: null,
};
const PLANES = [{ nombre: 'Mensual', precio: 25000, detalle: null }];
// Fila tal como la entrega MySQL con una consulta directa: conteos BigInt, coordenadas como texto decimal y las columnas
// JSON como texto.
const fila = {
  id: 3, nombre: 'Gimnasio Pacific', comuna: 'San Antonio', direccion: 'Centenario 396', instagram: 'pacific_sanantonio',
  telefono: '+56912345678', whatsapp: null, horario: JSON.stringify(HORARIO), servicios: '["musculacion", "cardio"]',
  planes: JSON.stringify(PLANES), ubicacionLat: '-33.5770679', ubicacionLng: '-71.6040607', distanciaKm: null,
  totalProfesionales: 2n, portadaId: 41,
  // Datos de Google Maps (revisión del PO del 01-12-2026): la calificación llega como Decimal y la fecha como Date.
  tipo: 'Gimnasio', calificacionGoogle: '4.6', resenasGoogle: 68, googleRevisado: new Date('2026-12-01T00:00:00.000Z'),
};
const esperado = {
  id: 3, nombre: 'Gimnasio Pacific', comuna: 'San Antonio', direccion: 'Centenario 396', instagram: 'pacific_sanantonio',
  telefono: '+56912345678', whatsapp: null, horario: HORARIO, servicios: ['musculacion', 'cardio'], planes: PLANES,
  portadaUrl: '/api/establecimientos/fotos/41', ubicacionLat: -33.5770679, ubicacionLng: -71.6040607, distanciaKm: null, totalProfesionales: 2,
  tipo: 'Gimnasio', calificacionGoogle: 4.6, resenasGoogle: 68, googleRevisado: '2026-12-01',
  // Reseñas de FitSearch (revisión del PO del 01-12-2026): sin reseñas, promedio null.
  calificacion: { promedio: null, total: 0 },
};
const porDefecto = { q: '', calificacionMin: null, comuna: '', region: '', servicio: '', ubicacion: null, distanciaKm: null, orden: 'nombre', pagina: 1, limite: 12 };
const SIN_RESENAS = { promedio: null, total: 0, distribucion: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } };
beforeEach(() => {
  jest.resetAllMocks();
  resenasModelo.distribucion.mockResolvedValue([]);
  resenasModelo.buscarDelUsuario.mockResolvedValue(null);
  resenasModelo.gimnasioActivo.mockResolvedValue({ id: 3 });
});

describe('GET /api/establecimientos', () => {
  test('lista los gimnasios con contacto, horario, servicios, planes y portada', async () => {
    modelo.listar.mockResolvedValue({ filas: [fila], total: 1 });
    const res = await consulta('/api/establecimientos');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ establecimientos: [esperado], pagina: 1, total: 1, totalPaginas: 1, hayMas: false });
    expect(modelo.listar).toHaveBeenCalledWith(porDefecto);
  });

  test('un gimnasio sin datos de la ficha ni fotos llega con listas vacías y sin portada', async () => {
    modelo.listar.mockResolvedValue({
      filas: [{ ...fila, telefono: null, horario: null, servicios: null, planes: null, portadaId: null, instagram: null }], total: 1,
    });
    const { body } = await consulta('/api/establecimientos');
    expect(body.establecimientos[0]).toMatchObject({ telefono: null, horario: null, servicios: [], planes: [], portadaUrl: null, instagram: null });
  });

  test('filtra por comuna, retirando espacios, por servicio y pagina', async () => {
    modelo.listar.mockResolvedValue({ filas: [], total: 13 });
    const res = await consulta('/api/establecimientos').query({ comuna: ' Providencia ', servicio: 'piscina', pagina: '1' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ establecimientos: [], total: 13, totalPaginas: 2, hayMas: true });
    expect(modelo.listar).toHaveBeenCalledWith({ ...porDefecto, comuna: 'Providencia', servicio: 'piscina' });
  });

  test('filtra por distancia con la ubicación redondeada a 3 decimales y ordena por cercanía', async () => {
    modelo.listar.mockResolvedValue({ filas: [{ ...fila, distanciaKm: '1.2649' }], total: 1 });
    const res = await consulta('/api/establecimientos').query({ lat: '-33.456789', lng: '-70.601234', distanciaKm: '5', orden: 'cercania' });
    expect(res.status).toBe(200);
    expect(res.body.establecimientos[0].distanciaKm).toBe(1.3);
    expect(modelo.listar).toHaveBeenCalledWith({
      ...porDefecto, ubicacion: { lat: -33.457, lng: -70.601 }, distanciaKm: 5, orden: 'cercania',
    });
  });

  test.each([
    ['un servicio que no está en la lista', { servicio: 'sauna' }, 'Selecciona un servicio de la lista'],
    ['el servicio repetido', { servicio: ['piscina', 'cardio'] }, 'Indica un solo servicio'],
    ['una distancia fuera de las opciones', { lat: '-33.4', lng: '-70.6', distanciaKm: '7' }, 'La distancia debe ser una de: 2, 5, 10, 25 km'],
    ['la distancia sin ubicación', { distanciaKm: '5' }, 'Para filtrar por distancia se necesita tu ubicación'],
    ['la cercanía sin ubicación', { orden: 'cercania' }, 'Para ordenar por cercanía se necesita tu ubicación'],
    ['la latitud sin longitud', { lat: '-33.4' }, 'Envía la latitud y la longitud juntas'],
    ['un orden que no existe', { orden: 'precio' }, 'Selecciona un orden válido'],
  ])('rechaza %s con un 400 y no consulta la base de datos', async (_caso, parametros, mensaje) => {
    const res = await consulta('/api/establecimientos').query(parametros);
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain(mensaje);
    expect(modelo.listar).not.toHaveBeenCalled();
  });

  test('ordena por los mejor evaluados en Google, con o sin ubicación (revisión del PO del 01-12-2026)', async () => {
    modelo.listar.mockResolvedValue({ filas: [{ ...fila, calificacionGoogle: null, resenasGoogle: 0, tipo: null, googleRevisado: null }], total: 1 });
    const res = await consulta('/api/establecimientos').query({ orden: 'calificacion' });
    expect(res.status).toBe(200);
    expect(modelo.listar).toHaveBeenCalledWith({ ...porDefecto, orden: 'calificacion' });
    // Sin reseñas en Google: calificación null y 0 reseñas.
    expect(res.body.establecimientos[0]).toMatchObject({ calificacionGoogle: null, resenasGoogle: 0, tipo: null, googleRevisado: null });
  });

  // Revisión del PO del 01-12-2026: búsqueda por texto, calificación mínima en Google y el mapa con todos los resultados.
  test('busca por texto y filtra por calificación mínima en Google', async () => {
    modelo.listar.mockResolvedValue({ filas: [], total: 0 });
    const res = await consulta('/api/establecimientos').query({ q: '  boxeo  ', calificacion: '4' });
    expect(res.status).toBe(200);
    expect(modelo.listar).toHaveBeenCalledWith({ ...porDefecto, q: 'boxeo', calificacionMin: 4 });
    expect((await consulta('/api/establecimientos').query({ calificacion: '2' })).status).toBe(400);
    expect((await consulta('/api/establecimientos').query({ q: 'x'.repeat(101) })).status).toBe(400);
  });

  test('/mapa entrega todos los gimnasios de la búsqueda, sin página, con los mismos filtros', async () => {
    modelo.listar.mockResolvedValue({ filas: [fila], total: 1 });
    const res = await consulta('/api/establecimientos/mapa').query({ comuna: 'San Antonio', pagina: '3' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ establecimientos: [esperado], total: 1, maximo: 500 });
    expect(modelo.listar).toHaveBeenCalledWith({ ...porDefecto, comuna: 'San Antonio', pagina: 1, limite: 500 });
  });

  test('ya no recibe categoría: los centros de salud salieron de FitSearch y la lista es de gimnasios', async () => {
    modelo.listar.mockResolvedValue({ filas: [], total: 0 });
    expect((await consulta('/api/establecimientos?categoria=centro_salud')).status).toBe(200);
    expect(modelo.listar).toHaveBeenCalledWith(porDefecto);
  });

  test('es del usuario: pide sesión y no lo abren el profesional ni el administrador', async () => {
    expect((await request(app).get('/api/establecimientos')).status).toBe(401);
    expect((await consulta('/api/establecimientos', firmar('profesional'))).status).toBe(403);
    expect((await consulta('/api/establecimientos', firmar('administrador'))).status).toBe(403);
    expect(modelo.listar).not.toHaveBeenCalled();
  });
});

describe('GET /api/establecimientos/:id', () => {
  test('muestra la ficha completa: contacto, redes, horario, servicios, planes, fotos y profesionales asociados', async () => {
    modelo.buscarPorId.mockResolvedValue({
      id: 3, nombre: 'Gimnasio Pacific', comuna: 'San Antonio', direccion: 'Centenario 396', instagram: 'pacific_sanantonio',
      ubicacionLat: '-33.5770679', ubicacionLng: '-71.6040607', descripcion: 'Sala de máquinas y clases.', telefono: '+56912345678',
      whatsapp: null, sitioWeb: 'https://pacific.cl', facebook: 'pacificgym', tiktok: null, horario: HORARIO, horarioNota: 'Festivos cerrado',
      servicios: ['musculacion', 'cardio'], planes: PLANES, fotos: [{ id: 41 }, { id: 42 }],
      profesionales: [{ id: 8, especialidad: 'Entrenamiento personal', modalidad: 'presencial', verificado: true, usuario: { nombre: 'Ana Demo' } }],
    });
    const res = await consulta('/api/establecimientos/3');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      resumenResenas: SIN_RESENAS, miResena: null, puedeResenar: true,
      establecimiento: {
        ...esperado, totalProfesionales: 1, tipo: null, calificacionGoogle: null, resenasGoogle: null, googleRevisado: null,
        descripcion: 'Sala de máquinas y clases.', sitioWeb: 'https://pacific.cl', facebook: 'pacificgym', tiktok: null, horarioNota: 'Festivos cerrado',
        fotos: [{ id: 41, url: '/api/establecimientos/fotos/41' }, { id: 42, url: '/api/establecimientos/fotos/42' }],
        profesionales: [{ id: 8, nombre: 'Ana Demo', fotoUrl: null, especialidad: 'Entrenamiento personal', modalidad: 'presencial', verificado: true }],
      },
    });
    expect(modelo.buscarPorId).toHaveBeenCalledWith(3);
  });

  test('un gimnasio inexistente o desactivado responde 404', async () => {
    modelo.buscarPorId.mockResolvedValue(null);
    const res = await consulta('/api/establecimientos/99');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('No encontramos ese gimnasio');
  });

  test('un id que no es un número responde 400', async () => {
    expect((await consulta('/api/establecimientos/abc')).status).toBe(400);
    expect(modelo.buscarPorId).not.toHaveBeenCalled();
  });
});

describe('GET /api/establecimientos/fotos/:fotoId', () => {
  test('entrega la foto sin sesión, con su tipo, y deja que el navegador la guarde', async () => {
    fotos.leer.mockResolvedValue({ imagen: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), tipo: 'image/jpeg' });
    const res = await request(app).get('/api/establecimientos/fotos/41');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(Buffer.compare(res.body, Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(0);
    expect(fotos.leer).toHaveBeenCalledWith(41);
  });

  test('una foto que no existe responde 404 y un id inválido 400', async () => {
    const ErrorHttp = require('../../src/utils/ErrorHttp');
    fotos.leer.mockRejectedValue(new ErrorHttp(404, 'No encontramos esa foto'));
    expect((await request(app).get('/api/establecimientos/fotos/999')).status).toBe(404);
    expect((await request(app).get('/api/establecimientos/fotos/abc')).status).toBe(400);
    expect(fotos.leer).toHaveBeenCalledTimes(1);
  });
});

test('filtra por región con cualquiera de sus comunas y rechaza una región que no existe', async () => {
  modelo.listar.mockResolvedValue({ filas: [], total: 0 });
  expect((await consulta('/api/establecimientos?region=Valpara%C3%ADso')).status).toBe(200);
  expect(modelo.listar).toHaveBeenLastCalledWith({ ...porDefecto, region: 'Valparaíso' });
  const mala = await consulta('/api/establecimientos?region=Narnia');
  expect(mala.status).toBe(400);
  expect(mala.body.detalles.region).toBe('Selecciona una región de Chile');
});

test('busca la comuna con los espacios unidos, igual que se guarda (15-11-2026)', async () => {
  modelo.listar.mockResolvedValue({ filas: [], total: 0 });
  expect((await consulta('/api/establecimientos?comuna=San%20%20%20Antonio')).status).toBe(200);
  expect(modelo.listar).toHaveBeenLastCalledWith({ ...porDefecto, comuna: 'San Antonio' });
});

describe('GET /api/establecimientos/filtros', () => {
  test('devuelve todo el catálogo territorial aunque no haya gimnasios', async () => {
    modelo.comunas.mockResolvedValue([]);
    const res = await consulta('/api/establecimientos/filtros');
    expect(res.status).toBe(200);
    expect(res.body.regiones).toHaveLength(16);
    expect(res.body.comunas).toHaveLength(346);
    expect(res.body.regiones[0]).toMatchObject({
      nombre: 'Arica y Parinacota', comunas: expect.arrayContaining(['Arica']),
    });
    expect(res.body.regiones.at(-1)).toMatchObject({
      nombre: 'Magallanes', comunas: expect.arrayContaining(['Antártica']),
    });
  });

  test('conserva en la lista general las comunas guardadas que no están en el catálogo', async () => {
    modelo.comunas.mockResolvedValue(['nunoa', 'Comuna  histórica']);
    const res = await consulta('/api/establecimientos/filtros');
    expect(res.status).toBe(200);
    expect(res.body.comunas).toHaveLength(347);
    expect(res.body.comunas).toEqual(expect.arrayContaining(['Ñuñoa', 'Comuna histórica']));
    expect(res.body.regiones.find(({ nombre }) => nombre === 'Metropolitana').comunas).toHaveLength(52);
  });
});

// Revisión del PO del 01-12-2026: reseñas de gimnasios con las mismas reglas que las de profesionales.
describe('reseñas de gimnasios', () => {
  const fila = (extra = {}) => ({
    id: 9, usuarioId: 1, puntaje: 5, comentario: 'Muy buenas máquinas y buen ambiente.', fechaCreacion: new Date('2026-12-01T12:00:00Z'),
    fechaActualizacion: new Date('2026-12-01T12:00:00Z'), usuario: { nombre: 'Ana Pérez' }, ...extra,
  });
  const enviar = (cuerpo, token = firmar()) => request(app).put('/api/establecimientos/3/resenas').set('Authorization', `Bearer ${token}`).send(cuerpo);

  test('la persona califica un gimnasio: se guarda una por persona y vuelve el resumen actualizado', async () => {
    resenasModelo.guardar.mockResolvedValue({ fila: fila(), creada: true });
    resenasModelo.distribucion.mockResolvedValue([{ puntaje: 5, cantidad: 1 }]);
    const res = await enviar({ puntaje: 5, comentario: 'Muy buenas máquinas y buen ambiente.' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      resena: { id: 9, autor: 'Ana P.', puntaje: 5, comentario: 'Muy buenas máquinas y buen ambiente.', verificada: false, fecha: '2026-12-01T12:00:00.000Z', propia: true },
      resumenResenas: { promedio: 5, total: 1, distribucion: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 } },
    });
    expect(resenasModelo.guardar).toHaveBeenCalledWith(1, 3, { puntaje: 5, comentario: 'Muy buenas máquinas y buen ambiente.' });
    // Editarla responde 200.
    resenasModelo.guardar.mockResolvedValue({ fila: fila({ puntaje: 4 }), creada: false });
    expect((await enviar({ puntaje: 4 })).status).toBe(200);
  });

  test('valida el puntaje y el comentario, y no califica un gimnasio inexistente', async () => {
    expect((await enviar({ puntaje: 6 })).status).toBe(400);
    expect((await enviar({ puntaje: 4, comentario: 'corto' })).status).toBe(400);
    resenasModelo.gimnasioActivo.mockResolvedValue(null);
    expect((await enviar({ puntaje: 4 })).status).toBe(404);
    expect(resenasModelo.guardar).not.toHaveBeenCalled();
  });

  test('lista las reseñas con su filtro y la ficha trae el resumen, la propia y si puede calificar', async () => {
    resenasModelo.listar.mockResolvedValue({ filas: [fila({ usuarioId: 2 })], total: 1 });
    const res = await consulta('/api/establecimientos/3/resenas?tipo=positivas');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ resenas: [{ autor: 'Ana P.', propia: false }], total: 1, totalPaginas: 1 });
    expect(resenasModelo.listar).toHaveBeenCalledWith(3, { pagina: 1, limite: 5, tipo: 'positivas' });
    modelo.buscarPorId.mockResolvedValue({ id: 3, nombre: 'Gimnasio Demo', ubicacionLat: '-33.5', ubicacionLng: '-71.6', profesionales: [], fotos: [] });
    resenasModelo.buscarDelUsuario.mockResolvedValue(fila());
    resenasModelo.distribucion.mockResolvedValue([{ puntaje: 5, cantidad: 1 }]);
    const { body } = await consulta('/api/establecimientos/3');
    expect(body).toMatchObject({ miResena: { id: 9, propia: true }, puedeResenar: true, establecimiento: { calificacion: { promedio: 5, total: 1 } } });
  });

  test('borrar la propia reseña; sin reseña responde 404; es solo del usuario', async () => {
    resenasModelo.eliminar.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const borrar = () => request(app).delete('/api/establecimientos/3/resenas').set('Authorization', `Bearer ${firmar()}`);
    expect((await borrar()).status).toBe(200);
    expect((await borrar()).status).toBe(404);
    expect((await enviar({ puntaje: 5 }, firmar('profesional'))).status).toBe(403);
  });
});
