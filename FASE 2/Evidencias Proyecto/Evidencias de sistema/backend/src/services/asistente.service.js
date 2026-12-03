// Asistente IA del usuario (FS-HU-07, DAS D33): conversaciones con historial propio, límite diario de mensajes y
// tolerancia a fallos del proveedor (QS2). Si el proveedor falla, no se guarda nada y la persona puede reintentar.
// FS-HU-08 (D34): cada respuesta guarda la especialidad recomendada (o null) para mostrarla al reabrir la conversación.
// Solo se recomiendan especialidades activas del catálogo (FS-HU-30).
// FS-HU-09: si la persona pide agregar alimentos, se registran en sus comidas y la respuesta guarda lo agregado.
// SC-47: la recomendación guarda cómo quiere atenderse la persona y el orden de los profesionales que muestra la tarjeta;
// «¿Cómo voy hoy?» guarda el resumen del día; cada respuesta se puede valorar, y puede llegar en vivo (alTexto).
// Pedido del 03-12-2026: el asistente del usuario arma planes de macronutrientes y de comidas, que la persona guarda en
// Comidas con un botón (planesAsistente.service).
const { asistente: reglas } = require('../../../shared/reglas.json');
const { ia } = require('../config/env');
const modelo = require('../models/asistente.model');
const proveedor = require('./proveedorIa.service');
const comidas = require('./comida.service');
const planesAsistente = require('./planesAsistente.service');
const resumenDia = require('./resumenDia.service');
const perfilAsistente = require('./perfilAsistente.service');
const busquedaGimnasios = require('./busquedaGimnasios.service');
const graficosAdmin = require('./graficosAdmin.service');
const { temaPedido } = require('../utils/graficosPedidos');
const agendaAsistente = require('./resumenAgenda.service');
const graficosProfesional = require('./graficosProfesional.service');
const { consultaAgendaDeTexto, temaGraficosProfesional } = require('../utils/agendaPedida');
const contextoPlataforma = require('./contextoAdministrador.service');
const especialidades = require('../models/especialidad.model');
const { atencionPedida, pideGimnasios } = require('../utils/atencionPedida');
const { fechaEnChile, horaEnChile } = require('../utils/fechaChile');
const ErrorHttp = require('../utils/ErrorHttp');

const noEncontrada = () => new ErrorHttp(404, 'No encontramos esta conversación');

async function restantesHoy(usuarioId, ahora = new Date()) {
  const enviados = await modelo.usoDelDia(usuarioId, fechaEnChile(ahora));
  return Math.max(ia.mensajesPorDia - enviados, 0);
}

// El mensaje se reserva antes de llamar al proveedor y la reserva es atómica, así que varias solicitudes simultáneas no
// pueden pasarse del límite. Si el proveedor o el guardado fallan, el cupo se devuelve y la persona puede reintentar.
async function conCupo(usuarioId, ahora, responderYGuardar) {
  const dia = fechaEnChile(ahora);
  if (!(await modelo.reservarUso(usuarioId, dia, ia.mensajesPorDia))) {
    throw new ErrorHttp(429, `Llegaste al límite de ${ia.mensajesPorDia} mensajes de hoy. Vuelve a conversar mañana.`);
  }
  try {
    return await responderYGuardar();
  } catch (error) {
    try {
      await modelo.liberarUso(usuarioId, dia);
    } catch {
      // Si tampoco se puede devolver el cupo, la persona debe ver el error original, no este.
    }
    throw error;
  }
}

const mensaje = ({
  id, remitente, contenido, especialidad = null, comidasAgregadas = null, modalidad = null, criterio = null, resumenDia: resumen = null,
  gimnasios = false, destino = null, graficos = null, sugerencias = null, planPropuesto = null, planGuardadoEn = null, valoracion = null, motivoValoracion = null,
  comentarioValoracion = null, fecha,
}) => ({
  id, remitente, contenido, especialidad, comidasAgregadas, modalidad, criterio, resumenDia: resumen, gimnasios, destino, graficos, sugerencias,
  planPropuesto: planesAsistente.formatear(planPropuesto, planGuardadoEn), valoracion, motivoValoracion, comentarioValoracion, fecha,
});
// Revisión del PO del 02-12-2026: cada cuenta tiene su asistente (usuario, profesional o administrador).
const espacioDe = (rol) => (['profesional', 'administrador'].includes(rol) ? rol : 'usuario');

