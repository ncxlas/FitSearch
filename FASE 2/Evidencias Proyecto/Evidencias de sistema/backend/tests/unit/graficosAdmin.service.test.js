// Gráficos del asistente del administrador (revisión del PO del 02-12-2026). Las estadísticas se simulan.
jest.mock('../../src/services/estadisticasAdmin.service');
jest.mock('../../src/services/opinionesAsistente.service');
const estadisticas = require('../../src/services/estadisticasAdmin.service');
const { opiniones } = require('../../src/services/opinionesAsistente.service');
const { graficos, comparacion } = require('../../src/services/graficosAdmin.service');
const { temaPedido } = require('../../src/utils/graficosPedidos');

const dia = (fecha, extra = {}) => ({ fecha, cuentas: 0, reservas: 0, resenas: 0, preguntas: 0, ...extra });
const NOVIEMBRE = Array.from({ length: 11 }, (_, i) => dia(`2026-11-${String(19 + i)}`));
const TABLERO = {
  hoy: '2026-12-02',
  cifras: { cuentas: { actual: 4, anterior: 1 }, reservas: { actual: 2, anterior: 5 }, resenas: { actual: 1, anterior: 1 }, preguntas: { actual: 9, anterior: 3 } },
  actividad: [...NOVIEMBRE, dia('2026-11-30', { reservas: 3, cuentas: 1 }), dia('2026-12-01'), dia('2026-12-02', { preguntas: 4 })],
  cola: { total: 2, masAntiguaDias: 5 },
};
const grupo = (clave, hasta, extra) => ({ clave, desde: clave, hasta, ...extra });

beforeEach(() => {
  estadisticas.dashboard.mockResolvedValue(TABLERO);
});
afterEach(() => jest.resetAllMocks());

test('la semana compara con los 7 días anteriores, nombra el día con más actividad y las verificaciones por revisar', async () => {
  const g = await graficos('semana', new Date('2026-12-02T15:00:00Z'));
  expect(g.titulo).toBe('Así va la semana');
  expect(g.cifras.map((c) => [c.etiqueta, c.valor, c.delta])).toEqual([
    ['Cuentas nuevas', 4, 3], ['Reservas', 2, -3], ['Reseñas', 1, 0], ['Preguntas a los asistentes', 9, 6],
  ]);
  const [columnas, linea] = g.graficos;
  expect(columnas.grupos).toHaveLength(7);
  expect(columnas.grupos.at(-1)).toMatchObject({ clave: '2026-12-02', etiqueta: '2 dic', titulo: 'miércoles 2 de diciembre', actual: true });
  expect(linea.puntos.at(-1)).toMatchObject({ valor: 4 });
  expect(g.texto).toContain('4 cuentas nuevas (3 más que los 7 días anteriores)');
  expect(g.texto).toContain('2 reservas (3 menos que los 7 días anteriores)');
  expect(g.texto).toContain('El día con más actividad fue el lunes 30 de noviembre, con 4 registros.');
  expect(g.texto).toContain('Tienes 2 verificaciones por revisar; la más antigua espera 5 días.');
  expect(JSON.stringify(g)).not.toMatch(/correo|usuarioId/);
});

test('las opiniones del asistente dicen si mejora y el motivo más común, sin contar las que no traen motivo', async () => {
  opiniones.mockResolvedValue({
    resumen: { respuestas: 40, valoradas: 10, utiles: 8, noUtiles: 2, porcentajeUtil: 80, tasaValoracion: 25 },
    porEspacio: [
      { espacio: 'usuario', etiqueta: 'Asistente del usuario', valoradas: 6, porcentajeUtil: 100 },
      { espacio: 'profesional', etiqueta: 'Asistente del profesional', valoradas: 4, porcentajeUtil: 50 },
    ],
    porMotivo: [{ motivo: 'sin_motivo', etiqueta: 'Sin motivo', cantidad: 1 }, { motivo: 'confusa', etiqueta: 'Es confusa', cantidad: 1 }],
    porGrupo: [grupo('2026-11-23', '2026-11-29', { utiles: 1, noUtiles: 1 }), grupo('2026-11-30', '2026-12-02', { utiles: 7, noUtiles: 1 })],
    usoPorGrupo: [
      grupo('2026-11-23', '2026-11-29', { usuario: 5, profesional: 1, administrador: 0 }),
      grupo('2026-11-30', '2026-12-02', { usuario: 9, profesional: 2, administrador: 3 }),
    ],
  });
  const g = await graficos('asistente');
  expect(g.texto).toContain('el 80 % fue útil');
  expect(g.texto).toContain('Va mejorando: la última semana con opiniones tuvo 88 % de respuestas útiles, frente a 50 % la anterior.');
  expect(g.texto).toContain('El que más conviene revisar es el asistente del profesional (50 % útil).');
  expect(g.texto).toContain('«Es confusa»');
  expect(g.graficos.map((x) => x.titulo)).toEqual(['Valoraciones por semana', 'Preguntas a cada asistente por semana', 'Por qué no sirvieron']);
  expect(g.graficos[0].grupos[0]).toMatchObject({ etiqueta: '23 nov', titulo: 'Semana del 23 de noviembre', actual: false });
});

test('los temas de los reportes usan los últimos 30 días; un tema desconocido no devuelve nada', async () => {
  estadisticas.reportes.mockResolvedValue({
    demanda: {
      grupos: [grupo('2026-11-30', '2026-12-02', { confirmada: 2, pendiente: 1, cancelada: 1 })], reservas: 4, reservasAnterior: 4, canceladas: 1, tasaCancelacion: 25,
      porEspecialidad: [{ etiqueta: 'Nutrición', valor: 3 }], profesionalesConReservas: 0, verificados: 1,
    },
  });
  const g = await graficos('reservas');
  expect(g.texto).toBe('En los últimos 30 días hubo 4 reservas (igual que los 30 días anteriores); 1 se canceló (25 %). '
    + 'La especialidad más pedida es Nutrición, con 3 reservas. El único profesional verificado aún no recibe reservas.');
  expect(g.graficos.map((x) => x.tipo)).toEqual(['columnas', 'barras']);
  expect(await graficos('otra cosa')).toBeNull();
  expect(estadisticas.reportes).toHaveBeenCalledWith(30, expect.any(Date));
});

test('comparación y temas pedidos', () => {
  expect(comparacion(5, 2, 'la semana anterior')).toBe('3 más que la semana anterior');
  expect(comparacion(2, 2, 'la semana anterior')).toBe('igual que la semana anterior');
  expect(temaPedido('¿Cómo va la semana?')).toBe('semana');
  expect(temaPedido('¿Cómo van las reservas?')).toBe('reservas');
  expect(temaPedido('Muéstrame un gráfico de los usuarios')).toBe('cuentas');
  expect(temaPedido('¿Está mejorando el asistente?')).toBe('asistente');
  expect(temaPedido('resumen de gimnasios')).toBe('gimnasios');
  expect(temaPedido('¿Cómo estás?')).toBeNull();
  expect(temaPedido('Llévame a usuarios')).toBeNull();
});
