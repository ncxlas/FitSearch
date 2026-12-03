// El asistente responde preguntas por gimnasios concretos con los gimnasios reales de FitSearch (revisión del PO del
// 01-12-2026). El directorio se simula.
jest.mock('../../src/services/establecimiento.service');
const establecimientos = require('../../src/services/establecimiento.service');
const { responder } = require('../../src/services/busquedaGimnasios.service');

const TODOS = (abre, cierra) => Object.fromEntries(['lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map((d) => [d, { abre, cierra }]));
const gimnasio = (nombre, extra = {}) => ({
  nombre, direccion: 'La Marina 1827', comuna: 'San Antonio', tipo: 'Gimnasio', calificacionGoogle: 4.9, resenasGoogle: 16,
  horario: { ...TODOS('06:00', '22:00'), dom: null }, ...extra,
});
// Domingo 6 de diciembre de 2026 a las 12:00 en Chile.
const DOMINGO = new Date('2026-12-06T15:00:00Z');

afterEach(() => jest.resetAllMocks());

test('busca por comuna y día, y responde con el horario de ese día de cada gimnasio abierto', async () => {
  establecimientos.listar.mockResolvedValue({ establecimientos: [
    gimnasio('Gym body sport', { horario: { ...TODOS('06:00', '22:00'), dom: { abre: '10:00', cierra: '15:30' } } }),
    gimnasio('Olimpo Gimnasio'),
    gimnasio('Muaythai 365', { horario: { ...TODOS('06:00', '22:00'), dom: { todoElDia: true } }, calificacionGoogle: 3, resenasGoogle: 1 }),
  ] });
  const { texto, total } = await responder({ comuna: 'San Antonio', dia: 'dom' });
  expect(establecimientos.listar).toHaveBeenCalledWith({ comuna: 'San Antonio', q: '', orden: 'calificacion', pagina: 1, limite: 100 });
  expect(total).toBe(2);
  expect(texto).toBe('Encontré 2 gimnasios de FitSearch en San Antonio que abren el domingo:\n'
    + '- Gym body sport (La Marina 1827, San Antonio): el domingo de 10:00 a 15:30 · 4,9 estrellas en Google (16 reseñas)\n'
    + '- Muaythai 365 (La Marina 1827, San Antonio): el domingo abierto las 24 horas · 3 estrellas en Google (1 reseña)\n\n'
    + 'Los horarios son los que informa cada gimnasio en Google Maps: confírmalos antes de ir. Abajo puedes ver más gimnasios, su ficha y cómo llegar.');
});

test('«hoy» usa el día de Chile; el tipo se busca como texto y sin reseñas lo dice', async () => {
  establecimientos.listar.mockResolvedValue({ establecimientos: [gimnasio('Catedra boxing', { tipo: 'Escuela de boxeo', calificacionGoogle: null, resenasGoogle: 0, horario: null })] });
  const { texto } = await responder({ tipo: 'boxeo' });
  expect(establecimientos.listar).toHaveBeenCalledWith(expect.objectContaining({ comuna: '', q: 'boxeo' }));
  expect(texto).toMatch(/^Encontré 1 gimnasio de FitSearch de boxeo:\n- Catedra boxing \(La Marina 1827, San Antonio\): escuela de boxeo · sin reseñas en Google/);
  const hoy = await responder({ dia: 'hoy' }, DOMINGO);
  expect(hoy.texto).toMatch(/^No encontré gimnasios de FitSearch abiertos hoy\. Puede que algunos no informen su horario\./);
});

test('con más de cinco muestra los cinco mejor evaluados; sin resultados ofrece la tarjeta de abajo', async () => {
  establecimientos.listar.mockResolvedValue({ establecimientos: Array.from({ length: 7 }, (_, i) => gimnasio(`Gimnasio ${i + 1}`)) });
  const { texto, total } = await responder({ comuna: 'San Antonio' });
  expect(total).toBe(7);
  expect(texto).toMatch(/^Encontré 7 gimnasios de FitSearch en San Antonio\. Estos son los 5 mejor evaluados:/);
  expect(texto.match(/^- /gm)).toHaveLength(5);
  establecimientos.listar.mockResolvedValue({ establecimientos: [] });
  expect((await responder({ comuna: 'Valdivia' })).texto).toBe('No encontré gimnasios de FitSearch en Valdivia. Abajo puedes ver los gimnasios más cercanos a ti o los mejor evaluados, con su ficha y cómo llegar.');
});
