import reglas from '@shared/reglas.json';
import { MACROS } from './planComun.js';

// Compatibilidad entre el plan de comidas y el plan de macronutrientes (pedido del 03-12-2026). No obliga a que
// coincidan: muestra de dónde vienen las calorías de cada plan de comidas (más proteína, más carbohidratos…) y marca los
// planes de macronutrientes que encajan con él, para que la persona sepa cuál elegir o qué ajustar.
const { kcalPorGramo, planes } = reglas.comidas;
const { margenCompatible, margenParecido, alto, bajo } = planes.compatibilidad;
const GRAMOS = { proteinas: 'proteinasG', carbohidratos: 'carbohidratosG', grasas: 'grasasG' };
const NOMBRE = { proteinas: 'proteína', carbohidratos: 'carbohidratos', grasas: 'grasas' };

export const ESTADOS = {
  compatible: 'Compatible',
  parecido: 'Casi compatible',
  distinto: 'No coincide',
};

const completo = (porcentajes) => Boolean(porcentajes) && MACROS.every(({ clave }) => Number.isFinite(porcentajes[clave]));
const enumerar = (lista) => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista.at(-1)}`);

// Qué parte de las calorías de los alimentos del plan viene de cada macronutriente, con todos sus días juntos. Las notas
// sin alimento del catálogo no cuentan. Devuelve null si el plan no tiene alimentos con valores nutricionales.
export function repartoDePlanComidas(plan) {
  const kcal = Object.fromEntries(MACROS.map(({ clave }) => [
    clave, (plan?.dias ?? []).reduce((suma, dia) => suma + (Number(dia.totales?.[GRAMOS[clave]]) || 0), 0) * kcalPorGramo[clave],
  ]));
  const total = MACROS.reduce((suma, { clave }) => suma + kcal[clave], 0);
  if (!total) return null;
  const proteinas = Math.round((kcal.proteinas / total) * 100);
  const grasas = Math.round((kcal.grasas / total) * 100);
  return { proteinas, carbohidratos: 100 - proteinas - grasas, grasas };
}

// Cómo es un reparto, en palabras: «Alto en proteína», «Bajo en carbohidratos» o «Equilibrado». Sirve igual para un plan
// de comidas y para un plan de macronutrientes, así la persona reconoce los que se parecen.
export function perfilDeReparto(porcentajes) {
  if (!completo(porcentajes)) return [];
  const etiquetas = MACROS.filter(({ clave }) => porcentajes[clave] >= alto[clave]).map(({ clave }) => `Alto en ${NOMBRE[clave]}`);
  if (porcentajes.carbohidratos < bajo.carbohidratos) etiquetas.push('Bajo en carbohidratos');
  return etiquetas.length ? etiquetas : ['Equilibrado'];
}

// Compara el reparto de un plan de comidas con el de un plan de macronutrientes: compatible si ningún macronutriente se
// aleja más del margen (en puntos de porcentaje), casi compatible hasta el segundo margen y, si no, no coincide.
export function comparar(comidas, macros) {
  if (!completo(comidas) || !completo(macros)) return null;
  const diferencias = Object.fromEntries(MACROS.map(({ clave }) => [clave, comidas[clave] - macros[clave]]));
  const mayor = Math.max(...MACROS.map(({ clave }) => Math.abs(diferencias[clave])));
  const estado = mayor <= margenCompatible ? 'compatible' : mayor <= margenParecido ? 'parecido' : 'distinto';
  return { estado, diferencias, mayor };
}

// Las diferencias que importan, de la mayor a la menor: «más carbohidratos (55 % frente a 40 %) y menos proteína (20 %
// frente a 35 %)».
// Con `max`, solo las más grandes; sin números, solo los nombres (cuando los porcentajes ya están a la vista).
export function textoDiferencias(comidas, macros, { max = MACROS.length, conNumeros = true } = {}) {
  const partes = MACROS
    .filter(({ clave }) => Math.abs(comidas[clave] - macros[clave]) > margenCompatible)
    .sort((a, b) => Math.abs(comidas[b.clave] - macros[b.clave]) - Math.abs(comidas[a.clave] - macros[a.clave]))
    .slice(0, max)
    .map(({ clave }) => {
      const numeros = conNumeros ? ` (${comidas[clave]}\u00a0% frente a ${macros[clave]}\u00a0%)` : '';
      return `${comidas[clave] > macros[clave] ? 'más' : 'menos'} ${NOMBRE[clave]}${numeros}`;
    });
  return enumerar(partes);
}

// Un consejo práctico para acercar el plan de comidas al de macronutrientes, según la diferencia más grande.
const CONSEJOS = {
  proteinas: {
    falta: 'suma alimentos con proteína, como pollo, pescado, huevo, legumbres o yogur',
    sobra: 'baja un poco las porciones de carne, huevo o lácteos y suma cereales, frutas o verduras',
  },
  carbohidratos: {
    falta: 'suma cereales integrales, frutas, legumbres o papas',
    sobra: 'baja las porciones de pan, arroz, pasta o papas',
  },
  grasas: {
    falta: 'suma palta, frutos secos o aceite de oliva',
    sobra: 'usa menos aceite, mantequilla, frituras o frutos secos',
  },
};
export function consejo(comparacion) {
  if (!comparacion || comparacion.estado === 'compatible') return null;
  const [clave] = MACROS.map((m) => m.clave).sort((a, b) => Math.abs(comparacion.diferencias[b]) - Math.abs(comparacion.diferencias[a]));
  return CONSEJOS[clave][comparacion.diferencias[clave] < 0 ? 'falta' : 'sobra'];
}

// Los planes de macronutrientes de la persona: el de su meta y sus personalizados, con cuál está en uso. Recibe la
// respuesta de /comidas/plan; si no tiene la forma esperada, devuelve una lista vacía.
export function planesDeMacros(datos) {
  if (!completo(datos?.recomendado?.porcentajes)) return [];
  const personalizado = datos.plan?.tipo === 'personalizado';
  return [
    { clave: 'meta', nombre: 'el plan según tu meta', titulo: 'Según tu meta', porcentajes: datos.recomendado.porcentajes, enUso: !personalizado },
    ...(Array.isArray(datos.personalizados) ? datos.personalizados : []).map((propio) => ({
      clave: propio.id, id: propio.id, nombre: `«${propio.nombre}»`, titulo: `«${propio.nombre}»`, porcentajes: propio.porcentajes, enUso: Boolean(propio.enUso), propio,
    })),
  ];
}

// El plan de macronutrientes compatible que mejor encaja con un reparto (el de menor diferencia), o null.
export function mejorCompatible(reparto, candidatos) {
  return candidatos
    .map((candidato) => ({ ...candidato, comparacion: comparar(reparto, candidato.porcentajes) }))
    .filter(({ comparacion }) => comparacion?.estado === 'compatible')
    .sort((a, b) => a.comparacion.mayor - b.comparacion.mayor)[0] ?? null;
}

// El plan de comidas en uso, con su reparto, a partir de la respuesta de /comidas/planes-comida (o null).
export function planComidasEnUso(datos) {
  const plan = Array.isArray(datos?.planes) ? datos.planes.find((p) => p.enUso) : null;
  const reparto = plan ? repartoDePlanComidas(plan) : null;
  return reparto ? { id: plan.id, nombre: plan.nombre, reparto } : null;
}
