import reglas from '@shared/reglas.json';
import { solicitar } from './api.js';

// Gestor de alimentación (FS-HU-09 y FS-HU-10). Sin fecha, la API usa el día de hoy en Chile.
const conFecha = (ruta, fecha) => (fecha ? `${ruta}?fecha=${fecha}` : ruta);
export const obtenerDia = (fecha) => solicitar(conFecha('/comidas', fecha));
export const obtenerSemana = (fecha) => solicitar(conFecha('/comidas/semana', fecha));
// Estadísticas de una semana o un mes (FS-HU-26).
export const obtenerEstadisticas = (periodo, fecha) => solicitar(`/comidas/estadisticas?periodo=${periodo}${fecha ? `&fecha=${fecha}` : ''}`);
export const buscarAlimentos = (texto) => solicitar(`/comidas/alimentos?q=${encodeURIComponent(texto)}`);
export const registrarComida = (datos) => solicitar('/comidas', { metodo: 'POST', cuerpo: datos });
export const actualizarComida = (id, datos) => solicitar(`/comidas/${id}`, { metodo: 'PATCH', cuerpo: datos });
export const eliminarComida = (id) => solicitar(`/comidas/${id}`, { metodo: 'DELETE' });
// Plan de macronutrientes (11-11-2026, antes «Plan de alimentación»): el de la meta o uno de la lista de personalizados (rige desde hoy), y la meta de
// peso. Cada llamada responde el plan completo.
export const obtenerPlan = () => solicitar('/comidas/plan');
export const elegirPlan = (datos) => solicitar('/comidas/plan', { metodo: 'PUT', cuerpo: datos });
export const crearPersonalizado = (datos) => solicitar('/comidas/plan/personalizados', { metodo: 'POST', cuerpo: datos });
export const actualizarPersonalizado = (id, datos) => solicitar(`/comidas/plan/personalizados/${id}`, { metodo: 'PUT', cuerpo: datos });
export const eliminarPersonalizado = (id) => solicitar(`/comidas/plan/personalizados/${id}`, { metodo: 'DELETE' });
export const guardarMetaPeso = (datos) => solicitar('/comidas/plan/meta-peso', { metodo: 'PUT', cuerpo: datos });
export const quitarMetaPeso = () => solicitar('/comidas/plan/meta-peso', { metodo: 'DELETE' });
// Historial de peso (SC-43): cada acción responde el plan completo.
export const anotarPeso = (datos) => solicitar('/comidas/plan/pesos', { metodo: 'POST', cuerpo: datos });
export const borrarPeso = (id) => solicitar(`/comidas/plan/pesos/${id}`, { metodo: 'DELETE' });
// Planes de comidas (SC-44): cada cambio responde la lista completa; «Lo comí» registra un momento del plan en el día.
export const listarPlanesComida = () => solicitar('/comidas/planes-comida');
export const crearPlanComida = (datos) => solicitar('/comidas/planes-comida', { metodo: 'POST', cuerpo: datos });
export const actualizarPlanComida = (id, datos) => solicitar(`/comidas/planes-comida/${id}`, { metodo: 'PUT', cuerpo: datos });
export const eliminarPlanComida = (id) => solicitar(`/comidas/planes-comida/${id}`, { metodo: 'DELETE' });
export const usarPlanComida = (id, enUso) => solicitar(`/comidas/planes-comida/${id}/uso`, { metodo: 'PUT', cuerpo: { enUso } });
export const registrarDesdePlan = (id, datos) => solicitar(`/comidas/planes-comida/${id}/registrar`, { metodo: 'POST', cuerpo: datos });
// Día de la semana de una fecha AAAA-MM-DD: 1 = lunes … 7 = domingo (igual que la API).
export const diaDeLaSemana = (fecha) => ((new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

export const MOMENTOS = reglas.comidas.momentos;
export const { min: GRAMOS_MIN, max: GRAMOS_MAX } = reglas.comidas.gramos;

// Mismo criterio que la API: desayuno hasta las 10:30, media mañana hasta las 12:30, almuerzo hasta las 16:00,
// merienda hasta las 19:30 y cena el resto.
export function momentoSegunHora(ahora = new Date()) {
  const minutos = ahora.getHours() * 60 + ahora.getMinutes();
  if (minutos >= 300 && minutos < 630) return 'desayuno';
  if (minutos >= 630 && minutos < 750) return 'media_manana';
  if (minutos >= 750 && minutos < 960) return 'almuerzo';
  if (minutos >= 960 && minutos < 1170) return 'merienda';
  return 'cena';
}

// Aporte de una porción del catálogo (valores por 100 g), igual que el cálculo de la API.
export function aporte(alimento, gramos) {
  const factor = gramos / 100;
  const redondear = (valor) => Math.round(valor * factor * 10) / 10;
  return {
    calorias: Math.round(alimento.calorias * factor),
    proteinasG: redondear(alimento.proteinasG),
    carbohidratosG: redondear(alimento.carbohidratosG),
    grasasG: redondear(alimento.grasasG),
  };
}

// Gramos escritos con coma o punto; null si no es un número dentro del rango permitido.
// SC-49 (feedback de usuaria): unidades caseras. Los gramos de una unidad salen de la medida propia de la persona, de la
// del alimento o de la general (shared/reglas.json), en ese orden; la API hace el mismo cálculo al guardar.
export const UNIDADES = reglas.comidas.unidades;
export const { min: CANTIDAD_MIN, max: CANTIDAD_MAX } = reglas.comidas.cantidad;
export const { min: GRAMOS_UNIDAD_MIN, max: GRAMOS_UNIDAD_MAX } = reglas.comidas.gramosPorUnidad;
const unidad = (valor) => UNIDADES.find((u) => u.valor === valor);
export function medidaDe(alimento, valor) {
  const propia = alimento?.medidas?.[valor];
  return propia ? { gramos: propia.gramos, origen: propia.origen } : { gramos: unidad(valor)?.gramos ?? 1, origen: 'general' };
}
// «1 plato», «2 platos», «0,5 taza», «150 g».
export function textoCantidad(cantidad, valor) {
  const u = unidad(valor) ?? unidad('g');
  const numero = Number(cantidad).toLocaleString('es-CL', { maximumFractionDigits: 2 });
  if (u.corta) return `${numero} ${u.corta}`;
  return `${numero} ${Number(cantidad) > 1 && u.plural ? u.plural : u.etiqueta.toLowerCase()}`;
}
export function leerNumero(texto, min, max, decimales = 2) {
  const valor = Number(String(texto).trim().replace(',', '.'));
  const factor = 10 ** decimales;
  return Number.isFinite(valor) && valor >= min && valor <= max ? Math.round(valor * factor) / factor : null;
}

export function leerGramos(texto) {
  const valor = Number(String(texto).trim().replace(',', '.'));
  return Number.isFinite(valor) && valor >= GRAMOS_MIN && valor <= GRAMOS_MAX ? Math.round(valor * 10) / 10 : null;
}

export function sumarDias(fecha, dias) {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

const fechaLarga = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const diaCorto = new Intl.DateTimeFormat('es-CL', { weekday: 'short', timeZone: 'UTC' });
// «Lunes, 26 de octubre»: solo la primera letra en mayúscula, como se escribe en español.
export const nombreDia = (fecha) => {
  const texto = fechaLarga.format(new Date(`${fecha}T00:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
export const diaSemana = (fecha) => {
  const texto = diaCorto.format(new Date(`${fecha}T00:00:00Z`)).replace('.', '');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
export const diaMes = (fecha) => `${Number(fecha.slice(8, 10))}/${Number(fecha.slice(5, 7))}`;

const diaYMes = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const mesYAnio = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
// «Semana del 26 de octubre al 1 de noviembre» u «Octubre de 2026».
export function nombrePeriodo(periodo, desde, hasta) {
  const comoFecha = (fecha) => new Date(`${fecha}T00:00:00Z`);
  if (periodo === 'mes') {
    const texto = mesYAnio.format(comoFecha(desde));
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
  return `Semana del ${diaYMes.format(comoFecha(desde))} al ${diaYMes.format(comoFecha(hasta))}`;
}
