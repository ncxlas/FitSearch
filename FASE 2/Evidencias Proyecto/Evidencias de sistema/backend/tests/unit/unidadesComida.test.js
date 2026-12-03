// SC-49 (feedback de usuaria, 27-11-2026): registrar comidas por unidad casera. Los gramos de la unidad salen de la medida
// propia de la persona, de la equivalencia del alimento o de la general, en ese orden. El acceso a datos se simula.
jest.mock('../../src/models/comida.model');
jest.mock('../../src/models/usuario.model');
jest.mock('../../src/models/planAlimentacion.model');
const modelo = require('../../src/models/comida.model');
const servicio = require('../../src/services/comida.service');

const AHORA = new Date('2026-11-27T15:00:00Z');
const ARROZ = { id: 17, nombre: 'Arroz blanco cocido', calorias: '130.0', proteinasG: '2.7', carbohidratosG: '28.2', grasasG: '0.3', activo: true };
const base = { fecha: '2026-11-27', momento: 'almuerzo', alimentoId: 17 };
beforeEach(() => {
  jest.resetAllMocks();
  modelo.obtenerAlimento.mockResolvedValue(ARROZ);
  modelo.equivalencias.mockResolvedValue([{ alimentoId: 17, unidad: 'plato', gramos: '200.0' }]);
  modelo.porcionesDe.mockResolvedValue([]);
  modelo.crear.mockImplementation(async (datos) => ({ id: 1, fechaCreacion: AHORA, ...datos, fecha: new Date(`${datos.fecha}T00:00:00Z`) }));
});

test('usa la equivalencia del alimento: 1,5 platos de arroz son 300 g y guarda cómo se anotó', async () => {
  const { registro } = await servicio.agregar(1, { ...base, unidad: 'plato', cantidad: 1.5 }, AHORA);
  expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({ gramos: 300, unidad: 'plato', cantidad: 1.5, calorias: 390 }));
  expect(registro).toMatchObject({ gramos: 300, unidad: 'plato', cantidad: 1.5 });
});

test('la medida propia de la persona tiene prioridad sobre la del alimento', async () => {
  modelo.porcionesDe.mockResolvedValue([{ alimentoId: 17, unidad: 'plato', gramos: '180.0' }]);
  await servicio.agregar(1, { ...base, unidad: 'plato', cantidad: 1 }, AHORA);
  expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({ gramos: 180 }));
  expect(modelo.porcionesDe).toHaveBeenCalledWith(1, [17]);
});

test('sin equivalencia del alimento rige la general (1 taza = 240 g)', async () => {
  await servicio.agregar(1, { ...base, unidad: 'taza', cantidad: 0.5 }, AHORA);
  expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({ gramos: 120, unidad: 'taza', cantidad: 0.5 }));
});

test('una medida ajustada se usa y, si la persona lo pide, se recuerda para ese alimento', async () => {
  await servicio.agregar(1, { ...base, unidad: 'plato', cantidad: 2, gramosPorUnidad: 150, recordar: true }, AHORA);
  expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({ gramos: 300 }));
  expect(modelo.guardarPorcion).toHaveBeenCalledWith(1, 17, 'plato', 150);
  modelo.guardarPorcion.mockClear();
  await servicio.agregar(1, { ...base, unidad: 'plato', cantidad: 1, gramosPorUnidad: 150 }, AHORA);
  expect(modelo.guardarPorcion).not.toHaveBeenCalled();
});

test('en gramos todo sigue como antes y no guarda unidad', async () => {
  await servicio.agregar(1, { ...base, gramos: 120 }, AHORA);
  await servicio.agregar(1, { ...base, unidad: 'g', gramos: 80 }, AHORA);
  expect(modelo.crear.mock.calls.map(([datos]) => [datos.gramos, datos.unidad])).toEqual([[120, null], [80, null]]);
});

test('rechaza un total fuera del rango de gramos', async () => {
  await expect(servicio.agregar(1, { ...base, unidad: 'litro', cantidad: 5 }, AHORA)).rejects.toMatchObject({ estado: 400, detalles: { cantidad: expect.stringContaining('5000 g') } });
  expect(modelo.crear).not.toHaveBeenCalled();
});

test('la búsqueda junta las medidas del catálogo y las propias de cada alimento', async () => {
  modelo.buscarAlimentos.mockResolvedValue([ARROZ]);
  modelo.porcionesDe.mockResolvedValue([{ alimentoId: 17, unidad: 'plato', gramos: '180.0' }, { alimentoId: 17, unidad: 'unidad', gramos: '90.0' }]);
  const { alimentos } = await servicio.buscarAlimentos('arroz', 1);
  expect(alimentos[0].medidas).toEqual({ plato: { gramos: 180, origen: 'propia' }, unidad: { gramos: 90, origen: 'propia' } });
});
