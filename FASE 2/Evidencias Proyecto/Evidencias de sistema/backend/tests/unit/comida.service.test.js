// Gestor de alimentación (FS-HU-09 y FS-HU-10): cálculo por gramos, objetivo diario, resumen del día y de la semana, y
// alimentos agregados desde el asistente. El acceso a datos se simula.
jest.mock('../../src/models/comida.model');
jest.mock('../../src/models/usuario.model');
jest.mock('../../src/models/planAlimentacion.model');
const modelo = require('../../src/models/comida.model');
const usuarioModel = require('../../src/models/usuario.model');
const planModelo = require('../../src/models/planAlimentacion.model');
const servicio = require('../../src/services/comida.service');

const POLLO = { id: 1, nombre: 'Pechuga de pollo cocida', sinonimos: 'pollo, pechuga, pollo a la plancha', calorias: '165.0', proteinasG: '31.0', carbohidratosG: '0.0', grasasG: '3.6', activo: true };
const TRUTRO = { id: 2, nombre: 'Trutro de pollo cocido, sin piel', sinonimos: 'trutro, muslo de pollo', calorias: '209.0', proteinasG: '25.9', carbohidratosG: '0.0', grasasG: '10.9', activo: true };
const ARROZ = { id: 17, nombre: 'Arroz blanco cocido', sinonimos: 'arroz', calorias: '130.0', proteinasG: '2.7', carbohidratosG: '28.2', grasasG: '0.3', activo: true };
// 26-10-2026 a las 13:00 en Chile (UTC-3 en horario de verano).
const AHORA = new Date('2026-10-26T16:00:00Z');
const registro = (extra = {}) => ({
  id: 7, fecha: new Date('2026-10-26T00:00:00Z'), momento: 'almuerzo', alimentoId: 1, descripcionAlimento: 'Pechuga de pollo cocida',
  gramos: '100.0', calorias: 165, proteinasG: '31.00', carbohidratosG: '0.00', grasasG: '3.60', origen: 'manual',
  fechaCreacion: new Date('2026-10-26T16:05:00Z'), ...extra,
});
const perfilCompleto = { pesoKg: '68.00', alturaCm: '175.00', edad: 30, sexo: 'masculino', actividadFisica: 'moderada', objetivoPrincipal: 'mantener_peso' };

beforeEach(() => {
  jest.resetAllMocks();
  usuarioModel.buscarPorIdConPerfil.mockResolvedValue({ id: 1, perfil: perfilCompleto });
  modelo.crear.mockImplementation(async ({ fecha, ...datos }) => registro({ id: 50, fecha: new Date(`${fecha}T00:00:00Z`), ...datos, fechaCreacion: AHORA }));
  modelo.caloriasPorMomento.mockResolvedValue([]);
});

test('calcula el aporte de una porción a partir del valor por 100 g', () => {
  expect(servicio.aporte(POLLO, 100)).toEqual({ calorias: 165, proteinasG: 31, carbohidratosG: 0, grasasG: 3.6 });
  expect(servicio.aporte(ARROZ, 150)).toEqual({ calorias: 195, proteinasG: 4.1, carbohidratosG: 42.3, grasasG: 0.5 });
});

test('elige el momento del día según la hora en Chile', () => {
  const momento = (iso) => servicio.momentoSegunHora(new Date(iso));
  expect(momento('2026-10-26T11:00:00Z')).toBe('desayuno');
  expect(momento('2026-10-26T14:00:00Z')).toBe('media_manana');
  expect(momento('2026-10-26T16:00:00Z')).toBe('almuerzo');
  expect(momento('2026-10-26T20:00:00Z')).toBe('merienda');
  expect(momento('2026-10-26T23:30:00Z')).toBe('cena');
  expect(momento('2026-10-26T05:00:00Z')).toBe('cena');
});

