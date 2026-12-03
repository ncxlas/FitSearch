// SC-49 (feedback de usuaria): cada horario puede ser de uno de los lugares de atención del profesional, y la semana del
// calendario trae los lugares para elegir al publicar. El acceso a datos se simula.
jest.mock('../../src/models/agenda.model');
jest.mock('../../src/services/chat.service');
jest.mock('../../src/services/aviso.service');
const modelo = require('../../src/models/agenda.model');
const servicio = require('../../src/services/agenda.service');

const ahora = new Date('2026-11-27T15:00:00Z');
const t = (hora) => new Date(`1970-01-01T${hora}:00Z`);
beforeEach(() => jest.resetAllMocks());

test('publicar un horario o una serie envía el lugar elegido (o null para el principal)', async () => {
  modelo.guardarDisponibilidad.mockImplementation(async (_u, _id, datos) => ({ id: 1, profesionalId: 3, ...datos, reservas: [] }));
  const { horario } = await servicio.guardarDisponibilidad(7, null, { fecha: '2026-12-02', horaInicio: '09:00', horaFin: '10:00', ubicacionId: 8 }, ahora);
  expect(modelo.guardarDisponibilidad.mock.calls[0][2].ubicacionId).toBe(8);
  expect(horario.ubicacionId).toBe(8);
  await servicio.guardarDisponibilidad(7, null, { fecha: '2026-12-02', horaInicio: '11:00', horaFin: '12:00' }, ahora);
  expect(modelo.guardarDisponibilidad.mock.calls[1][2].ubicacionId).toBeNull();

  modelo.guardarSerie.mockResolvedValue({ creados: [], omitidos: [] });
  await servicio.guardarSerie(7, { fecha: '2026-12-02', horaInicio: '14:00', horaFin: '16:00', duracion: 60, ubicacionId: 8 }, ahora);
  expect(modelo.guardarSerie.mock.calls[0][1].map((b) => b.ubicacionId)).toEqual([8, 8]);
});

test('la semana trae el lugar principal y los otros lugares, y el lugar de cada horario', async () => {
  modelo.semana.mockResolvedValue({
    bloques: [{ id: 5, fecha: new Date('2026-12-02T00:00:00Z'), horaInicio: t('09:00'), horaFin: t('10:00'), ubicacionId: 8, reservas: [], _count: { reservas: 0 } }],
    bloqueos: [], enEspera: 0, modalidad: 'ambas',
    principal: { comuna: 'Melipilla', direccion: 'Av. Vicuña Mackenna 1100' },
    lugares: [{ id: 8, nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500' }],
  });
  const semana = await servicio.semana(7, '2026-12-02', ahora);
  expect(semana.lugares).toEqual([
    { id: null, nombre: 'Lugar principal', comuna: 'Melipilla', direccion: 'Av. Vicuña Mackenna 1100' },
    { id: 8, nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500' },
  ]);
  expect(semana.horarios[0].ubicacionId).toBe(8);
});

// Revisión del 28-11-2026: cada reserva dice dónde es la cita (para Mis citas y para filtrar por lugar en la agenda).
describe('lugar de cada cita', () => {
  const fila = (disponibilidad, extra = {}) => ({
    id: 9, estado: 'confirmada', mensaje: 'Control de rodilla', fechaCreacion: new Date('2026-11-20T12:00:00Z'), usuario: { id: 4, nombre: 'Ana' },
    modalidad: null, primeraVisita: null, canceladaPor: null, asistenciaConfirmadaEn: null, ...extra,
    disponibilidad: {
      id: 5, fecha: new Date('2026-12-02T00:00:00Z'), horaInicio: t('09:00'), horaFin: t('10:00'), ubicacionId: null, ubicacion: null,
      profesional: { id: 3, modalidad: 'ambas', comuna: 'San Antonio', direccion: 'Los Papayos 120', usuario: { nombre: 'Juanito' } }, ...disponibilidad,
    },
  });
  beforeEach(() => {
    require('../../src/services/chat.service').noLeidosPorPareja.mockResolvedValue(new Map());
  });

  test('sin lugar en el horario es el principal; con lugar, ese lugar; online, ninguno', async () => {
    modelo.listarReservas.mockResolvedValue([
      fila({}),
      fila({ ubicacionId: 4, ubicacion: { nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051' } }),
      fila({}, { modalidad: 'online' }),
    ]);
    const { reservas } = await servicio.listarReservas({ id: 4, rol: 'usuario' });
    expect(reservas.map((r) => r.lugarCita)).toEqual([
      { id: null, nombre: 'Lugar principal', comuna: 'San Antonio', direccion: 'Los Papayos 120', principal: true },
      { id: 4, nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', principal: false },
      null,
    ]);
    expect(reservas[1].horario.ubicacionId).toBe(4);
  });

  test('un profesional que atiende solo online no tiene lugar de cita', async () => {
    modelo.listarReservas.mockResolvedValue([fila({ profesional: { id: 3, modalidad: 'online', comuna: null, direccion: null, usuario: { nombre: 'Juanito' } } })]);
    const { reservas } = await servicio.listarReservas({ id: 4, rol: 'usuario' });
    expect(reservas[0].lugarCita).toBeNull();
  });
});
