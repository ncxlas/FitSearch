// Fotos de un gimnasio (SC-50) con el cliente de Prisma simulado: formato reconocido por el contenido, tamaño, máximo
// de 6 fotos con el gimnasio bloqueado y orden completo.
jest.mock('../../src/models/prisma', () => {
  const establecimientoFoto = { findMany: jest.fn(), create: jest.fn(), update: jest.fn(), deleteMany: jest.fn(), findUnique: jest.fn() };
  const tx = { $queryRaw: jest.fn(), establecimientoFoto };
  return { ...tx, $transaction: jest.fn((trabajo) => trabajo(tx)) };
});
const prisma = require('../../src/models/prisma');
const fotos = require('../../src/services/fotoGimnasio.service');

const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(20)]);
beforeEach(() => {
  jest.clearAllMocks();
  prisma.$transaction.mockImplementation((trabajo) => trabajo(prisma));
});

test('reconoce JPG, PNG y WebP por su contenido; un PDF o un texto no es una foto', () => {
  expect(fotos.tipoDe(JPG)).toBe('image/jpeg');
  expect(fotos.tipoDe(PNG)).toBe('image/png');
  expect(fotos.tipoDe(WEBP)).toBe('image/webp');
  expect(fotos.tipoDe(Buffer.from('%PDF-1.7 documento'))).toBeNull();
  expect(fotos.tipoDe(Buffer.from('<svg></svg>'))).toBeNull();
});

test('agrega la foto al final, con su tipo, y responde las fotos en orden', async () => {
  prisma.$queryRaw.mockResolvedValue([{ id: 3 }]);
  prisma.establecimientoFoto.findMany
    .mockResolvedValueOnce([{ orden: 0 }, { orden: 4 }])
    .mockResolvedValueOnce([{ id: 41 }, { id: 42 }, { id: 43 }]);
  const resultado = await fotos.agregar(3, PNG);
  expect(prisma.establecimientoFoto.create).toHaveBeenCalledWith({ data: { establecimientoId: 3, imagen: PNG, tipo: 'image/png', orden: 5 } });
  expect(resultado.fotos.map(({ url }) => url)).toEqual(['/api/establecimientos/fotos/41', '/api/establecimientos/fotos/42', '/api/establecimientos/fotos/43']);
  // El gimnasio queda bloqueado mientras se cuenta y se agrega.
  expect(prisma.$queryRaw.mock.calls[0][0].join('?')).toMatch(/FOR UPDATE/);
});

test.each([
  ['un archivo vacío', Buffer.alloc(0), 'Adjunta una foto JPG, PNG o WebP'],
  ['un archivo que no es imagen', Buffer.from('%PDF-1.7'), 'Adjunta una foto JPG, PNG o WebP'],
  ['una foto de más de 600 KB', Buffer.concat([JPG, Buffer.alloc(600 * 1024)]), 'La foto debe pesar hasta 600 KB'],
])('rechaza %s sin tocar la base', async (_caso, archivo, mensaje) => {
  await expect(fotos.agregar(3, archivo)).rejects.toMatchObject({ estado: 400, message: mensaje, detalles: { foto: mensaje } });
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('con 6 fotos responde 409, y un gimnasio que no existe 404', async () => {
  prisma.$queryRaw.mockResolvedValue([{ id: 3 }]);
  prisma.establecimientoFoto.findMany.mockResolvedValue(Array.from({ length: 6 }, (_, orden) => ({ orden })));
  await expect(fotos.agregar(3, JPG)).rejects.toMatchObject({ estado: 409, message: 'El gimnasio ya tiene 6 fotos: quita una para subir otra' });
  prisma.$queryRaw.mockResolvedValue([]);
  await expect(fotos.agregar(99, JPG)).rejects.toMatchObject({ estado: 404 });
  expect(prisma.establecimientoFoto.create).not.toHaveBeenCalled();
});

test('ordenar exige todas las fotos del gimnasio y guarda el nuevo orden; la primera queda de portada', async () => {
  prisma.establecimientoFoto.findMany.mockResolvedValue([{ id: 41 }, { id: 42 }]);
  await expect(fotos.ordenar(3, [42])).rejects.toMatchObject({ estado: 400 });
  await expect(fotos.ordenar(3, [42, 99])).rejects.toMatchObject({ estado: 400 });
  expect(prisma.establecimientoFoto.update).not.toHaveBeenCalled();
  await fotos.ordenar(3, [42, 41]);
  expect(prisma.establecimientoFoto.update.mock.calls).toEqual([
    [{ where: { id: 42 }, data: { orden: 0 } }],
    [{ where: { id: 41 }, data: { orden: 1 } }],
  ]);
});

test('quitar solo borra una foto de ese gimnasio; leer entrega la imagen con su tipo', async () => {
  prisma.establecimientoFoto.deleteMany.mockResolvedValue({ count: 0 });
  await expect(fotos.quitar(3, 77)).rejects.toMatchObject({ estado: 404, message: 'No encontramos esa foto' });
  expect(prisma.establecimientoFoto.deleteMany).toHaveBeenCalledWith({ where: { id: 77, establecimientoId: 3 } });
  prisma.establecimientoFoto.findUnique.mockResolvedValue({ imagen: new Uint8Array([0xff, 0xd8]), tipo: 'image/jpeg' });
  const foto = await fotos.leer(41);
  expect(Buffer.isBuffer(foto.imagen)).toBe(true);
  expect(foto.tipo).toBe('image/jpeg');
});