test('el objetivo diario sale del requerimiento calórico y del plan según la meta del perfil', async () => {
  // Mifflin-St Jeor: 10·68 + 6,25·175 − 5·30 + 5 = 1.628,75 kcal × 1,55 (moderada) = 2.525 kcal. «Mantener peso»: proteína
  // 1,4 g/kg (95 g, 15 %), grasas 30 % y carbohidratos el resto (11-11-2026; antes un reparto fijo de 30/45/25).
  expect(await servicio.objetivoDiario(1, '2026-10-26')).toEqual({
    calorias: 2525, proteinasG: 95, carbohidratosG: 347, grasasG: 84,
    plan: { tipo: 'meta', porcentajes: { proteinas: 15, carbohidratos: 55, grasas: 30 } },
    perfil: { objetivoPrincipal: 'Mantener peso', pesoKg: 68, alturaCm: 175, actividadFisica: 'Moderada' },
  });
  expect(planModelo.vigente).toHaveBeenCalledWith(1, '2026-10-26');
  // Con un plan personalizado que rige ese día, se usan sus porcentajes con las calorías de la meta.
  planModelo.vigente.mockResolvedValueOnce({ tipo: 'personalizado', desde: new Date('2026-10-20T00:00:00Z'), proteinasPct: 40, carbohidratosPct: 30, grasasPct: 30 });
  expect(await servicio.objetivoDiario(1, '2026-10-26')).toMatchObject({
    calorias: 2525, proteinasG: 253, carbohidratosG: 189, grasasG: 84, plan: { tipo: 'personalizado', porcentajes: { proteinas: 40, carbohidratos: 30, grasas: 30 } },
  });
  usuarioModel.buscarPorIdConPerfil.mockResolvedValue({ id: 1, perfil: { ...perfilCompleto, edad: null } });
  expect(await servicio.objetivoDiario(1)).toMatchObject({ calorias: null, proteinasG: null, carbohidratosG: null, grasasG: null });
});

test('el resumen del día agrupa por momento, suma el consumo y no acepta días futuros', async () => {
  modelo.delDia.mockResolvedValue([
    registro({ id: 1, momento: 'desayuno', descripcionAlimento: 'Avena', calorias: 389, proteinasG: '16.90', carbohidratosG: '66.30', grasasG: '6.90', fechaCreacion: new Date('2026-10-26T11:12:00Z') }),
    registro({ id: 2 }),
    registro({ id: 3, alimentoId: 17, descripcionAlimento: 'Arroz blanco cocido', gramos: '150.0', calorias: 195, proteinasG: '4.10', carbohidratosG: '42.30', grasasG: '0.50', origen: 'asistente' }),
  ]);
  const dia = await servicio.delDia(1, '2026-10-26', AHORA);
  expect(modelo.delDia).toHaveBeenCalledWith(1, '2026-10-26');
  expect(dia.consumo).toEqual({ calorias: 749, proteinasG: 52, carbohidratosG: 108.6, grasasG: 11 });
  expect(dia.objetivo.calorias).toBe(2525);
  expect(dia.momentos.map(({ momento, registros }) => [momento, registros.length])).toEqual([
    ['desayuno', 1], ['media_manana', 0], ['almuerzo', 2], ['merienda', 0], ['cena', 0],
  ]);
  expect(dia.momentos[0]).toMatchObject({ etiqueta: 'Desayuno', hora: '08:12', totales: { calorias: 389 } });
  expect(dia.momentos[2].registros[1]).toMatchObject({ nombre: 'Arroz blanco cocido', gramos: 150, origen: 'asistente', hora: '13:05' });
  await expect(servicio.delDia(1, '2026-10-27', AHORA)).rejects.toMatchObject({ estado: 400 });
});

test('el progreso semanal va de lunes a domingo, completa los días sin registros y marca los futuros', async () => {
  modelo.caloriasPorDia.mockResolvedValue([
    { fecha: new Date('2026-10-26T00:00:00Z'), _sum: { calorias: 1420 } },
    { fecha: new Date('2026-10-27T00:00:00Z'), _sum: { calorias: null } },
  ]);
  const semana = await servicio.semana(1, '2026-10-26', AHORA);
  expect(modelo.caloriasPorDia).toHaveBeenCalledWith(1, '2026-10-26', '2026-11-01');
  expect(semana).toMatchObject({ desde: '2026-10-26', hasta: '2026-11-01', objetivoCalorias: 2525 });
  expect(semana.dias).toHaveLength(7);
  expect(semana.dias[0]).toEqual({ fecha: '2026-10-26', calorias: 1420, futuro: false });
  expect(semana.dias[1]).toEqual({ fecha: '2026-10-27', calorias: 0, futuro: true });
  // Un domingo pertenece a la semana que empezó el lunes anterior.
  await servicio.semana(1, '2026-10-25', AHORA);
  expect(modelo.caloriasPorDia).toHaveBeenLastCalledWith(1, '2026-10-19', '2026-10-25');
});

