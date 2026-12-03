// Opiniones de los asistentes para el administrador (revisión del PO del 02-12-2026). La base se simula.
jest.mock('../../src/models/prisma', () => ({ mensaje: { groupBy: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() } }));
const prisma = require('../../src/models/prisma');
const { opiniones, tipoDe, sinDatosPersonales } = require('../../src/services/opinionesAsistente.service');

// Martes 1 de diciembre de 2026 a mediodía en Chile.
const AHORA = new Date('2026-12-01T15:00:00Z');
const valorada = (valoracion, extra = {}) => ({ fecha: new Date('2026-11-30T15:00:00Z'), valoracion, espacio: 'usuario', contenido: 'Hola', ...extra });

afterEach(() => jest.resetAllMocks());

test('junta las valoraciones por asistente, tipo, motivo y semana, y las no útiles con su pregunta y sin datos de la persona', async () => {
  prisma.mensaje.groupBy.mockResolvedValue([{ espacio: 'usuario', _count: { _all: 10 } }, { espacio: 'profesional', _count: { _all: 4 } }]);
  prisma.mensaje.findMany
    .mockResolvedValueOnce([
      valorada(1, { especialidad: 'Nutrición' }), valorada(1, { gimnasios: true }), valorada(-1, { motivoValoracion: 'incorrecta' }),
      valorada(1, { espacio: 'profesional', contenido: 'Hoy tienes 2 citas' }), valorada(-1, { espacio: 'profesional', destino: 'agenda', motivoValoracion: 'no_llevo' }),
    ])
    .mockResolvedValueOnce([{
      id: 9, conversacionId: 3, fecha: new Date('2026-11-30T15:00:00Z'), contenido: 'x'.repeat(400), espacio: 'profesional', destino: 'agenda',
      motivoValoracion: 'no_llevo', comentarioValoracion: 'Quería ir a Reservas',
    }])
    .mockResolvedValueOnce([{ fecha: new Date('2026-11-30T15:00:00Z'), espacio: 'profesional' }, { fecha: new Date('2026-11-24T15:00:00Z'), espacio: 'usuario' }]);
  prisma.mensaje.findFirst.mockResolvedValue({ contenido: 'Llévame a mis reservas' });

  const o = await opiniones(30, AHORA);
  expect(o.resumen).toEqual({ respuestas: 14, valoradas: 5, utiles: 3, noUtiles: 2, porcentajeUtil: 60, tasaValoracion: 36 });
  expect(o.porEspacio.map(({ espacio, respuestas, valoradas, porcentajeUtil }) => [espacio, respuestas, valoradas, porcentajeUtil])).toEqual([
    ['usuario', 10, 3, 67], ['profesional', 4, 2, 50], ['administrador', 0, 0, null],
  ]);
  expect(o.porTipo.map(({ tipo, valoradas }) => [tipo, valoradas])).toEqual([['recomendacion', 1], ['gimnasios', 1], ['navegacion', 1], ['agenda', 1], ['general', 1]]);
  expect(o.porMotivo).toEqual([
    { motivo: 'incorrecta', etiqueta: 'La información no es correcta', cantidad: 1 }, { motivo: 'no_llevo', etiqueta: 'No me llevó a donde pedí', cantidad: 1 },
  ]);
  expect(o.porGrupo.find((g) => g.clave === '2026-11-30')).toMatchObject({ utiles: 3, noUtiles: 2 });
  // Preguntas que recibió cada asistente, por semana.
  expect(o.usoPorGrupo.find((g) => g.clave === '2026-11-30')).toMatchObject({ usuario: 0, profesional: 1, administrador: 0 });
  expect(o.usoPorGrupo.find((g) => g.clave === '2026-11-23')).toMatchObject({ usuario: 1, profesional: 0 });
  const [negativa] = o.noUtiles;
  expect(negativa).toMatchObject({ espacio: 'profesional', tipo: 'navegacion', motivo: 'No me llevó a donde pedí', comentario: 'Quería ir a Reservas', pregunta: 'Llévame a mis reservas' });
  expect(negativa.respuesta).toHaveLength(300);
  expect(JSON.stringify(o)).not.toMatch(/usuarioId|nombre|correo/);
  // La pregunta se busca en la misma conversación, antes de la respuesta.
  expect(prisma.mensaje.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { conversacionId: 3, remitente: 'usuario', id: { lt: 9 } } }));
});

test('las respuestas que revisa el administrador no muestran datos personales', () => {
  expect(sinDatosPersonales('Con 23 años, 80 kg y 1,74 m tu gasto es de 2 800 kcal. Mide 174 cm.'))
    .toBe('Con [edad], [peso] y [estatura] tu gasto es de 2 800 kcal. Mide [estatura].');
  expect(sinDatosPersonales('Escríbeme a ana.perez@correo.cl o al +56 9 1234 5678; RUT 12.345.678-9'))
    .toBe('Escríbeme a [correo] o al [teléfono]; RUT [RUT]');
});

test('tipo de respuesta según lo que guarda el mensaje', () => {
  expect(tipoDe({ comidasAgregadas: [{}] })).toBe('comidas');
  expect(tipoDe({ resumenDia: {} })).toBe('resumen');
  expect(tipoDe({ espacio: 'profesional', contenido: 'Hoy no tienes citas.' })).toBe('agenda');
  expect(tipoDe({ espacio: 'usuario', contenido: 'Hoy no tienes citas.' })).toBe('general');
});
