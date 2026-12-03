// Planes armados por el asistente del usuario (pedido del 03-12-2026): el asistente propone un plan de macronutrientes o
// de comidas bajo su respuesta y la persona lo guarda en Comidas con un botón, una sola vez. El acceso a datos se simula
// y el proveedor responde en modo simulado.
jest.mock('../../src/models/asistente.model');
jest.mock('../../src/models/comida.model');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const modelo = require('../../src/models/asistente.model');
const comidaModel = require('../../src/models/comida.model');
const proveedor = require('../../src/services/proveedorIa.service');
const planComida = require('../../src/services/planComida.service');
const planesPorChat = require('../../src/services/planesPorChat.service');
const ErrorHttp = require('../../src/utils/ErrorHttp');

const firmar = (rol) => jwt.sign({ rol }, process.env.JWT_SECRET, { subject: '1', expiresIn: '1h' });
const conSesion = (peticion, rol = 'usuario') => peticion.set('Authorization', `Bearer ${firmar(rol)}`);
const fecha = new Date('2026-12-03T15:00:00Z');
const conversacion = { id: 5, titulo: 'Planes', fijada: false, fechaInicio: fecha, fechaActualizacion: fecha };
const AVENA = { id: 16, nombre: 'Avena en hojuelas', sinonimos: 'avena', calorias: '389.0', proteinasG: '16.9', carbohidratosG: '66.3', grasasG: '6.9', activo: true };
const VISTA = { nombre: 'Minuta equilibrada', tipo: 'dia', nota: null, dias: [{ dia: 0, comidas: [] }], caloriasPromedio: 1500 };
const enviar = (mensaje, rol = 'usuario') => conSesion(request(app).post('/api/asistente/conversaciones/5/mensajes'), rol).send({ mensaje });
const guardarPlan = (id = 11, rol = 'usuario') => conSesion(request(app).post(`/api/asistente/mensajes/${id}/guardar-plan`), rol);

beforeEach(() => {
  jest.resetAllMocks();
  jest.restoreAllMocks();
  modelo.usoDelDia.mockResolvedValue(0);
  modelo.reservarUso.mockResolvedValue(true);
  modelo.liberarUso.mockResolvedValue({ count: 1 });
  modelo.enTransaccion.mockImplementation((trabajo) => trabajo('tx'));
  modelo.obtenerConversacion.mockResolvedValue({ ...conversacion, mensajes: [] });
  modelo.ultimosMensajes.mockResolvedValue([]);
  modelo.agregarMensajes.mockImplementation(async (id, mensajes) => mensajes.map((m, i) => ({ id: 10 + i, ...m })));
  // Del catálogo solo existe la avena: el resto del plan de ejemplo queda como notas.
  comidaModel.buscarAlimentos.mockImplementation(async (palabras) => (palabras.includes('avena') ? [AVENA] : []));
  jest.spyOn(planComida, 'normalizarPlan').mockImplementation(async (datos) => ({ ...datos, nota: datos.nota ?? null }));
  jest.spyOn(planesPorChat, 'vistaPlanComidas').mockResolvedValue(VISTA);
});

describe('proponer un plan', () => {
  test('un plan de macronutrientes queda bajo la respuesta, con el texto armado en el backend', async () => {
    const res = await enviar('Créame un plan de macros para volumen');
    expect(res.status).toBe(201);
    const respuesta = res.body.mensajes[1];
    expect(respuesta.planPropuesto).toEqual({
      tipo: 'plan_macros', plan: { nombre: 'Volumen', proteinas: 30, carbohidratos: 45, grasas: 25 }, guardadoEn: null,
    });
    expect(respuesta.contenido).toMatch(/^Te armé el plan de macronutrientes «Volumen»: 30 % de proteínas, 45 % de carbohidratos y 25 % de grasas\./);
    expect(modelo.agregarMensajes.mock.calls[0][1][1]).toMatchObject({ planPropuesto: { tipo: 'plan_macros' }, especialidad: null });
    // Proponer un plan usa un mensaje del límite diario, como cualquier otro.
    expect(modelo.reservarUso).toHaveBeenCalledTimes(1);
  });

  test('un plan de comidas busca cada alimento en el catálogo; el que no está queda como nota y la respuesta lo dice', async () => {
    const res = await enviar('Arma un plan de comidas para un día');
    expect(res.status).toBe(201);
    const datos = planComida.normalizarPlan.mock.calls[0][0];
    expect(datos).toMatchObject({ nombre: 'Minuta equilibrada', tipo: 'dia' });
    expect(datos.items[0]).toEqual({ dia: 0, momento: 'desayuno', alimentoId: 16, gramos: 50 });
    expect(datos.items[1]).toEqual({ dia: 0, momento: 'desayuno', nota: 'leche descremada (200 g)' });
    const respuesta = res.body.mensajes[1];
    expect(respuesta.planPropuesto).toEqual({ tipo: 'plan_comidas', plan: VISTA, guardadoEn: null });
    expect(respuesta.contenido).toMatch(/^Te armé el plan de comidas «Minuta equilibrada» para un día, con unas 1\.500 kcal en el día\./);
    expect(respuesta.contenido).toContain('no están en la tabla de alimentos de FitSearch: quedaron como nota.');
    // Se guarda el plan listo para crearlo y su vista para mostrarlo.
    expect(modelo.agregarMensajes.mock.calls[0][1][1].planPropuesto).toMatchObject({ tipo: 'plan_comidas', vista: VISTA, plan: { items: expect.any(Array) } });
  });

  test('si el modelo propone un plan que no cumple las reglas, la respuesta lo dice y no queda plan', async () => {
    jest.spyOn(proveedor, 'responder').mockResolvedValue({ planMacros: { nombre: 'Extremo', proteinas: 90, carbohidratos: 5, grasas: 5 } });
    const res = await enviar('Arma un plan de macros');
    expect(res.status).toBe(201);
    expect(res.body.mensajes[1].contenido).toMatch(/^No alcancé a armar ese plan/);
    expect(res.body.mensajes[1].planPropuesto).toBeNull();
    expect(modelo.agregarMensajes.mock.calls[0][1][1]).not.toHaveProperty('planPropuesto');
  });
});

