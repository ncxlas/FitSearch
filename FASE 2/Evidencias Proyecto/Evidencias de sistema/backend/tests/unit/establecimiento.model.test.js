// Directorio de gimnasios (FS-HU-25; solo gimnasios desde el 30-11-2026, SC-50) en el modelo, con Prisma simulado.
jest.mock('../../src/models/prisma', () => ({ $queryRaw: jest.fn(), establecimiento: { findFirst: jest.fn(), findMany: jest.fn() } }));
const { Prisma } = require('@prisma/client');
const prisma = require('../../src/models/prisma');
const modelo = require('../../src/models/establecimiento.model');
const { comunasDeRegion } = require('../../src/utils/regiones');

// $queryRaw se llama como plantilla: se rearma la consulta para revisar el SQL y sus valores.
const consulta = (llamada) => Prisma.sql(...llamada);
beforeEach(() => {
  jest.clearAllMocks();
  prisma.$queryRaw.mockImplementation((partes) => Promise.resolve(partes.join('').includes('COUNT(*) AS total') ? [{ total: 4n }] : []));
});

test('solo lista gimnasios activos, ordenados por nombre, con su portada y los datos de la tarjeta', async () => {
  const resultado = await modelo.listar({ pagina: 2, limite: 12 });
  expect(resultado).toEqual({ filas: [], total: 4 });
  const { sql, values } = consulta(prisma.$queryRaw.mock.calls[0]);
  expect(sql).toMatch(/FROM establecimientos e WHERE e\.activo = true\s+ORDER BY/);
  expect(sql).not.toMatch(/categoria/);
  expect(sql).toMatch(/e\.telefono, e\.whatsapp, e\.horario, e\.servicios, e\.planes/);
  // La portada es la primera foto por orden (SC-50).
  expect(sql).toMatch(/SELECT f\.id FROM establecimiento_fotos f WHERE f\.establecimiento_id = e\.id ORDER BY f\.orden, f\.id LIMIT 1\) AS portadaId/);
  expect(sql).toMatch(/ORDER BY e\.nombre ASC, e\.id ASC/);
  expect(sql).not.toMatch(/ST_Distance_Sphere/);
  // Cuenta solo profesionales de cuentas activas con rol profesional.
  expect(sql).toMatch(/r\.nombre = 'profesional' AND u\.activo = true AND p\.establecimiento_id = e\.id/);
  expect(values).toEqual([12, 12]);
  // El total usa los mismos filtros.
  expect(consulta(prisma.$queryRaw.mock.calls[1]).sql).toMatch(/COUNT\(\*\) AS total FROM establecimientos e WHERE e\.activo = true$/);
});

test('filtra por un servicio de la ficha con JSON_CONTAINS', async () => {
  await modelo.listar({ servicio: 'piscina', pagina: 1, limite: 12 });
  const { sql, values } = consulta(prisma.$queryRaw.mock.calls[0]);
  expect(sql).toMatch(/e\.activo = true AND JSON_CONTAINS\(e\.servicios, JSON_QUOTE\(\?\)\)/);
  expect(values).toEqual(['piscina', 12, 0]);
});

test('con ubicación calcula la distancia en MySQL, filtra por comuna y radio y ordena por cercanía', async () => {
  await modelo.listar({
    comuna: 'Ñuñoa', ubicacion: { lat: -33.45, lng: -70.6 }, distanciaKm: 5, orden: 'cercania', pagina: 1, limite: 12,
  });
  const { sql, values } = consulta(prisma.$queryRaw.mock.calls[0]);
  expect(sql).toMatch(/ST_Distance_Sphere\(POINT\(e\.ubicacion_lng, e\.ubicacion_lat\), POINT\(\?, \?\)\) \/ 1000 AS distanciaKm/);
  // La comuna guardada se compara con sus espacios unidos (15-11-2026).
  expect(sql).toMatch(/AND TRIM\(REGEXP_REPLACE\(e\.comuna, '\[\[:space:\]\]\+', ' '\)\) IN \(\?\) AND ST_Distance_Sphere\(.*\) \/ 1000 <= \?/);
  expect(sql).toMatch(/ORDER BY distanciaKm ASC, e\.id ASC/);
  expect(values).toEqual([-70.6, -33.45, 'Ñuñoa', -70.6, -33.45, 5, 12, 0]);
});

test('con solo la región filtra por cualquiera de sus comunas, comparando la comuna guardada con sus espacios unidos', async () => {
  await modelo.listar({ region: 'Valparaíso', pagina: 1, limite: 12 });
  const { sql, values } = consulta(prisma.$queryRaw.mock.calls[0]);
  expect(sql).toMatch(/AND TRIM\(REGEXP_REPLACE\(e\.comuna, '\[\[:space:\]\]\+', ' '\)\) IN \(\?(, ?\?)+\)/);
  // Al final, la forma anterior de Llaillay («Llay-Llay»), por si una ficha quedó guardada así (15-11-2026).
  expect(values).toEqual([...comunasDeRegion('Valparaíso'), 'Llay-Llay', 12, 0]);
});

test('la ficha solo existe si el gimnasio está activo y trae sus datos, sus fotos y sus profesionales visibles', async () => {
  await modelo.buscarPorId(3);
  const [{ where, select }] = prisma.establecimiento.findFirst.mock.calls[0];
  expect(where).toEqual({ id: 3, activo: true });
  expect(select).toMatchObject({ descripcion: true, telefono: true, whatsapp: true, sitioWeb: true, facebook: true, tiktok: true, horario: true, horarioNota: true, servicios: true, planes: true });
  expect(select).not.toHaveProperty('categoria');
  // Solo el id de cada foto, la portada primero: la imagen se pide aparte.
  expect(select.fotos).toEqual({ select: { id: true }, orderBy: [{ orden: 'asc' }, { id: 'asc' }] });
  expect(select.profesionales.where).toEqual({ usuario: { activo: true, rol: { nombre: 'profesional' } } });
  // Nunca el correo ni otros datos de la cuenta: solo el nombre y la foto (15-11-2026), con su id para armar la dirección.
  expect(select.profesionales.select.usuario).toEqual({ select: { id: true, nombre: true, datosCuenta: { select: { foto: true } } } });
});

test('las comunas del filtro son las de gimnasios activos, sin repetir', async () => {
  prisma.establecimiento.findMany.mockResolvedValue([{ comuna: 'Ñuñoa' }, { comuna: 'Providencia' }]);
  expect(await modelo.comunas()).toEqual(['Ñuñoa', 'Providencia']);
  expect(prisma.establecimiento.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { activo: true, comuna: { not: null } }, distinct: ['comuna'],
  }));
});