// Respuesta del asistente, pedida fuera de cualquier transacción. Si la persona pidió agregar alimentos (FS-HU-09), se
// buscan en el catálogo sin guardarlos todavía y el backend arma el texto con lo que se agregará, sin una segunda
// consulta al proveedor; la red de seguridad se aplica igual. Con alTexto, la respuesta llega en vivo (SC-47).
// Asistente del profesional (revisión del PO del 01-12-2026): sus propias instrucciones y su agenda, sin perfil de salud,
// recomendaciones ni comidas. «¿Qué tengo hoy?» se responde con su agenda real, armada por el backend.
// Revisión del PO del 02-12-2026: el modelo recibe la fecha de hoy y elige qué consultar (consultar_agenda) o qué gráficos
// mostrar (mostrar_graficos); FitSearch responde con los datos exactos y propone cómo seguir (sugerencias). Si el modelo
// contestó con texto una pregunta corta y clara sobre su agenda o sus cifras, igual responde FitSearch, para no inventar.
// Si la agenda o las cifras no se pueden leer, la respuesta lo dice y la conversación sigue (nunca un error).
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function hoyEnPalabras(ahora) {
  const fecha = fechaEnChile(ahora);
  const dia = new Date(`${fecha}T00:00:00Z`);
  return `${DIAS[dia.getUTCDay()]} ${dia.getUTCDate()} de ${MESES[dia.getUTCMonth()]} de ${dia.getUTCFullYear()} (${fecha}), ${horaEnChile(ahora)} en Chile.`;
}
const PREGUNTA_GRAFICOS = {
  resumen: 'Muéstrame cómo voy este mes', reservas: 'Muéstrame cómo van mis reservas', clientes: 'Muéstrame cómo van mis clientes',
  resenas: 'Muéstrame un gráfico de mis reseñas', horarios: '¿Qué días y horas me piden más?',
};
const sugerenciasGraficos = (tema) => [...Object.entries(PREGUNTA_GRAFICOS).filter(([clave]) => clave !== tema).slice(0, 2).map(([, pregunta]) => pregunta), '¿Cuál es mi próxima cita?'];
const PREGUNTA_CORTA = 120;

async function responderProfesional(usuarioId, mensajes, ahora, alTexto) {
  const opciones = { espacio: 'profesional', perfil: hoyEnPalabras(ahora) };
  const respuesta = alTexto ? await proveedor.responderEnVivo(mensajes, [], alTexto, opciones) : await proveedor.responder(mensajes, [], opciones);
  const ultimo = mensajes.at(-1).contenido;
  const sinAccion = !respuesta.agenda && !respuesta.graficos && !respuesta.destino && ultimo.length <= PREGUNTA_CORTA;
  const tema = respuesta.graficos ?? (sinAccion ? temaGraficosProfesional(ultimo) : null);
  const consulta = respuesta.agenda ?? (sinAccion && !tema ? consultaAgendaDeTexto(ultimo, fechaEnChile(ahora)) : null);
  let { contenido } = respuesta;
  let graficos = null;
  let sugerencias = respuesta.sugerencias ?? null;
  if (tema) {
    graficos = await graficosProfesional.graficos(usuarioId, tema, ahora).catch(() => null);
    contenido = proveedor.agregarAvisos(ultimo, graficos?.texto ?? 'No pude calcular tus cifras en este momento. Intenta de nuevo en unos minutos o revisa tus Reportes.');
    sugerencias = graficos ? sugerenciasGraficos(tema) : ['Llévame a Reportes', '¿Cuál es mi próxima cita?'];
  } else if (consulta) {
    const agenda = await agendaAsistente.consultarAgenda(usuarioId, consulta, ahora).catch(() => null);
    contenido = proveedor.agregarAvisos(ultimo, agenda?.texto ?? 'No pude leer tu agenda en este momento. Intenta de nuevo en unos minutos o revísala en Agenda › Reservas.');
    sugerencias = agenda?.sugerencias ?? ['Llévame a mis reservas'];
  }
  return {
    respuesta: {
      remitente: 'asistente', contenido, especialidad: null, destino: respuesta.destino ?? null, graficos, sugerencias: sugerencias?.length ? sugerencias : null, fecha: new Date(),
    },
    comidasPedidas: null,
  };
}