const total = (fecha, calorias, proteinas, carbohidratos, grasas) => ({
  fecha: new Date(`${fecha}T00:00:00Z`), _sum: { calorias, proteinasG: proteinas, carbohidratosG: carbohidratos, grasasG: grasas },
});

test('las estadísticas de la semana traen cada día con sus macronutrientes y el promedio de los días con registros', async () => {
  modelo.totalesPorDia.mockResolvedValue([total('2026-10-19', 2000, '120.50', '250.00', '60.25'), total('2026-10-21', 1500, '80.00', '190.40', '50.00')]);
  const datos = await servicio.estadisticas(1, { periodo: 'semana', fecha: '2026-10-22' }, AHORA);
  expect(modelo.totalesPorDia).toHaveBeenCalledWith(1, '2026-10-19', '2026-10-25');
  expect(datos).toMatchObject({ periodo: 'semana', desde: '2026-10-19', hasta: '2026-10-25', hoy: '2026-10-26', diasConRegistros: 2 });
  expect(datos.objetivo).toEqual({ calorias: 2525, proteinasG: 95, carbohidratosG: 347, grasasG: 84, porcentajes: { proteinas: 15, carbohidratos: 55, grasas: 30 } });
  expect(datos.dias).toHaveLength(7);
  expect(datos.dias[0]).toEqual({ fecha: '2026-10-19', calorias: 2000, proteinasG: 120.5, carbohidratosG: 250, grasasG: 60.3, conRegistros: true, futuro: false });
  expect(datos.dias[1]).toEqual({ fecha: '2026-10-20', calorias: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0, conRegistros: false, futuro: false });
  // El día sin registros no cuenta: (2000 + 1500) / 2.
  expect(datos.promedio).toEqual({ calorias: 1750, proteinasG: 100.3, carbohidratosG: 220.2, grasasG: 55.2 });
});

test('las estadísticas del mes van del día 1 al último, marcan los días futuros y sin registros no hay promedio', async () => {
  modelo.totalesPorDia.mockResolvedValue([]);
  const octubre = await servicio.estadisticas(1, { periodo: 'mes', fecha: '2026-10-05' }, AHORA);
  expect(modelo.totalesPorDia).toHaveBeenCalledWith(1, '2026-10-01', '2026-10-31');
  expect(octubre.dias).toHaveLength(31);
  expect(octubre.dias[25]).toMatchObject({ fecha: '2026-10-26', futuro: false });
  expect(octubre.dias[26]).toMatchObject({ fecha: '2026-10-27', futuro: true });
  expect(octubre).toMatchObject({ diasConRegistros: 0, promedio: null });
  const febrero = await servicio.estadisticas(1, { periodo: 'mes', fecha: '2026-02-14' }, AHORA);
  expect(febrero).toMatchObject({ desde: '2026-02-01', hasta: '2026-02-28' });
  expect(febrero.dias).toHaveLength(28);
  await expect(servicio.estadisticas(1, { periodo: 'mes', fecha: '2026-10-27' }, AHORA)).rejects.toMatchObject({ estado: 400 });
});

test('sin perfil completo las estadísticas no tienen objetivo, pero sí los días y el promedio', async () => {
  usuarioModel.buscarPorIdConPerfil.mockResolvedValue({ id: 1, perfil: null });
  modelo.totalesPorDia.mockResolvedValue([total('2026-10-26', 900, '40.00', '100.00', '30.00')]);
  const datos = await servicio.estadisticas(1, { periodo: 'semana', fecha: '2026-10-26' }, AHORA);
  expect(datos.objetivo).toEqual({ calorias: null, proteinasG: null, carbohidratosG: null, grasasG: null, porcentajes: null });
  expect(datos.promedio).toEqual({ calorias: 900, proteinasG: 40, carbohidratosG: 100, grasasG: 30 });
  // Sin meta no se cuentan días cerca de ella.
  expect(datos.diasCerca).toBeNull();
});

