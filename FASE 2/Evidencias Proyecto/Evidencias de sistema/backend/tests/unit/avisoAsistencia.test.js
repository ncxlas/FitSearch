// SC-49: correo al profesional cuando la persona confirma su asistencia, y recordatorio que invita a confirmarla.
jest.mock('../../src/models/aviso.model');
jest.mock('../../src/services/correo.service');
jest.mock('../../src/models/prisma', () => ({ reserva: { findMany: jest.fn(), updateMany: jest.fn() }, usuario: { findFirst: jest.fn(), updateMany: jest.fn() } }));
const modelo = require('../../src/models/aviso.model');
const correo = require('../../src/services/correo.service');
const avisos = require('../../src/services/aviso.service');

const t = (hora) => new Date(`1970-01-01T${hora}:00Z`);
const persona = (nombre, correoPersona) => ({ nombre, correo: correoPersona, activo: true });
const reserva = (sobrescribir = {}, profesional = {}) => ({
  id: 9, estado: 'confirmada', modalidad: 'presencial', primeraVisita: false, canceladaPor: null, usuario: persona('Ana Pérez', 'ana@example.test'),
  disponibilidad: {
    fecha: new Date('2026-11-28T00:00:00Z'), horaInicio: t('15:00'), horaFin: t('15:45'),
    profesional: { id: 3, especialidad: 'Nutrición', avisosCorreo: true, recordatorios: true, usuario: persona('Camila Rojas', 'camila@example.test'), ...profesional },
  },
  ...sobrescribir,
});
beforeEach(() => jest.resetAllMocks());

test('avisa al profesional que la persona confirmó su asistencia, con el detalle de la cita', async () => {
  modelo.datosReserva.mockResolvedValue(reserva());
  await avisos.asistenciaConfirmada(9);
  expect(correo.enviarAviso).toHaveBeenCalledWith(expect.objectContaining({
    para: 'camila@example.test', nombre: 'Camila', asunto: 'FitSearch | Ana confirmó su asistencia', icono: 'confirmada',
    titulo: 'Asistencia confirmada', accion: expect.objectContaining({ ruta: '/profesional/agenda' }),
  }));
  const { detalles } = correo.enviarAviso.mock.calls[0][0];
  expect(detalles).toEqual(expect.arrayContaining([
    expect.objectContaining({ etiqueta: 'Persona', valor: 'Ana Pérez' }),
    expect.objectContaining({ etiqueta: 'Fecha', valor: 'Sábado 28 de noviembre' }),
  ]));
});

test.each([
  ['el profesional desactivó los avisos', reserva({}, { avisosCorreo: false })],
  ['la cita ya no está confirmada', reserva({ estado: 'cancelada' })],
  ['la reserva no existe', null],
])('no envía correo si %s', async (_caso, fila) => {
  modelo.datosReserva.mockResolvedValue(fila);
  await avisos.asistenciaConfirmada(9);
  expect(correo.enviarAviso).not.toHaveBeenCalled();
});

test('el recordatorio invita a confirmar la asistencia con un enlace a esa cita', async () => {
  await avisos.recordatorio(reserva());
  expect(correo.enviarAviso).toHaveBeenCalledWith(expect.objectContaining({
    para: 'ana@example.test',
    accion: expect.objectContaining({ texto: 'Confirmar mi asistencia', ruta: '/citas?grupo=confirmar&reserva=9' }),
    pasos: expect.objectContaining({ titulo: '¿Vas a asistir?' }),
  }));
});
