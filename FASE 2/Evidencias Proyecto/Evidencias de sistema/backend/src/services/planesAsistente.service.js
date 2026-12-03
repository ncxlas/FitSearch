// Planes armados por el asistente del usuario (pedido del 03-12-2026). La persona le pide al asistente un plan de
// macronutrientes o un plan de comidas; el asistente lo propone bajo su respuesta y la persona lo guarda en Comidas con
// un botón, una sola vez. Los planes se validan igual que los que arma la persona o envía un profesional (SC-44, SC-46).
const modelo = require('../models/asistente.model');
const comidas = require('./comida.service');
const planComida = require('./planComida.service');
const planAlimentacion = require('./planAlimentacion.service');
const planesPorChat = require('./planesPorChat.service');
const { comidas: reglasComidas } = require('../../../shared/reglas.json');
const ErrorHttp = require('../utils/ErrorHttp');

const MAX_LINEAS = 80;
const MAX_POR_COMIDA = 12;
const MACROS = ['proteinas', 'carbohidratos', 'grasas'];
const texto = (valor, max) => (typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const conComa = (valor) => String(valor).replace('.', ',');
const miles = (valor) => Math.round(valor).toLocaleString('es-CL');
const enumerar = (lista) => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista.at(-1)}`);

// Plan de macronutrientes pedido por el modelo. Si los porcentajes suman casi 100 (±3), los carbohidratos absorben la
// diferencia; si no, el plan no se propone. Devuelve null si no se puede armar.
function prepararMacros(pedido) {
  const valores = Object.fromEntries(MACROS.map((macro) => [macro, Math.round(Number(pedido?.[macro]))]));
  if (MACROS.some((macro) => !Number.isFinite(valores[macro]))) return null;
  const diferencia = 100 - MACROS.reduce((suma, macro) => suma + valores[macro], 0);
  if (Math.abs(diferencia) <= 3) valores.carbohidratos += diferencia;
  try {
    const datos = planAlimentacion.datosPersonalizado({ nombre: texto(pedido?.nombre, reglasComidas.planes.nombrePersonalizado.max) || 'Plan del asistente', ...valores });
    return { tipo: 'plan_macros', plan: { nombre: datos.nombre, proteinas: datos.proteinasPct, carbohidratos: datos.carbohidratosPct, grasas: datos.grasasPct } };
  } catch {
    return null;
  }
}

// El modelo a veces nombra la preparación («salmón a la plancha», «brócoli al vapor», «yogur natural bajo en grasa»). Si
// el nombre completo no está en el catálogo, se busca sin ella. No se quitan otras palabras: «queso fresco» no debe pasar
// a ser «queso gauda».
const PREPARACION = /\s*[(,].*$|\s+(?:a la|al|a lo|con|sin|bajo en|baja en|light|sin grasa)\s.*$|\s+(?:a la plancha|al vapor|al horno|light)$/i;
const COCCION = /\s+(?:hervid[oa]s?|asad[oa]s?|grillad[oa]s?|horneado?s?|salteado?s?|dur[oa]s?|a la plancha|al vapor|al horno)(?=\s|$)/gi;
async function buscarAlimento(nombre) {
  const alimento = await comidas.resolverAlimento(nombre);
  if (alimento) return alimento;
  const base = nombre.replace(PREPARACION, '').replace(COCCION, '').trim();
  return base && base !== nombre && base.length >= 3 ? comidas.resolverAlimento(base) : null;
}

// Plan de comidas pedido por el modelo: cada alimento se busca en el catálogo; el que no está queda como una nota con sus
// gramos, para no perderlo. Devuelve null si no queda ninguna línea válida.
async function prepararComidas(pedido) {
  const tipo = pedido?.tipo === 'semana' ? 'semana' : 'dia';
  const lineas = (Array.isArray(pedido?.comidas) ? pedido.comidas : []).slice(0, MAX_LINEAS);
  const items = [];
  const noEncontrados = [];
  const porComida = new Map();
  for (const linea of lineas) {
    const nombre = texto(linea?.alimento, 60);
    const gramos = Math.round(Number(linea?.gramos) * 10) / 10;
    const momento = linea?.momento;
    const dia = tipo === 'dia' ? 0 : Number(linea?.dia);
    if (!nombre || !comidas.MOMENTOS.includes(momento) || (tipo === 'semana' && !(Number.isInteger(dia) && dia >= 1 && dia <= 7))) continue;
    const clave = `${dia}-${momento}`;
    if ((porComida.get(clave) ?? 0) >= MAX_POR_COMIDA) continue;
    porComida.set(clave, (porComida.get(clave) ?? 0) + 1);
    const valido = Number.isFinite(gramos) && gramos >= reglasComidas.gramos.min && gramos <= reglasComidas.gramos.max;
    const alimento = valido ? await buscarAlimento(nombre) : null;
    if (alimento) {
      items.push({ dia, momento, alimentoId: alimento.id, gramos });
    } else {
      noEncontrados.push(nombre);
      items.push({ dia, momento, nota: valido ? `${nombre} (${conComa(gramos)} g)` : nombre });
    }
  }
  if (!items.length) return null;
  try {
    const plan = await planComida.normalizarPlan({ nombre: texto(pedido?.nombre, 80) || 'Plan del asistente', tipo, nota: texto(pedido?.nota, 300) || null, items });
    return { tipo: 'plan_comidas', plan, vista: await planesPorChat.vistaPlanComidas(plan), noEncontrados: [...new Set(noEncontrados)] };
  } catch {
    return null;
  }
}

// Texto de la respuesta con el plan propuesto: lo arma el backend, sin una segunda consulta al proveedor.
function textoPropuesta(propuesta) {
  if (!propuesta) {
    return 'No alcancé a armar ese plan. ¿Me cuentas tu objetivo (bajar de peso, mantenerte o ganar masa) y si lo quieres para un día o para una semana?';
  }
  if (propuesta.tipo === 'plan_macros') {
    const { nombre, proteinas, carbohidratos, grasas } = propuesta.plan;
    return `Te armé el plan de macronutrientes «${nombre}»: ${proteinas} % de proteínas, ${carbohidratos} % de carbohidratos y ${grasas} % de grasas.\n`
      + 'Si te parece bien, guárdalo en Comidas con el botón de abajo y elige usarlo desde Plan de macronutrientes.';
  }
  const { vista, noEncontrados } = propuesta;
  const calorias = vista.caloriasPromedio ? `, con unas ${miles(vista.caloriasPromedio)} kcal ${vista.tipo === 'semana' ? 'al día en promedio' : 'en el día'}` : '';
  const partes = [`Te armé el plan de comidas «${vista.nombre}» para ${vista.tipo === 'semana' ? 'una semana' : 'un día'}${calorias}.`];
  if (noEncontrados?.length) partes.push(`${enumerar(noEncontrados.map((n) => `«${n}»`))} no ${noEncontrados.length === 1 ? 'está' : 'están'} en la tabla de alimentos de FitSearch: ${noEncontrados.length === 1 ? 'quedó' : 'quedaron'} como nota.`);
  partes.push('Revisa el detalle abajo y, si te gusta, guárdalo en Comidas con el botón.');
  return partes.join('\n');
}

// Forma pública del plan propuesto en un mensaje (como el plan que llega por el chat): la vista del plan de comidas o los
// porcentajes del plan de macronutrientes, y cuándo se guardó.
function formatear(planPropuesto, planGuardadoEn) {
  if (!planPropuesto?.tipo) return null;
  return {
    tipo: planPropuesto.tipo,
    plan: planPropuesto.tipo === 'plan_comidas' ? planPropuesto.vista : planPropuesto.plan,
    guardadoEn: planGuardadoEn ? new Date(planGuardadoEn).toISOString() : null,
  };
}

// Guarda en Comidas el plan que propuso una respuesta del asistente. El mensaje se reserva antes de crear el plan, así
// dos pulsaciones seguidas no guardan dos copias; si crear el plan falla, la reserva se deshace.
async function guardar(usuarioId, mensajeId) {
  const mensaje = await modelo.mensajeDelAsistente(mensajeId, usuarioId);
  if (!mensaje?.planPropuesto?.tipo) throw new ErrorHttp(404, 'No encontramos ese plan en la conversación');
  const { count } = await modelo.reservarGuardadoPlan(mensaje.id);
  if (!count) throw new ErrorHttp(409, 'Ya guardaste este plan');
  const { tipo, plan } = mensaje.planPropuesto;
  try {
    if (tipo === 'plan_comidas') await planComida.crear(usuarioId, plan, { origen: 'asistente' });
    else await planesPorChat.guardarMacros(usuarioId, plan);
  } catch (error) {
    await modelo.liberarGuardadoPlan(mensaje.id);
    throw error;
  }
  return { mensajeId: mensaje.id, destino: tipo === 'plan_comidas' ? 'planes-comida' : 'plan' };
}

module.exports = { prepararMacros, prepararComidas, textoPropuesta, formatear, guardar };