test('compara con el período anterior, cuenta los días cerca de la meta y reparte las calorías por comida (11-11-2026)', async () => {
  modelo.totalesPorDia.mockImplementation(async (_usuario, desde) => (desde === '2026-10-19'
    ? [total('2026-10-19', 2500, '90.00', '340.00', '80.00'), total('2026-10-20', 2300, '85.00', '300.00', '75.00'), total('2026-10-21', 1800, '70.00', '240.00', '60.00')]
    : [total('2026-10-13', 2000, '80.00', '260.00', '70.00')]));
  modelo.caloriasPorMomento.mockResolvedValue([
    { momento: 'almuerzo', _sum: { calorias: 3300 } }, { momento: 'desayuno', _sum: { calorias: 1500 } }, { momento: 'cena', _sum: { calorias: 1800 } },
  ]);
  const datos = await servicio.estadisticas(1, { periodo: 'semana', fecha: '2026-10-22' }, AHORA);
  expect(modelo.totalesPorDia).toHaveBeenCalledWith(1, '2026-10-12', '2026-10-18');
  expect(modelo.caloriasPorMomento).toHaveBeenCalledWith(1, '2026-10-19', '2026-10-25');
  // Meta de 2.525 kcal con margen de ±10 %: 2.500 (99 %) y 2.300 (91 %) quedan cerca; 1.800 (71 %), no.
  expect(datos.diasCerca).toBe(2);
  expect(datos.anterior).toEqual({
    desde: '2026-10-12', hasta: '2026-10-18', diasConRegistros: 1, diasCompletos: 1, diasCerca: 0,
    promedio: { calorias: 2000, proteinasG: 80, carbohidratosG: 260, grasasG: 70 },
  });
  // 6.600 kcal en 3 días con registros: el almuerzo promedia 1.100 kcal por día y es la mitad del total.
  expect(datos.momentos).toEqual([
    { momento: 'desayuno', etiqueta: 'Desayuno', calorias: 500, porcentaje: 23 },
    { momento: 'media_manana', etiqueta: 'Media mañana', calorias: 0, porcentaje: 0 },
    { momento: 'almuerzo', etiqueta: 'Almuerzo', calorias: 1100, porcentaje: 50 },
    { momento: 'merienda', etiqueta: 'Merienda', calorias: 0, porcentaje: 0 },
    { momento: 'cena', etiqueta: 'Cena', calorias: 600, porcentaje: 27 },
  ]);
  // Hoy (26-10) aún no termina: cuenta como día con registros, pero no para el promedio ni para la meta.
  modelo.totalesPorDia.mockResolvedValue([total('2026-10-25', 2500, '90.00', '340.00', '80.00'), total('2026-10-26', 800, '30.00', '100.00', '20.00')]);
  const octubre = await servicio.estadisticas(1, { periodo: 'mes', fecha: '2026-10-26' }, AHORA);
  expect(octubre).toMatchObject({ diasConRegistros: 2, diasCompletos: 1, diasCerca: 1, promedio: { calorias: 2500 } });
  // En el mes, el período anterior es el mes completo previo.
  await servicio.estadisticas(1, { periodo: 'mes', fecha: '2026-03-10' }, AHORA);
  expect(modelo.totalesPorDia).toHaveBeenCalledWith(1, '2026-02-01', '2026-02-28');
});

