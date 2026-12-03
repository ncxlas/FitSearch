// Lugares de atención de un profesional (SC-49, feedback de usuaria del 27-11-2026). Prisma y la geocodificación se
// simulan; el servicio es el real (tests/setup.js solo simula lugaresDe para el buscador).
jest.unmock('../../src/services/lugarAtencion.service');
jest.mock('../../src/models/prisma', () => ({
  profesional: { findUnique: jest.fn() },
  ubicacionProfesional: { findMany: jest.fn(), count: jest.fn(), create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), delete: jest.fn() },
  disponibilidad: { count: jest.fn() },
}));
jest.mock('../../src/services/geocodificacion.service');
const prisma = require('../../src/models/prisma');
const geocodificacion = require('../../src/services/geocodificacion.service');
const servicio = require('../../src/services/lugarAtencion.service');

const FICHA = { id: 3, modalidad: 'ambas', comuna: 'Melipilla', direccion: 'Av. Vicuña Mackenna 1100' };
const LUGAR = { id: 8, profesionalId: 3, nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500', ubicacionLat: '-33.5927', ubicacionLng: '-71.6127', activa: true };
beforeEach(() => {
  jest.resetAllMocks();
  prisma.profesional.findUnique.mockResolvedValue(FICHA);
  prisma.ubicacionProfesional.count.mockResolvedValue(0);
  geocodificacion.ubicar.mockResolvedValue({ lat: -33.5927, lng: -71.6127, precision: 'exacta' });
  prisma.ubicacionProfesional.create.mockImplementation(async ({ data }) => ({ id: 8, ...data }));
});

test('agrega un lugar ubicando su dirección en el mapa y con el nombre oficial de la comuna', async () => {
  const { lugar } = await servicio.crear(20, { nombre: ' Consulta  San Antonio ', comuna: 'san antonio', direccion: 'Av. Barros Luco 1500' });
  expect(geocodificacion.ubicar).toHaveBeenCalledWith({ comuna: 'san antonio', direccion: 'Av. Barros Luco 1500' });
  expect(prisma.ubicacionProfesional.create.mock.calls[0][0].data).toEqual({
    profesionalId: 3, nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500', ubicacionLat: -33.5927, ubicacionLng: -71.6127,
  });
  expect(lugar).toMatchObject({ id: 8, nombre: 'Consulta San Antonio', comuna: 'San Antonio', ubicacionLat: -33.5927, precision: 'exacta' });
});

// Revisión del 28-11-2026: el lugar también se puede marcar en el mapa; entonces se usan esas coordenadas.
test('con el punto marcado en el mapa no busca la dirección y guarda esas coordenadas', async () => {
  const { lugar } = await servicio.crear(20, { nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', ubicacionLat: -33.56907963, ubicacionLng: '-71.6039526' });
  expect(geocodificacion.ubicar).not.toHaveBeenCalled();
  expect(prisma.ubicacionProfesional.create.mock.calls[0][0].data).toMatchObject({ ubicacionLat: -33.5690796, ubicacionLng: -71.6039526 });
  expect(lugar.precision).toBe('mapa');
});

test.each([[-12.04, -77.03], [-33.5, 'abc'], [10, -71]])('rechaza un punto fuera de Chile o que no es número (%p, %p)', async (lat, lng) => {
  await expect(servicio.crear(20, { nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', ubicacionLat: lat, ubicacionLng: lng }))
    .rejects.toMatchObject({ estado: 400, detalles: { ubicacion: expect.any(String) } });
  expect(prisma.ubicacionProfesional.create).not.toHaveBeenCalled();
});

test.each([
  ['sin ficha', () => prisma.profesional.findUnique.mockResolvedValue(null), 409],
  ['si atiende solo online', () => prisma.profesional.findUnique.mockResolvedValue({ ...FICHA, modalidad: 'online' }), 409],
  ['sin dirección principal', () => prisma.profesional.findUnique.mockResolvedValue({ ...FICHA, direccion: null }), 409],
  ['con el máximo de lugares', () => prisma.ubicacionProfesional.count.mockResolvedValue(4), 409],
])('no agrega lugares %s', async (_caso, preparar, estado) => {
  preparar();
  await expect(servicio.crear(20, { nombre: 'Consulta', comuna: 'San Antonio', direccion: 'Calle 1' })).rejects.toMatchObject({ estado });
  expect(prisma.ubicacionProfesional.create).not.toHaveBeenCalled();
});

test('valida nombre, comuna y dirección antes de buscar en el mapa', async () => {
  await expect(servicio.crear(20, { nombre: 'C', comuna: '', direccion: '' })).rejects.toMatchObject({
    estado: 400, detalles: { nombre: expect.any(String), comuna: expect.any(String), direccion: expect.any(String) },
  });
  expect(geocodificacion.ubicar).not.toHaveBeenCalled();
});

test('un lugar con horarios por venir no se quita; con historial queda inactivo y sin él se borra', async () => {
  prisma.ubicacionProfesional.findFirst.mockResolvedValue(LUGAR);
  prisma.disponibilidad.count.mockResolvedValueOnce(2);
  await expect(servicio.eliminar(20, 8, '2026-11-27')).rejects.toMatchObject({ estado: 409, message: expect.stringContaining('2 horarios publicados') });
  prisma.disponibilidad.count.mockResolvedValueOnce(0).mockResolvedValueOnce(5);
  await servicio.eliminar(20, 8, '2026-11-27');
  expect(prisma.ubicacionProfesional.update).toHaveBeenCalledWith({ where: { id: 8 }, data: { activa: false } });
  prisma.disponibilidad.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
  await servicio.eliminar(20, 8, '2026-11-27');
  expect(prisma.ubicacionProfesional.delete).toHaveBeenCalledWith({ where: { id: 8 } });
});

test('un horario solo puede ser de un lugar propio y activo (null es el principal)', async () => {
  const tx = { ubicacionProfesional: { findFirst: jest.fn().mockResolvedValueOnce({ id: 8 }).mockResolvedValueOnce(null) } };
  expect(await servicio.exigirPropio(tx, 3, null)).toBeNull();
  expect(await servicio.exigirPropio(tx, 3, 8)).toBe(8);
  expect(tx.ubicacionProfesional.findFirst).toHaveBeenCalledWith({ where: { id: 8, profesionalId: 3, activa: true }, select: { id: true } });
  await expect(servicio.exigirPropio(tx, 3, 99)).rejects.toMatchObject({ estado: 400, detalles: { ubicacionId: expect.any(String) } });
});

test('agrupa los lugares activos por profesional para el buscador', async () => {
  prisma.ubicacionProfesional.findMany.mockResolvedValue([LUGAR, { ...LUGAR, id: 9, nombre: 'Consulta Talagante', comuna: 'Talagante' }]);
  const mapa = await servicio.lugaresDe([3]);
  expect(mapa.get(3).map((l) => l.nombre)).toEqual(['Consulta San Antonio', 'Consulta Talagante']);
});
