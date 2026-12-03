// Revisión del PO del 02-12-2026: el asistente del profesional responde con precisión lo que pregunta de su agenda (la
// próxima cita aunque sea en tres semanas, un cliente, un día, los totales…), le muestra gráficos de su actividad y
// propone cómo seguir la conversación. Las respuestas las arma FitSearch con los datos reales; el modelo solo elige qué
// consultar.
jest.mock('../../src/models/actividadProfesional.model');
const { ia } = require('../../src/config/env');
const agenda = require('../../src/services/agenda.service');
const actividad = require('../../src/models/actividadProfesional.model');
const { consultarAgenda } = require('../../src/services/resumenAgenda.service');
const graficosProfesional = require('../../src/services/graficosProfesional.service');
const proveedor = require('../../src/services/proveedorIa.service');
const { consultaAgendaDeTexto, temaGraficosProfesional, normalizarConsulta, nombreVisible } = require('../../src/utils/agendaPedida');

// Miércoles 2 de diciembre de 2026, 16:00 en Chile.
const AHORA = new Date('2026-12-02T19:00:00Z');
const HOY = '2026-12-02';
const reserva = (id, nombre, fecha, horaInicio, extra = {}) => ({
  id, estado: 'confirmada', modalidad: 'presencial', usuario: { id: extra.clienteId ?? id, nombre }, horario: { fecha, horaInicio },
  lugarCita: { nombre: 'Lugar principal' }, mensajesNoLeidos: 0, canceladaPor: null, fechaCreacion: '2026-11-20T15:00:00.000Z', ...extra,
});
const AGENDA = [
  reserva(1, 'victoria figueroa', '2026-12-21', '22:22'),
  reserva(2, 'Bruno Díaz', '2026-12-05', '10:00', { estado: 'pendiente', modalidad: 'online', lugarCita: null }),
  reserva(3, 'Rodrigo Carcamo', '2026-11-29', '14:00', { lugarCita: { nombre: 'casa' } }),
  reserva(4, 'Rodrigo Carcamo', '2026-11-11', '03:03', { estado: 'pendiente', clienteId: 3 }),
  reserva(5, 'cristobal', '2026-12-21', '22:22', { estado: 'cancelada', canceladaPor: 'usuario' }),
  reserva(6, 'Ana Pérez', HOY, '18:00', { mensajesNoLeidos: 2 }),
];
const conAgenda = (reservas = AGENDA) => jest.spyOn(agenda, 'listarReservas').mockResolvedValue({ reservas });
const consultar = async (consulta) => (await consultarAgenda(30, consulta, AHORA));

afterEach(() => {
  ia.apiKey = '';
  jest.restoreAllMocks();
});

describe('qué pide el profesional (respaldo y modo de prueba)', () => {
  test.each([
    ['que citas tengo pendientes', { tipo: 'proximas', cliente: null }],
    ['tengo citas con victoria', { tipo: 'proximas', cliente: 'victoria' }],
    ['el 21 de diciembre tnego una cita', { tipo: 'citas', desde: '2026-12-21', hasta: '2026-12-21' }],
    ['¿Tengo algo el 5 de enero?', { tipo: 'citas', desde: '2027-01-05', hasta: '2027-01-05' }],
    ['¿Qué tengo el lunes?', { tipo: 'citas', desde: '2026-12-07', hasta: '2026-12-07' }],
    ['cuantas citas tengo en total', { tipo: 'totales' }],
    ['¿Tengo reservas por confirmar?', { tipo: 'por_confirmar' }],
    ['¿Qué tengo esta semana?', { tipo: 'citas', periodo: 'esta_semana' }],
    ['¿Con quién es mi próxima cita?', { tipo: 'proximas', cliente: null }],
    ['¿Cuál fue mi última cita?', { tipo: 'pasadas' }],
    ['citas canceladas el mes pasado', { tipo: 'canceladas', periodo: 'mes_pasado' }],
    ['¿Qué reservas tuve en noviembre?', { tipo: 'pasadas', desde: '2026-11-01', hasta: '2026-11-30' }],
    ['la cita de Victoria Figueroa', { tipo: 'proximas', cliente: 'victoria figueroa' }],
  ])('«%s»', (texto, esperada) => {
    expect(consultaAgendaDeTexto(texto, HOY)).toMatchObject(esperada);
  });

  test('las preguntas de uso o de ideas no son consultas de agenda', () => {
    for (const texto of ['¿Cómo confirmo una reserva?', 'Dame ideas para conseguir más reservas', 'Tengo una cita mañana con un cliente nuevo, ¿qué le pregunto?', 'Llévame a mis reservas', 'Hola']) {
      expect(consultaAgendaDeTexto(texto, HOY)).toBeNull();
    }
  });

  test('«¿cómo voy?», «dame el reporte» o «un gráfico de mis reseñas» piden gráficos, con su tema', () => {
    expect(temaGraficosProfesional('muestrame como vamos')).toBe('resumen');
    expect(temaGraficosProfesional('dame el reporte')).toBe('resumen');
    expect(temaGraficosProfesional('Muéstrame cómo van mis reservas')).toBe('reservas');
    expect(temaGraficosProfesional('Muéstrame un gráfico de mis reseñas')).toBe('resenas');
    expect(temaGraficosProfesional('¿Qué días y horas me piden más?')).toBe('horarios');
    expect(temaGraficosProfesional('Muéstrame cómo van mis clientes')).toBe('clientes');
    for (const texto of ['¿Cómo voy a saber si confirmé?', '¿Dónde veo mis reportes?', '¿Cuál es mi próxima cita?']) expect(temaGraficosProfesional(texto)).toBeNull();
  });

  test('lo que pide el modelo se valida: tipo y período conocidos, fechas reales y en orden', () => {
    expect(normalizarConsulta({ tipo: 'inventado', periodo: 'siglo', desde: '2026-02-30', cliente: '  ' })).toEqual({ tipo: 'resumen', periodo: null, desde: null, hasta: null, cliente: null });
    expect(normalizarConsulta({ tipo: 'citas', desde: '2026-12-31', hasta: '2026-12-01' })).toMatchObject({ desde: '2026-12-01', hasta: '2026-12-31' });
    expect(nombreVisible('victoria  figueroa')).toBe('Victoria Figueroa');
    expect(nombreVisible('María José de la Fuente')).toBe('María José de la Fuente');
  });
});