test('agregar calcula y guarda el aporte con el nombre del catálogo; un alimento inexistente responde 404', async () => {
  modelo.obtenerAlimento.mockResolvedValueOnce(ARROZ).mockResolvedValueOnce(null).mockResolvedValueOnce({ ...ARROZ, activo: false });
  const { registro: guardado } = await servicio.agregar(1, { fecha: '2026-10-26', momento: 'almuerzo', alimentoId: 17, gramos: 150 }, AHORA);
  expect(modelo.crear).toHaveBeenCalledWith({
    usuarioId: 1, fecha: '2026-10-26', momento: 'almuerzo', alimentoId: 17, descripcionAlimento: 'Arroz blanco cocido', gramos: 150, origen: 'manual',
    unidad: null, cantidad: null, calorias: 195, proteinasG: 4.1, carbohidratosG: 42.3, grasasG: 0.5,
  });
  expect(guardado).toMatchObject({ id: 50, nombre: 'Arroz blanco cocido', gramos: 150, calorias: 195 });
  await expect(servicio.agregar(1, { fecha: '2026-10-26', momento: 'almuerzo', alimentoId: 99, gramos: 10 }, AHORA)).rejects.toMatchObject({ estado: 404 });
  // FS-HU-30: el administrador lo desactivó; sus registros anteriores se conservan, pero no se registra de nuevo.
  await expect(servicio.agregar(1, { fecha: '2026-10-26', momento: 'almuerzo', alimentoId: 17, gramos: 10 }, AHORA)).rejects.toMatchObject({ estado: 404 });
  expect(modelo.crear).toHaveBeenCalledTimes(1);
});

test('cambiar los gramos recalcula con el catálogo, o escala lo guardado si el alimento ya no existe', async () => {
  modelo.obtener.mockResolvedValue(registro());
  modelo.obtenerAlimento.mockResolvedValueOnce(POLLO);
  modelo.actualizar.mockImplementation(async (id, datos) => registro({ ...datos, gramos: String(datos.gramos ?? 100) }));
  await servicio.actualizar(1, 7, { gramos: 200 });
  expect(modelo.actualizar).toHaveBeenLastCalledWith(7, { gramos: 200, unidad: null, cantidad: null, calorias: 330, proteinasG: 62, carbohidratosG: 0, grasasG: 7.2 });

  modelo.obtener.mockResolvedValue(registro({ alimentoId: null }));
  await servicio.actualizar(1, 7, { gramos: 50, momento: 'cena' });
  expect(modelo.actualizar).toHaveBeenLastCalledWith(7, { momento: 'cena', gramos: 50, unidad: null, cantidad: null, calorias: 83, proteinasG: 15.5, carbohidratosG: 0, grasasG: 1.8 });

  modelo.obtener.mockResolvedValue(null);
  await expect(servicio.actualizar(1, 99, { gramos: 10 })).rejects.toMatchObject({ estado: 404 });
});

test('busca alimentos por palabras sin las palabras vacías', async () => {
  modelo.buscarAlimentos.mockResolvedValue([POLLO]);
  modelo.equivalencias.mockResolvedValue([]);
  expect(await servicio.buscarAlimentos('pechuga de pollo')).toEqual({
    alimentos: [{ id: 1, nombre: 'Pechuga de pollo cocida', calorias: 165, proteinasG: 31, carbohidratosG: 0, grasasG: 3.6, medidas: {} }],
  });
  expect(modelo.buscarAlimentos).toHaveBeenCalledWith(['pechuga', 'pollo'], 12);
  expect(await servicio.buscarAlimentos('de la')).toEqual({ alimentos: [] });
});

test('un texto libre se resuelve primero por nombre o sinónimo exacto y si no, por el nombre más corto', async () => {
  modelo.buscarAlimentos.mockResolvedValue([TRUTRO, POLLO]);
  expect((await servicio.resolverAlimento('Pollo')).id).toBe(1);
  expect((await servicio.resolverAlimento('muslo de pollo')).id).toBe(2);
  modelo.buscarAlimentos.mockResolvedValue([TRUTRO, POLLO]);
  expect((await servicio.resolverAlimento('pollo cocido')).id).toBe(1);
  modelo.buscarAlimentos.mockResolvedValue([]);
  expect(await servicio.resolverAlimento('unicornio')).toBeNull();
});