// Asistente del administrador (revisión del PO del 02-12-2026): responde con las cifras de la plataforma, que se calculan
// en cada pregunta (solo cifras agregadas), y lo lleva a la sección del panel que pida.
async function responderAdministrador(mensajes, ahora, alTexto) {
  const contexto = await contextoPlataforma.contextoAdministrador(ahora).catch(() => null);
  const opciones = { perfil: contexto, espacio: 'administrador' };
  const respuesta = alTexto ? await proveedor.responderEnVivo(mensajes, [], alTexto, opciones) : await proveedor.responder(mensajes, [], opciones);
  // Revisión del PO del 02-12-2026: con mostrar_graficos, gráficos y un comentario armado con las mismas cifras. Si el
  // modelo respondió con texto a una pregunta como «¿cómo va la semana?», su texto queda y se agregan los gráficos.
  const ultimo = mensajes.at(-1).contenido;
  const tema = respuesta.graficos ?? (respuesta.destino ? null : temaPedido(ultimo));
  const graficos = tema ? await graficosAdmin.graficos(tema, ahora).catch(() => null) : null;
  const contenido = respuesta.graficos
    ? proveedor.agregarAvisos(ultimo, graficos?.texto ?? 'No pude calcular las cifras en este momento. Intenta de nuevo en unos minutos o revisa tus Reportes.')
    : respuesta.contenido;
  return {
    respuesta: { remitente: 'asistente', contenido, especialidad: null, destino: respuesta.destino ?? null, graficos, fecha: new Date() },
    comidasPedidas: null,
  };
}

async function responder(usuarioId, mensajes, ahora, alTexto, rol = 'usuario') {
  if (rol === 'profesional') return responderProfesional(usuarioId, mensajes, ahora, alTexto);
  if (rol === 'administrador') return responderAdministrador(mensajes, ahora, alTexto);
  // SC-47: con el permiso de la persona, el proveedor recibe un resumen de su perfil, sin datos que la identifiquen.
  const [activas, perfil] = await Promise.all([especialidades.nombresActivos(), perfilAsistente.contextoPermitido(usuarioId, ahora)]);
  const opciones = perfil ? { perfil } : {};
  const respuesta = alTexto
    ? await proveedor.responderEnVivo(mensajes, activas, alTexto, opciones)
    : await proveedor.responder(mensajes, activas, opciones);
  const ultimo = mensajes.at(-1).contenido;
  if (respuesta.resumen) {
    const resumen = await resumenDia.resumenDelDia(usuarioId, ahora);
    const contenido = proveedor.agregarAvisos(ultimo, resumenDia.textoResumen(resumen));
    return { respuesta: { remitente: 'asistente', contenido, especialidad: null, resumenDia: resumen, fecha: new Date() }, comidasPedidas: null };
  }
  // Pedido del 03-12-2026: un plan de macronutrientes o de comidas armado por el modelo. Se valida como los planes que arma
  // la persona; el texto lo arma el backend y el plan queda bajo la respuesta, listo para guardarlo en Comidas.
  if (respuesta.planMacros || respuesta.planComidas) {
    const propuesta = respuesta.planMacros ? planesAsistente.prepararMacros(respuesta.planMacros) : await planesAsistente.prepararComidas(respuesta.planComidas);
    const contenido = proveedor.agregarAvisos(ultimo, planesAsistente.textoPropuesta(propuesta));
    // Un campo JSON de Prisma no acepta null directo: sin plan, el campo no se envía.
    const plan = propuesta ? { planPropuesto: { tipo: propuesta.tipo, plan: propuesta.plan, ...(propuesta.vista && { vista: propuesta.vista }) } } : {};
    return { respuesta: { remitente: 'asistente', contenido, especialidad: null, ...plan, fecha: new Date() }, comidasPedidas: null };
  }
  // Revisión del PO del 01-12-2026: preguntas por gimnasios concretos, respondidas con los gimnasios reales de FitSearch.
  if (respuesta.busquedaGimnasios) {
    const { texto } = await busquedaGimnasios.responder(respuesta.busquedaGimnasios, ahora);
    const contenido = proveedor.agregarAvisos(ultimo, texto);
    return { respuesta: { remitente: 'asistente', contenido, especialidad: null, gimnasios: true, fecha: new Date() }, comidasPedidas: null };
  }
  if (respuesta.pedido) {
    const comidasPedidas = await comidas.prepararDesdeAsistente(respuesta.pedido, ahora);
    const contenido = proveedor.agregarAvisos(ultimo, comidas.textoAgregados(comidasPedidas));
    return { respuesta: { remitente: 'asistente', contenido, especialidad: null, fecha: new Date() }, comidasPedidas };
  }
  // SC-47: con una recomendación, cómo quiere atenderse y qué orden prefiere, según lo que escribió.
  const textos = mensajes.filter((m) => m.remitente === 'usuario').map((m) => m.contenido).reverse();
  const atencion = respuesta.especialidad ? atencionPedida(textos) : { modalidad: null, criterio: null };
  // Revisión del PO del 01-12-2026: gimnasios reales bajo la respuesta si el modelo lo marcó o si la persona lo pidió.
  const gimnasios = Boolean(respuesta.gimnasios) || pideGimnasios(ultimo);
  return {
    respuesta: {
      remitente: 'asistente', contenido: respuesta.contenido, especialidad: respuesta.especialidad, ...atencion, gimnasios, destino: respuesta.destino ?? null, fecha: new Date(),
    },
    comidasPedidas: null,
  };
}

