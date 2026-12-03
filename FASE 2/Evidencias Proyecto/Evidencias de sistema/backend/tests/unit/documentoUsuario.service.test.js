// «Mis documentos» (SC-49, feedback de usuaria del 27-11-2026): subir, ver solo los propios, enviar por el chat y guardar
// lo recibido. Prisma y el chat se simulan; los archivos se escriben en una carpeta temporal.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'fitsearch-documentos-'));
process.env.DOCUMENTS_STORAGE_DIR = carpeta;

jest.mock('../../src/models/prisma', () => ({
  documentoUsuario: { count: jest.fn(), create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), delete: jest.fn() },
  chatCita: { findFirst: jest.fn(), findMany: jest.fn() },
  reserva: { findFirst: jest.fn() },
  mensajeCita: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
  $transaction: jest.fn(),
}));
jest.mock('../../src/models/chat.model', () => ({ buscar: jest.fn(), seleccionMensaje: { id: true } }));
jest.mock('../../src/services/aviso.service');
const prisma = require('../../src/models/prisma');
const chatModelo = require('../../src/models/chat.model');
const avisos = require('../../src/services/aviso.service');
const servicio = require('../../src/services/documentoUsuario.service');

const PDF = Buffer.from('%PDF-1.4 receta de prueba');
const ANA = { id: 4, rol: 'usuario' };
const CAMILA = { id: 20, rol: 'profesional' };
const CHAT = { id: 5, usuarioId: 4, profesionalId: 3, usuario: { nombre: 'Ana Pérez', avisosMensajesCorreo: true }, profesional: { id: 3, usuarioId: 20, especialidad: 'Nutrición', usuario: { nombre: 'Camila Rojas' } } };
const fila = (datos) => ({ id: 1, fechaCreacion: new Date('2026-11-27T12:00:00Z'), profesional: null, fechaDocumento: null, nota: null, emisor: null, ...datos });
const archivos = () => fs.readdirSync(carpeta);

beforeEach(() => {
  jest.resetAllMocks();
  for (const nombre of archivos()) fs.unlinkSync(path.join(carpeta, nombre));
  prisma.documentoUsuario.count.mockResolvedValue(0);
  prisma.documentoUsuario.create.mockImplementation(async ({ data }) => fila(data));
  prisma.$transaction.mockImplementation(async (f) => f(prisma));
  chatModelo.buscar.mockResolvedValue(CHAT);
});
afterAll(() => fs.rmSync(carpeta, { recursive: true, force: true }));

test('sube un PDF con sus datos, lo guarda con una clave aleatoria y no expone la clave', async () => {
  const { documento } = await servicio.subir(ANA, { tipo: 'receta', titulo: '  Receta de vitamina D ', emisor: 'Dr. Juan Soto', fechaDocumento: '2026-11-20', nombre: 'receta.pdf' }, PDF);
  expect(archivos()).toHaveLength(1);
  const { data } = prisma.documentoUsuario.create.mock.calls[0][0];
  expect(data).toMatchObject({ usuarioId: 4, tipo: 'receta', titulo: 'Receta de vitamina D', emisor: 'Dr. Juan Soto', origen: 'propio', mime: 'application/pdf', nombreArchivo: 'receta.pdf' });
  expect(data.clave).toMatch(/^[a-f0-9-]{36}\.data$/);
  expect(documento).toMatchObject({ tipo: 'receta', tipoEtiqueta: 'Receta', titulo: 'Receta de vitamina D' });
  expect(documento).not.toHaveProperty('clave');
});

test.each([
  ['un archivo que no es PDF, JPG ni PNG', { tipo: 'receta', titulo: 'Receta' }, Buffer.from('MZ ejecutable'), 'archivo'],
  ['un tipo fuera de la lista', { tipo: 'radiografia', titulo: 'Rx' }, PDF, 'tipo'],
  ['un título vacío', { tipo: 'examen', titulo: ' ' }, PDF, 'titulo'],
  ['una fecha inválida', { tipo: 'examen', titulo: 'Hemograma', fechaDocumento: '2026-02-30' }, PDF, 'fechaDocumento'],
])('rechaza %s sin guardar archivos', async (_caso, datos, buffer, campo) => {
  await expect(servicio.subir(ANA, datos, buffer)).rejects.toMatchObject({ estado: 400, detalles: { [campo]: expect.any(String) } });
  expect(archivos()).toHaveLength(0);
  expect(prisma.documentoUsuario.create).not.toHaveBeenCalled();
});