describe('respuestas de agenda, con los datos reales', () => {
  test('la próxima cita aunque sea en 19 días (el caso que reportó el PO)', async () => {
    conAgenda([AGENDA[0]]);
    const { texto, sugerencias } = await consultar({ tipo: 'proximas' });
    expect(texto).toBe('Tu próxima cita es con Victoria Figueroa el lunes 21 de diciembre a las 22:22, en 19 días. Está confirmada y es en Lugar principal. Es la única cita que tienes agendada.');
    expect(sugerencias).toEqual(['¿Qué tengo la próxima semana?', 'Muéstrame cómo van mis reservas']);
    expect((await consultar({ tipo: 'resumen' })).texto).toBe('Hoy no tienes citas.\n\nTu próxima cita es con Victoria Figueroa el lunes 21 de diciembre a las 22:22, en 19 días. '
      + 'Está confirmada y es en Lugar principal.\n\nNo hay reservas esperando tu confirmación.');
  });

  test('el panorama: hoy, lo que espera confirmación, la semana y los mensajes sin leer', async () => {
    conAgenda();
    const { texto, datos } = await consultar({ tipo: 'resumen' });
    expect(texto).toBe([
      'Hoy tienes 1 cita:\n- 18:00 · Ana Pérez (confirmada · Lugar principal)',
      'Tienes 1 reserva por confirmar: Bruno Díaz, el sábado 5 de diciembre a las 10:00. Confírmalas en Agenda › Reservas › Por confirmar.',
      'En los próximos 7 días tienes 2 citas (contando las de hoy que aún no empiezan), y 3 citas próximas en total.',
      'Tienes 2 mensajes sin leer de tus clientes en Mensajes.',
    ].join('\n\n'));
    expect(datos).toEqual({ hoy: 1, porConfirmar: 1, semana: 2, proximas: 3, sinLeer: 2 });
  });

  test('las próximas citas, con las que esperan confirmación', async () => {
    conAgenda();
    expect((await consultar({ tipo: 'proximas' })).texto).toBe('Tienes 3 citas próximas:\n'
      + '- Miércoles 2 de diciembre, 18:00 · Ana Pérez (confirmada · Lugar principal)\n'
      + '- Sábado 5 de diciembre, 10:00 · Bruno Díaz (por confirmar · online)\n'
      + '- Lunes 21 de diciembre, 22:22 · Victoria Figueroa (confirmada · Lugar principal)\n\n'
      + 'Una está por confirmar. Confírmalas en Agenda › Reservas › Por confirmar.');
  });

  test('por cliente: su próxima cita, o la última si no tiene otra, o que no lo encuentra', async () => {
    conAgenda();
    expect((await consultar({ tipo: 'proximas', cliente: 'victoria' })).texto).toMatch(/^Tu próxima cita es con Victoria Figueroa el lunes 21 de diciembre/);
    expect((await consultar({ tipo: 'proximas', cliente: 'rodrigo' })).texto).toBe('No tienes citas próximas con Rodrigo Carcamo. '
      + 'La última fue el domingo 29 de noviembre a las 14:00 (realizada · casa). '
      + 'Tu próxima cita en general es con Ana Pérez hoy a las 18:00. Está confirmada y es en Lugar principal.');
    const noEsta = await consultar({ tipo: 'proximas', cliente: 'pedro' });
    expect(noEsta.texto).toMatch(/^No encontré a «Pedro»/);
    expect(noEsta.sugerencias).toEqual(['¿Cuáles son mis próximas citas?', 'Llévame a Clientes']);
  });

  test('un día o un período, también en pasado', async () => {
    conAgenda();
    expect((await consultar({ tipo: 'citas', desde: '2026-12-21', hasta: '2026-12-21' })).texto)
      .toBe('El lunes 21 de diciembre tienes 1 cita (además, se canceló 1):\n- 22:22 · Victoria Figueroa (confirmada · Lugar principal)');
    expect((await consultar({ tipo: 'citas', periodo: 'semana_pasada' })).texto)
      .toBe('La semana pasada tuviste 1 cita:\n- Domingo 29 de noviembre, 14:00 · Rodrigo Carcamo (realizada · casa)');
    expect((await consultar({ tipo: 'citas', periodo: 'proxima_semana' })).texto)
      .toMatch(/^La próxima semana no tienes citas\. Tu próxima cita es con Ana Pérez hoy a las 18:00\./);
  });

  test('por confirmar, pasadas, canceladas y totales', async () => {
    conAgenda();
    expect((await consultar({ tipo: 'por_confirmar' })).texto).toBe('Tienes 1 reserva por confirmar:\n- Sábado 5 de diciembre, 10:00 · Bruno Díaz (por confirmar · online)\n\n'
      + 'Confírmalas en Agenda › Reservas › Por confirmar.');
    expect((await consultar({ tipo: 'pasadas' })).texto).toMatch(/^Tu última cita fue el domingo 29 de noviembre a las 14:00 con Rodrigo Carcamo \(realizada · casa\)\.\n\n.*1 realizada y 1 que no se confirmó a tiempo/);
    expect((await consultar({ tipo: 'canceladas' })).texto).toBe('Tienes 1 cita cancelada:\n- Lunes 21 de diciembre, 22:22 · Cristobal (cancelada por la persona · Lugar principal)');
    const totales = await consultar({ tipo: 'totales' });
    expect(totales.texto).toMatch(/^En total tienes 6 reservas: 3 próximas \(2 confirmadas y 1 por confirmar\), 1 realizada, 1 que no se confirmó a tiempo y 1 cancelada\. Son con 5 clientes distintos\. Tu próxima cita es con Ana Pérez hoy a las 18:00\./);
    expect(totales.sugerencias[0]).toBe('Llévame a las reservas por confirmar');
  });

  test('sin reservas invita a publicar horarios; una consulta mal formada muestra el panorama', async () => {
    conAgenda([]);
    expect((await consultar({ tipo: 'proximas' })).texto).toBe('No tienes citas próximas. Si quieres recibir reservas, publica horarios en Agenda › Calendario › Publicar horarios.');
    expect((await consultar({ tipo: 'nada' })).texto).toMatch(/^Hoy no tienes citas\.\n\nNo tienes citas próximas\./);
  });
});