// Los alimentos y los mensajes se guardan en una sola transacción: si falla cualquier escritura no queda nada a medias,
// y al reintentar no se duplican las comidas.
function guardar(usuarioId, { respuesta, comidasPedidas }, guardarMensajes) {
  return modelo.enTransaccion(async (tx) => {
    const agregados = comidasPedidas ? await comidas.guardarDesdeAsistente(usuarioId, comidasPedidas, tx) : [];
    return guardarMensajes(agregados.length > 0 ? { ...respuesta, comidasAgregadas: agregados } : respuesta, tx);
  });
}
const resumenConversacion = ({ id, titulo, fijada, fechaInicio, fechaActualizacion, mensajes = [] }) => ({
  id, titulo, fijada, fechaInicio, fechaActualizacion,
  vistaPrevia: mensajes[0] ? proveedor.resumir(mensajes[0].contenido, reglas.vistaPrevia.max) : '',
});
const datosConversacion = ({ id, titulo, fijada, fechaInicio, fechaActualizacion }) => ({ id, titulo, fijada, fechaInicio, fechaActualizacion });

// El profesional no tiene permiso de perfil que decidir: su asistente no usa datos de salud (permisoPerfil: null).
async function estado(usuarioId, rol = 'usuario') {
  const [restantes, permisoPerfil] = await Promise.all([restantesHoy(usuarioId), espacioDe(rol) === 'usuario' ? perfilAsistente.permiso(usuarioId) : null]);
  return { modo: proveedor.modo(), limiteDiario: ia.mensajesPorDia, restantesHoy: restantes, permisoPerfil };
}

// SC-47: la persona decide si el asistente usa su perfil (y su información de salud). Se puede cambiar cuando quiera.
async function guardarPermisoPerfil(usuarioId, permiso, ahora = new Date()) {
  return { permisoPerfil: await perfilAsistente.guardarPermiso(usuarioId, permiso, ahora) };
}

async function listar(usuarioId) {
  const filas = await modelo.listarConversaciones(usuarioId, reglas.conversacionesListadas);
  return { conversaciones: filas.map(resumenConversacion) };
}

async function obtener(usuarioId, id) {
  const conversacion = await modelo.obtenerConversacion(id, usuarioId);
  if (!conversacion) throw noEncontrada();
  return { conversacion: datosConversacion(conversacion), mensajes: conversacion.mensajes.map(mensaje) };
}

// Primer mensaje: se responde y recién entonces se crea la conversación, con el mensaje como título.
async function iniciar(usuarioId, texto, ahora = new Date(), alTexto = null, rol = 'usuario') {
  const creada = await conCupo(usuarioId, ahora, async () => {
    const resultado = await responder(usuarioId, [{ remitente: 'usuario', contenido: texto }], ahora, alTexto, rol);
    const espacio = espacioDe(rol);
    return guardar(usuarioId, resultado, (respuesta, tx) => modelo.crearConversacion(usuarioId, proveedor.resumir(texto, reglas.titulo.max), [
      { remitente: 'usuario', contenido: texto, espacio, fecha: ahora },
      { ...respuesta, espacio },
    ], tx));
  });
  return { conversacion: datosConversacion(creada), mensajes: creada.mensajes.map(mensaje), restantesHoy: await restantesHoy(usuarioId, ahora) };
}

