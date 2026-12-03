// SC-49 (feedback de usuaria, 27-11-2026): la persona confirma su asistencia a una cita confirmada y el profesional recibe el
// aviso por correo y un mensaje automático en el chat. El acceso a datos, el correo y el chat se simulan.
jest.mock('../../src/models/agenda.model');
jest.mock('../../src/services/chat.service');
jest.mock('../../src/services/aviso.service');
const modelo = require('../../src/models/agenda.model');
const chats = require('../../src/services/chat.service');
const avisos = require('../../src/services/aviso.service');
const servicio = require('../../src/services/agenda.service');

const t = (hora) => new Date(`1970-01-01T${hora}:00Z`);
const filaReserva = (sobrescribir = {}) => ({
  id: 9, estado: 'confirmada', mensaje: 'Control mensual', fechaCreacion: new Date('2026-11-20T12:00:00Z'), usuarioId: 4,
  modalidad: 'presencial', primeraVisita: false, canceladaPor: null, asistenciaConfirmadaEn: new Date('2026-11-27T15:00:00Z'),
  usuario: { id: 4, nombre: 'Ana Pérez' },
  disponibilidad: {
    id: 2, profesionalId: 3, fecha: new Date('2026-11-28T00:00:00Z'), horaInicio: t('15:00'), horaFin: t('15:45'), reservas: [],
    profesional: { id: 3, especialidad: 'Nutrición', usuario: { nombre: 'Camila Rojas', activo: true } },
  },
  ...sobrescribir,
});
beforeEach(() => jest.resetAllMocks());

test('la primera confirmación avisa al profesional por correo y por el chat, y devuelve cuándo se confirmó', async () => {
  modelo.confirmarAsistencia.mockResolvedValue({ reserva: filaReserva(), nueva: true });
  const { reserva } = await servicio.confirmarAsistencia({ id: 4, rol: 'usuario' }, 9);
  expect(modelo.confirmarAsistencia).toHaveBeenCalledWith({ id: 4, rol: 'usuario' }, 9, servicio.esFuturo);
  expect(reserva).toMatchObject({ id: 9, estado: 'confirmada', asistenciaConfirmada: '2026-11-27T15:00:00.000Z' });
  expect(avisos.avisarAsistenciaConfirmada).toHaveBeenCalledWith(9);
  expect(chats.avisarAsistencia).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }));
});

test('repetir la confirmación no vuelve a avisar', async () => {
  modelo.confirmarAsistencia.mockResolvedValue({ reserva: filaReserva(), nueva: false });
  await servicio.confirmarAsistencia({ id: 4, rol: 'usuario' }, 9);
  expect(avisos.avisarAsistenciaConfirmada).not.toHaveBeenCalled();
  expect(chats.avisarAsistencia).not.toHaveBeenCalled();
});

test('las reservas sin confirmar la asistencia la informan como null', async () => {
  modelo.listarReservas.mockResolvedValue([filaReserva({ asistenciaConfirmadaEn: null })]);
  chats.noLeidosPorPareja.mockResolvedValue(new Map());
  const { reservas } = await servicio.listarReservas({ id: 4, rol: 'usuario' });
  expect(reservas[0].asistenciaConfirmada).toBeNull();
});

describe('mensaje automático del chat', () => {
  test('dice la fecha y el horario de la cita en español', () => {
    const real = jest.requireActual('../../src/services/chat.service');
    expect(real.textoAsistencia(filaReserva().disponibilidad))
      .toBe('✅ Confirmo mi asistencia a la cita del sábado 28 de noviembre, de 15:00 a 15:45. ¡Nos vemos!');
  });
});