describe('gráficos del profesional', () => {
  beforeEach(() => {
    actividad.fichaDe.mockResolvedValue({ id: 14 });
    actividad.resenas.mockResolvedValue([]);
  });

  test('reservas: cifras de los últimos 30 días, por estado y por lugar, con un comentario sin nombres', async () => {
    conAgenda();
    const resultado = await graficosProfesional.graficos(30, 'reservas', AHORA);
    expect(resultado.tema).toBe('reservas');
    expect(resultado.texto).toMatch(/^Has recibido 6 reservas en FitSearch: 1 realizada, 2 confirmadas, 1 por confirmar, 1 no confirmada a tiempo y 1 cancelada\./);
    expect(resultado.texto).toMatch(/En los últimos 30 días recibiste 6 reservas \(6 más que los 30 días anteriores\) y no se canceló ninguna cita\./);
    expect(resultado.texto).not.toMatch(/Victoria|Bruno|Rodrigo|Ana/);
    expect(resultado.cifras[0]).toEqual({ etiqueta: 'Reservas recibidas', valor: 6, delta: 6, detalle: 'Últimos 30 días' });
    expect(resultado.cifras[2]).toMatchObject({ etiqueta: 'Canceladas', subirEsBueno: false });
    expect(resultado.graficos.map((g) => g.titulo)).toEqual(['Citas por semana', 'Reservas según su estado', 'Citas por lugar']);
    const semanas = resultado.graficos[0];
    expect(semanas.grupos).toHaveLength(8);
    expect(semanas.grupos.find((g) => g.actual)).toMatchObject({ clave: '2026-11-30', confirmadas: 1, pendientes: 1 });
  });

  test('días y horas, clientes y reseñas', async () => {
    conAgenda();
    const horarios = await graficosProfesional.graficos(30, 'horarios', AHORA);
    expect(horarios.cifras[0]).toMatchObject({ etiqueta: 'Día con más citas', valor: 'Miércoles', detalle: '2 citas' });
    const clientes = await graficosProfesional.graficos(30, 'clientes', AHORA);
    expect(clientes.texto).toMatch(/^Tienes 5 clientes en FitSearch/);
    expect(clientes.graficos.at(-1).filas[0]).toEqual({ etiqueta: 'Rodrigo Carcamo', valor: 2 });
    expect((await graficosProfesional.graficos(30, 'resenas', AHORA)).texto).toMatch(/^Aún no tienes reseñas\./);
    actividad.resenas.mockResolvedValue([{ puntaje: 5, fechaCreacion: new Date('2026-11-25T12:00:00Z') }, { puntaje: 4, fechaCreacion: new Date('2026-09-01T12:00:00Z') }]);
    const resenas = await graficosProfesional.graficos(30, 'resenas', AHORA);
    expect(resenas.texto).toMatch(/^Tu calificación promedio es 4,5 de 5 con 2 reseñas; llegó 1 en los últimos 30 días/);
    expect(await graficosProfesional.graficos(30, 'semana', AHORA)).toBeNull();
  });
});