async function enviar(usuarioId, id, texto, ahora = new Date(), alTexto = null, rol = 'usuario') {
  const conversacion = await modelo.obtenerConversacion(id, usuarioId);
  if (!conversacion) throw noEncontrada();
  const guardados = await conCupo(usuarioId, ahora, async () => {
    const historial = await modelo.ultimosMensajes(id, reglas.historialEnviado - 1);
    const resultado = await responder(usuarioId, [...historial, { remitente: 'usuario', contenido: texto }], ahora, alTexto, rol);
    const espacio = espacioDe(rol);
    return guardar(usuarioId, resultado, (respuesta, tx) => modelo.agregarMensajes(id, [
      { remitente: 'usuario', contenido: texto, espacio, fecha: ahora },
      { ...respuesta, espacio },
    ], tx));
  });
  return { mensajes: guardados.map(mensaje), restantesHoy: await restantesHoy(usuarioId, ahora) };
}

async function fijar(usuarioId, id, fijada) {
  const conversacion = await modelo.obtenerConversacion(id, usuarioId);
  if (!conversacion) throw noEncontrada();
  if (fijada && !conversacion.fijada && (await modelo.contarFijadas(usuarioId)) >= reglas.fijadasMax) {
    throw new ErrorHttp(409, `Puedes fijar hasta ${reglas.fijadasMax} conversaciones. Desfija una para fijar esta.`);
  }
  await modelo.fijar(id, usuarioId, fijada);
  return { conversacion: { ...datosConversacion(conversacion), fijada } };
}

async function eliminar(usuarioId, id) {
  const { count } = await modelo.eliminar(id, usuarioId);
  if (!count) throw noEncontrada();
}

// SC-47: valorar una respuesta (1 útil, -1 no útil, null para quitar la valoración) y guardar la modalidad y el orden que
// la persona eligió en la tarjeta de la recomendación. Solo respuestas del asistente en conversaciones propias.
// Revisión del PO del 02-12-2026: si no sirvió, también el motivo y un comentario, que el administrador revisa. Al cambiar
// a «útil» o quitar la valoración, el motivo y el comentario se borran.
async function actualizarMensaje(usuarioId, id, {
  valoracion, modalidad, criterio, motivoValoracion, comentarioValoracion,
}) {
  const actual = await modelo.mensajeDelAsistente(id, usuarioId);
  if (!actual) throw new ErrorHttp(404, 'No encontramos esta respuesta del asistente');
  const datos = {};
  if (valoracion !== undefined) datos.valoracion = valoracion;
  const queda = valoracion !== undefined ? valoracion : actual.valoracion;
  if (queda !== -1) {
    if (motivoValoracion || comentarioValoracion) throw new ErrorHttp(409, 'El motivo y el comentario son para una respuesta que no te sirvió');
    if (actual.motivoValoracion || actual.comentarioValoracion) Object.assign(datos, { motivoValoracion: null, comentarioValoracion: null });
  } else {
    if (motivoValoracion !== undefined) datos.motivoValoracion = motivoValoracion;
    if (comentarioValoracion !== undefined) datos.comentarioValoracion = comentarioValoracion?.trim() || null;
  }
  if (modalidad !== undefined || criterio !== undefined) {
    if (!actual.especialidad) throw new ErrorHttp(409, 'Esta respuesta no recomienda profesionales');
    if (modalidad !== undefined) datos.modalidad = modalidad;
    if (criterio !== undefined) datos.criterio = criterio;
    const queda = { modalidad: datos.modalidad ?? actual.modalidad, criterio: datos.criterio ?? actual.criterio };
    if (queda.modalidad === 'online' && queda.criterio === 'cercania') {
      throw new ErrorHttp(400, 'La atención online no se ordena por cercanía: elige los mejor evaluados o los verificados');
    }
  }
  return { mensaje: mensaje(await modelo.actualizarMensaje(id, datos)) };
}

// Pedido del 03-12-2026: guarda en Comidas el plan que propuso una respuesta del asistente (una sola vez) y devuelve la
// respuesta actualizada y a qué parte de Comidas llevar a la persona.
async function guardarPlan(usuarioId, id) {
  const { destino } = await planesAsistente.guardar(usuarioId, id);
  return { mensaje: mensaje(await modelo.mensajeDelAsistente(id, usuarioId)), destino };
}

module.exports = { estado, guardarPermisoPerfil, listar, obtener, iniciar, enviar, fijar, eliminar, actualizarMensaje, guardarPlan, fechaEnChile };