describe('guardar el plan en Comidas', () => {
  const PLAN_COMIDAS = { nombre: 'Minuta equilibrada', tipo: 'dia', nota: null, items: [{ dia: 0, momento: 'desayuno', alimentoId: 16, gramos: 50 }] };
  const MACROS = { nombre: 'Volumen', proteinas: 30, carbohidratos: 45, grasas: 25 };
  const conPlan = (planPropuesto, planGuardadoEn = null) => ({ id: 11, remitente: 'asistente', contenido: 'Te armé…', planPropuesto, planGuardadoEn, fecha });

  test('guarda el plan de comidas con origen «asistente», una sola vez, y dice adónde llevar a la persona', async () => {
    modelo.mensajeDelAsistente
      .mockResolvedValueOnce(conPlan({ tipo: 'plan_comidas', plan: PLAN_COMIDAS, vista: VISTA }))
      .mockResolvedValueOnce(conPlan({ tipo: 'plan_comidas', plan: PLAN_COMIDAS, vista: VISTA }, fecha));
    modelo.reservarGuardadoPlan.mockResolvedValue({ count: 1 });
    const crear = jest.spyOn(planComida, 'crear').mockResolvedValue({ plan: { id: 3 } });
    const res = await guardarPlan();
    expect(res.status).toBe(200);
    expect(modelo.mensajeDelAsistente).toHaveBeenCalledWith(11, 1);
    expect(crear).toHaveBeenCalledWith(1, PLAN_COMIDAS, { origen: 'asistente' });
    expect(res.body.destino).toBe('planes-comida');
    expect(res.body.mensaje.planPropuesto).toEqual({ tipo: 'plan_comidas', plan: VISTA, guardadoEn: fecha.toISOString() });

    // La segunda vez ya está reservado: no se crea otra copia.
    modelo.mensajeDelAsistente.mockResolvedValueOnce(conPlan({ tipo: 'plan_comidas', plan: PLAN_COMIDAS, vista: VISTA }, fecha));
    modelo.reservarGuardadoPlan.mockResolvedValue({ count: 0 });
    const otra = await guardarPlan();
    expect(otra.status).toBe(409);
    expect(otra.body.error).toBe('Ya guardaste este plan');
    expect(crear).toHaveBeenCalledTimes(1);
  });

  test('el plan de macronutrientes va a Plan de macronutrientes', async () => {
    modelo.mensajeDelAsistente.mockResolvedValue(conPlan({ tipo: 'plan_macros', plan: MACROS }));
    modelo.reservarGuardadoPlan.mockResolvedValue({ count: 1 });
    const guardarMacros = jest.spyOn(planesPorChat, 'guardarMacros').mockResolvedValue({});
    const res = await guardarPlan();
    expect(res.status).toBe(200);
    expect(guardarMacros).toHaveBeenCalledWith(1, MACROS);
    expect(res.body.destino).toBe('plan');
  });

  test('si no se puede crear el plan, la reserva se deshace para poder reintentar', async () => {
    modelo.mensajeDelAsistente.mockResolvedValue(conPlan({ tipo: 'plan_comidas', plan: PLAN_COMIDAS, vista: VISTA }));
    modelo.reservarGuardadoPlan.mockResolvedValue({ count: 1 });
    jest.spyOn(planComida, 'crear').mockRejectedValue(new ErrorHttp(409, 'Puedes tener hasta 10 planes de comidas'));
    const res = await guardarPlan();
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Puedes tener hasta 10 planes de comidas');
    expect(modelo.liberarGuardadoPlan).toHaveBeenCalledWith(11);
  });

  test('una respuesta sin plan, ajena o inexistente da 404; un id inválido 400; solo el usuario guarda planes', async () => {
    modelo.mensajeDelAsistente.mockResolvedValueOnce(conPlan(null)).mockResolvedValueOnce(null);
    expect((await guardarPlan()).status).toBe(404);
    expect((await guardarPlan(99)).status).toBe(404);
    expect((await guardarPlan('abc')).status).toBe(400);
    expect((await guardarPlan(11, 'profesional')).status).toBe(403);
    expect(modelo.reservarGuardadoPlan).not.toHaveBeenCalled();
  });
});