describe('proveedor del asistente del profesional', () => {
  const llamada = (nombre, argumentos) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { role: 'assistant', content: null,
    tool_calls: [{ type: 'function', function: { name: nombre, arguments: argumentos } }] } }] }) });
  const conTexto = (texto) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { role: 'assistant', content: texto } }] }) });
  const preguntar = (texto) => proveedor.responder([{ remitente: 'usuario', contenido: texto }], [], { espacio: 'profesional', perfil: 'miércoles 2 de diciembre de 2026 (2026-12-02), 16:00 en Chile.' });

  test('ofrece consultar_agenda, mostrar_graficos e ir_a, con la fecha de hoy en las instrucciones', async () => {
    ia.apiKey = 'clave-de-prueba';
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(llamada('consultar_agenda', JSON.stringify({ tipo: 'proximas', cliente: 'victoria' })));
    expect(await preguntar('tengo citas con victoria')).toEqual({ agenda: { tipo: 'proximas', cliente: 'victoria' } });
    const cuerpo = JSON.parse(fetch.mock.calls[0][1].body);
    expect(cuerpo.tools.map((h) => h.function.name)).toEqual(['consultar_agenda', 'mostrar_graficos', 'ir_a']);
    expect(cuerpo.messages[0].content).toMatch(/Hoy: miércoles 2 de diciembre de 2026 \(2026-12-02\), 16:00 en Chile\./);
    expect(cuerpo.messages[0].content).toMatch(/usa la función consultar_agenda/);
  });

  test('un tema de gráficos desconocido muestra el resumen; argumentos mal formados, el panorama de la agenda', async () => {
    ia.apiKey = 'clave-de-prueba';
    jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(llamada('mostrar_graficos', JSON.stringify({ tema: 'semana' })))
      .mockResolvedValueOnce(llamada('consultar_agenda', '{mal'));
    expect(await preguntar('¿Cómo voy?')).toEqual({ graficos: 'resumen' });
    expect(await preguntar('mi agenda')).toEqual({ agenda: {} });
  });

  test('las preguntas que propone para seguir salen del texto y quedan como sugerencias', async () => {
    ia.apiKey = 'clave-de-prueba';
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(conTexto('Entra a Agenda › Reservas y toca Confirmar.\n\nSEGUIR: ¿Cómo cancelo una reserva? | «¿Cuál es mi próxima cita?»'));
    expect(await preguntar('¿Cómo confirmo una reserva?')).toEqual({
      contenido: 'Entra a Agenda › Reservas y toca Confirmar.', especialidad: null, gimnasios: false,
      sugerencias: ['¿Cómo cancelo una reserva?', '¿Cuál es mi próxima cita?'],
    });
    expect(proveedor.visibleParcial('Entra a Agenda.\nSEGUIR: ¿Cómo can')).toBe('Entra a Agenda.');
  });

  test('en modo de prueba: gráficos, agenda o ir a una sección, según lo que pide', async () => {
    expect(await preguntar('Muéstrame cómo van mis reservas')).toEqual({ graficos: 'reservas' });
    expect(await preguntar('Llévame a mis reservas')).toMatchObject({ destino: 'reservas' });
    expect(await preguntar('¿Cuál es mi próxima cita?')).toEqual({ agenda: { tipo: 'proximas', periodo: null, desde: null, hasta: null, cliente: null } });
  });
});