test('solo enlaza un profesional con el que la persona tiene un chat o una reserva', async () => {
  prisma.chatCita.findFirst.mockResolvedValue(null);
  prisma.reserva.findFirst.mockResolvedValue(null);
  await expect(servicio.subir(ANA, { tipo: 'informe', titulo: 'Pauta', profesionalId: 99 }, PDF)).rejects.toMatchObject({ estado: 400, detalles: { profesionalId: expect.any(String) } });
  prisma.chatCita.findFirst.mockResolvedValue({ profesionalId: 3 });
  await servicio.subir(ANA, { tipo: 'informe', titulo: 'Pauta', profesionalId: 3 }, PDF);
  expect(prisma.documentoUsuario.create.mock.calls[0][0].data.profesionalId).toBe(3);
  // Revisión del 28-11-2026: con una reserva basta, aunque el chat todavía no exista (la ficha del historial).
  prisma.chatCita.findFirst.mockResolvedValue(null);
  prisma.reserva.findFirst.mockResolvedValue({ id: 12 });
  await servicio.subir(ANA, { tipo: 'informe', titulo: 'Pauta 2', profesionalId: 6 }, PDF);
  expect(prisma.reserva.findFirst.mock.calls.at(-1)[0].where).toEqual({ usuarioId: 4, disponibilidad: { profesionalId: 6 } });
  expect(prisma.documentoUsuario.create.mock.calls[1][0].data.profesionalId).toBe(6);
});

// SC-49 (revisión del 28-11-2026): la documentación de la pareja junta lo guardado y lo del chat, sin repetir.
describe('documentos de una persona con un profesional', () => {
  const doc = (id, adjunto, extra = {}) => ({ id, autorId: 20, adjunto, guardadoEn: null, fechaCreacion: new Date(`2026-11-2${id % 10}T12:00:00Z`), ...extra });
  const licencia = { tipo: 'documento', documento: { clave: 'secreta.data', nombre: 'licencia.pdf', titulo: 'Licencia', tipoDocumento: 'licencia', mime: 'application/pdf', tamano: 100 } };
  beforeEach(() => { prisma.mensajeCita.findMany = jest.fn(); });

  test('lo guardado va una vez, lo del chat sin guardar aparte y se respeta lo que la persona eliminó del chat', async () => {
    prisma.mensajeCita.findMany.mockResolvedValue([doc(33, licencia), doc(32, licencia), doc(31, licencia), doc(30, { tipo: 'plan' })]);
    prisma.documentoUsuario.findMany.mockResolvedValue([fila({ id: 8, tipo: 'licencia', titulo: 'Licencia', origen: 'chat', mensajeId: 32, fechaCreacion: new Date('2026-11-25T10:00:00Z') })]);
    const lista = await servicio.documentosDePareja(ANA, { chat: { id: 5, borradoUsuarioHasta: 31 }, profesionalId: 3, lado: 'usuario' });
    expect(prisma.documentoUsuario.findMany.mock.calls[0][0].where).toEqual({ usuarioId: 4, OR: [{ profesionalId: 3 }, { mensajeId: { in: [33, 32, 31] } }] });
    // 32 está guardado (sale como documento propio), 31 quedó antes de lo que eliminó y 30 no es un documento.
    expect(lista.map((e) => e.clave)).toEqual(['doc-8', 'chat-33']);
    expect(lista[1]).toMatchObject({ fuente: 'chat', chatId: 5, mensajeId: 33, tipo: 'licencia', titulo: 'Licencia', enviadoPorMi: false, guardado: false });
    expect(JSON.stringify(lista)).not.toContain('secreta');
  });

  test('el profesional ve lo que envió y lo que recibió, sin los documentos propios de la persona', async () => {
    prisma.mensajeCita.findMany.mockResolvedValue([doc(41, licencia, { autorId: 20 }), doc(40, licencia, { autorId: 4, guardadoEn: new Date() })]);
    prisma.documentoUsuario.findMany.mockResolvedValue([]);
    const lista = await servicio.documentosDePareja(CAMILA, { chat: { id: 5, borradoProfesionalHasta: 0 }, lado: 'profesional' });
    expect(prisma.documentoUsuario.findMany.mock.calls[0][0].where).toEqual({ usuarioId: 20, OR: [{ mensajeId: { in: [41, 40] } }] });
    expect(lista.map((e) => [e.mensajeId, e.enviadoPorMi, e.guardado])).toEqual([[41, true, false], [40, false, true]]);
  });

  test('sin chat ni profesional no consulta nada', async () => {
    expect(await servicio.documentosDePareja(CAMILA, { chat: null, lado: 'profesional' })).toEqual([]);
    expect(prisma.documentoUsuario.findMany).not.toHaveBeenCalled();
  });
});