describe('alimentos pedidos en el chat (FS-HU-09)', () => {
  test('se preparan para hoy en Chile, en el momento indicado o según la hora, sin guardar nada', async () => {
    modelo.buscarAlimentos.mockImplementation(async ([palabra]) => (palabra === 'pollo' ? [POLLO] : palabra === 'arroz' ? [ARROZ] : []));
    const resultado = await servicio.prepararDesdeAsistente({ alimentos: [{ nombre: 'pollo', gramos: 100 }, { nombre: 'arroz', gramos: 150 }] }, AHORA);
    expect(resultado).toMatchObject({
      momento: 'almuerzo',
      noEncontrados: [],
      agregados: [
        { nombre: 'Pechuga de pollo cocida', gramos: 100, calorias: 165, momento: 'almuerzo' },
        { nombre: 'Arroz blanco cocido', gramos: 150, calorias: 195, momento: 'almuerzo' },
      ],
    });
    expect(modelo.crear).not.toHaveBeenCalled();
    expect(servicio.textoAgregados(resultado)).toBe('Listo, agregué a tu almuerzo de hoy: 100 g de pechuga de pollo cocida (165 kcal) y '
      + '150 g de arroz blanco cocido (195 kcal). En total suman 360 kcal.\nPuedes revisarlo o cambiar los gramos en Comidas.');

    const cena = await servicio.prepararDesdeAsistente({ alimentos: [{ nombre: 'pollo', gramos: 120.04 }], momento: 'cena' }, AHORA);
    expect(cena.agregados[0]).toMatchObject({ momento: 'cena', gramos: 120 });
  });

  test('lo preparado se guarda con la transacción recibida, con origen asistente, y devuelve los ids', async () => {
    modelo.buscarAlimentos.mockImplementation(async ([palabra]) => (palabra === 'pollo' ? [POLLO] : palabra === 'arroz' ? [ARROZ] : []));
    const pedido = await servicio.prepararDesdeAsistente({ alimentos: [{ nombre: 'pollo', gramos: 100 }, { nombre: 'arroz', gramos: 150 }] }, AHORA);
    let id = 49;
    modelo.crear.mockImplementation(async (datos) => ({ id: (id += 1), ...datos }));
    expect(await servicio.guardarDesdeAsistente(1, pedido, 'tx')).toEqual([
      { id: 50, nombre: 'Pechuga de pollo cocida', gramos: 100, calorias: 165, momento: 'almuerzo' },
      { id: 51, nombre: 'Arroz blanco cocido', gramos: 150, calorias: 195, momento: 'almuerzo' },
    ]);
    expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({
      usuarioId: 1, fecha: '2026-10-26', momento: 'almuerzo', origen: 'asistente', alimentoId: 1, gramos: 100, calorias: 165,
    }), 'tx');
  });

  test('lo que no está en el catálogo o tiene gramos inválidos no se agrega y se informa', async () => {
    modelo.buscarAlimentos.mockImplementation(async ([palabra]) => (palabra === 'pollo' ? [POLLO] : []));
    const resultado = await servicio.prepararDesdeAsistente({
      alimentos: [{ nombre: 'unicornio', gramos: 100 }, { nombre: 'pollo', gramos: 0 }, { nombre: 'pollo', gramos: 'mucho' }, { gramos: 10 }, null],
    }, AHORA);
    expect(resultado.agregados).toEqual([]);
    expect(resultado.noEncontrados).toEqual(['unicornio', 'pollo', 'pollo']);
    expect(modelo.crear).not.toHaveBeenCalled();
    expect(servicio.textoAgregados(resultado)).toMatch(/^No encontré «unicornio», «pollo» y «pollo» en la tabla de alimentos de FitSearch/);
    expect(servicio.textoAgregados({ agregados: [], noEncontrados: [], momento: 'cena' })).toMatch(/^No entendí qué alimento/);
  });

  test('no agrega más alimentos de los permitidos por mensaje', async () => {
    modelo.buscarAlimentos.mockResolvedValue([POLLO]);
    const alimentos = Array.from({ length: 12 }, () => ({ nombre: 'pollo', gramos: 10 }));
    const { agregados } = await servicio.prepararDesdeAsistente({ alimentos }, AHORA);
    expect(agregados).toHaveLength(8);
  });
});
