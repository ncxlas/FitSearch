// Fichas por profesional del historial de Mis citas (SC-49, revisión del PO del 28-11-2026): una por cada profesional con
// el que la persona se atendió o que le entregó documentos, con sus citas y su documentación. Prisma se simula.
jest.mock('../../src/models/prisma', () => ({
  reserva: { findMany: jest.fn() },
  documentoUsuario: { findMany: jest.fn() },
  chatCita: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn() },
  profesional: { findUnique: jest.fn() },
}));
jest.mock('../../src/services/documentoUsuario.service', () => ({
  documentosDePareja: jest.fn(),
  MENSAJES_CON_DOCUMENTO: { adjunto: { path: '$.tipo', equals: 'documento' } },
}));
const prisma = require('../../src/models/prisma');
const documentos = require('../../src/services/documentoUsuario.service');
const servicio = require('../../src/services/fichaPaciente.service');

// Martes 10-11-2026, 12:00 en Santiago (UTC-3).
const ahora = new Date('2026-11-10T15:00:00Z');
const ANA = { id: 4, rol: 'usuario' };
const profesional = (id, nombre, especialidad) => ({ id, especialidad, usuario: { id: id + 100, nombre, datosCuenta: null } });
const JUANITO = profesional(14, 'Juanito Pérez', 'Kinesiología');
const CAMILA = profesional(3, 'Camila Rojas', 'Nutrición');
const reserva = (id, p, fecha, hora, estado = 'confirmada', ubicacion = null) => ({
  id, estado, mensaje: 'Dolor de rodilla al correr', asistenciaConfirmadaEn: null,
  disponibilidad: { fecha: new Date(`${fecha}T00:00:00Z`), horaInicio: new Date(`1970-01-01T${hora}:00Z`), horaFin: new Date(`1970-01-01T${hora.slice(0, 3)}45:00Z`), ubicacion, profesional: p },
});

beforeEach(() => {
  jest.resetAllMocks();
  prisma.reserva.findMany.mockResolvedValue([]);
  prisma.documentoUsuario.findMany.mockResolvedValue([]);
  prisma.chatCita.findMany.mockResolvedValue([]);
});

test('arma una ficha por profesional con sus citas y documentos; la de la cita próxima va primero', async () => {
  prisma.reserva.findMany.mockResolvedValue([
    reserva(1, JUANITO, '2026-11-02', '10:00'),
    reserva(2, JUANITO, '2026-11-05', '10:00', 'cancelada'),
    reserva(3, CAMILA, '2026-11-20', '09:00', 'pendiente'),
  ]);
  prisma.documentoUsuario.findMany.mockResolvedValue([
    { id: 7, profesionalId: 14, mensajeId: 51, fechaDocumento: null, fechaCreacion: new Date('2026-11-03T12:00:00Z'), profesional: JUANITO },
    { id: 8, profesionalId: null, mensajeId: null, fechaDocumento: null, fechaCreacion: new Date('2026-11-01T12:00:00Z'), profesional: null },
  ]);
  prisma.chatCita.findMany.mockResolvedValue([
    // El 51 ya lo guardó (cuenta una vez); el 49 quedó antes de lo que eliminó del chat; el 55 todavía no lo guarda.
    { id: 9, borradoUsuarioHasta: 50, profesional: JUANITO, mensajes: [{ id: 49, fechaCreacion: new Date('2026-11-01T10:00:00Z') }, { id: 51, fechaCreacion: new Date('2026-11-03T10:00:00Z') }, { id: 55, fechaCreacion: new Date('2026-11-06T10:00:00Z') }] },
  ]);
  const { fichas, otros } = await servicio.listar(ANA, ahora);
  expect(prisma.chatCita.findMany.mock.calls[0][0].select.mensajes.where).toEqual({ adjunto: { path: '$.tipo', equals: 'documento' } });
  expect(fichas.map((f) => f.profesional.nombre)).toEqual(['Camila Rojas', 'Juanito Pérez']);
  expect(fichas[0]).toMatchObject({ totalCitas: 1, totalDocumentos: 0, proximaCita: { fecha: '2026-11-20', horaInicio: '09:00' }, ultimaCita: null });
  expect(fichas[1]).toMatchObject({
    profesional: { id: 14, especialidad: 'Kinesiología', fotoUrl: null }, totalCitas: 2, totalDocumentos: 2,
    resumen: { realizadas: 1, proximas: 0, canceladas: 1, sinConfirmar: 0 }, ultimaCita: { fecha: '2026-11-02', horaInicio: '10:00' },
  });
  expect(otros).toEqual({ totalDocumentos: 1 });
});