test('cada cuenta descarga y elimina solo sus documentos', async () => {
  prisma.documentoUsuario.findFirst.mockResolvedValue(null);
  await expect(servicio.descargar(ANA, 7)).rejects.toMatchObject({ estado: 404 });
  expect(prisma.documentoUsuario.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 7, usuarioId: 4 } }));
  await expect(servicio.eliminar(ANA, 7)).rejects.toMatchObject({ estado: 404 });
  expect(prisma.documentoUsuario.delete).not.toHaveBeenCalled();
});

test('el profesional envía un documento por el chat: llega como mensaje con el archivo y se avisa a la persona', async () => {
  prisma.mensajeCita.create.mockImplementation(async ({ data }) => ({ id: 30, autorId: 20, texto: data.texto, leido: false, adjunto: data.adjunto, guardadoEn: null, fechaCreacion: new Date() }));
  const { mensaje } = await servicio.enviarPorChat(CAMILA, 5, { tipo: 'receta', titulo: 'Receta', nombre: 'receta.pdf' }, PDF);
  expect(archivos()).toHaveLength(1);
  expect(mensaje.adjunto).toEqual({ tipo: 'documento', automatico: true, guardadoEn: null,
    documento: { nombre: 'receta.pdf', titulo: 'Receta', tipo: 'receta', tipoEtiqueta: 'Receta', mime: 'application/pdf', tamano: PDF.length } });
  expect(avisos.avisarMensajeNuevo).toHaveBeenCalledWith(4, 30);
  // Quien no participa del chat no puede enviar.
  await expect(servicio.enviarPorChat({ id: 99, rol: 'usuario' }, 5, { tipo: 'receta', titulo: 'X' }, PDF)).rejects.toMatchObject({ estado: 404 });
});

test('quien recibe el documento lo guarda una vez en sus documentos, con el profesional como emisor', async () => {
  const { clave } = await (async () => {
    prisma.mensajeCita.create.mockImplementation(async ({ data }) => ({ id: 30, autorId: 20, adjunto: data.adjunto, fechaCreacion: new Date() }));
    await servicio.enviarPorChat(CAMILA, 5, { tipo: 'licencia', titulo: 'Licencia 3 días', nombre: 'licencia.pdf' }, PDF);
    return prisma.mensajeCita.create.mock.calls[0][0].data.adjunto.documento;
  })();
  const mensaje = { id: 30, autorId: 20, guardadoEn: null, adjunto: { tipo: 'documento', documento: { clave, nombre: 'licencia.pdf', titulo: 'Licencia 3 días', tipoDocumento: 'licencia' } } };
  prisma.mensajeCita.findFirst.mockResolvedValue(mensaje);
  prisma.mensajeCita.updateMany.mockResolvedValue({ count: 1 });
  const { documento } = await servicio.guardarDesdeChat(ANA, 5, 30);
  expect(prisma.documentoUsuario.create.mock.calls[0][0].data).toMatchObject({
    usuarioId: 4, tipo: 'licencia', titulo: 'Licencia 3 días', emisor: 'Camila Rojas · Nutrición', profesionalId: 3, origen: 'chat', mensajeId: 30,
  });
  expect(documento.origen).toBe('chat');
  // El archivo se copia: el guardado no depende del chat.
  expect(archivos()).toHaveLength(2);
  // Quien lo envió no lo «guarda»; y no se guarda dos veces.
  await expect(servicio.guardarDesdeChat(CAMILA, 5, 30)).rejects.toMatchObject({ estado: 409 });
  prisma.mensajeCita.findFirst.mockResolvedValue({ ...mensaje, guardadoEn: new Date() });
  await expect(servicio.guardarDesdeChat(ANA, 5, 30)).rejects.toMatchObject({ estado: 409 });
});