test('la ficha trae las citas de la más reciente a la más antigua, con su lugar, y la documentación con ese profesional', async () => {
  prisma.profesional.findUnique.mockResolvedValue(JUANITO);
  prisma.reserva.findMany.mockResolvedValue([
    reserva(1, JUANITO, '2026-11-02', '10:00'),
    reserva(4, JUANITO, '2026-11-24', '16:00', 'confirmada', { nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051' }),
  ]);
  prisma.chatCita.findUnique.mockResolvedValue({ id: 9, borradoUsuarioHasta: 0, borradoProfesionalHasta: 0 });
  documentos.documentosDePareja.mockResolvedValue([{ clave: 'doc-7', fuente: 'guardado' }]);
  const ficha = await servicio.detalle(ANA, 14, ahora);
  expect(prisma.reserva.findMany.mock.calls[0][0].where).toEqual({ usuarioId: 4, disponibilidad: { profesionalId: 14 } });
  expect(documentos.documentosDePareja).toHaveBeenCalledWith(ANA, { chat: { id: 9, borradoUsuarioHasta: 0, borradoProfesionalHasta: 0 }, profesionalId: 14, lado: 'usuario' });
  expect(ficha.chatId).toBe(9);
  expect(ficha.citas.map((c) => c.id)).toEqual([4, 1]);
  expect(ficha.citas[0]).toMatchObject({ pasada: false, lugar: { nombre: 'Consultorio', direccion: 'Litoral 1051' } });
  expect(ficha.resumen).toEqual({ realizadas: 1, proximas: 1, canceladas: 0, sinConfirmar: 0 });
  expect(ficha.documentos).toEqual([{ clave: 'doc-7', fuente: 'guardado' }]);
  expect(prisma.chatCita.upsert).not.toHaveBeenCalled();
});

test('con reservas y sin chat, lo crea para poder enviarle documentos', async () => {
  prisma.profesional.findUnique.mockResolvedValue(JUANITO);
  prisma.reserva.findMany.mockResolvedValue([reserva(1, JUANITO, '2026-11-02', '10:00')]);
  prisma.chatCita.findUnique.mockResolvedValue(null);
  prisma.chatCita.upsert.mockResolvedValue({ id: 12, borradoUsuarioHasta: 0, borradoProfesionalHasta: 0 });
  documentos.documentosDePareja.mockResolvedValue([]);
  expect((await servicio.detalle(ANA, 14, ahora)).chatId).toBe(12);
  expect(prisma.chatCita.upsert.mock.calls[0][0].create).toEqual({ usuarioId: 4, profesionalId: 14 });
});

test('sin reservas ni documentos con ese profesional (o si no existe) responde 404', async () => {
  prisma.profesional.findUnique.mockResolvedValue(CAMILA);
  prisma.chatCita.findUnique.mockResolvedValue(null);
  documentos.documentosDePareja.mockResolvedValue([]);
  await expect(servicio.detalle(ANA, 3, ahora)).rejects.toMatchObject({ estado: 404 });
  prisma.profesional.findUnique.mockResolvedValue(null);
  await expect(servicio.detalle(ANA, 999, ahora)).rejects.toMatchObject({ estado: 404 });
});
