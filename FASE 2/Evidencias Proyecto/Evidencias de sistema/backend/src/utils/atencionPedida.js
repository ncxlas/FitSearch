// SC-47: cómo quiere atenderse la persona (presencial u online) y qué profesionales prefiere ver primero (los más
// cercanos, los mejor evaluados o solo los verificados), según lo que escribió. Se busca primero en su último mensaje y,
// si no dice nada, en los anteriores de la conversación. Lo que no se dice queda en null: la tarjeta de la
// recomendación pregunta la modalidad y usa el orden propio de cada una.
const sinTildes = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const MODALIDADES = [
  ['online', /\b(online|on line|en linea|virtual(es)?|videollamadas?|video llamadas?|a distancia|remot[oa]s?|por (zoom|meet|teams|video))\b/],
  ['presencial', /\b(presencial(es)?|en persona|cerca|cercan[oa]s?|cerquita|mi comuna|mi barrio|mi sector)\b/],
];
const CRITERIOS = [
  ['verificados', /verificad|certificad|confiable/],
  ['calificacion', /\b(resenas?|estrellas?|opiniones|valoraciones)\b|mejor(es)? (evaluad|calificad|valorad|puntuad|recomendad)|bien (evaluad|calificad)|buenas? (calificaciones|comentarios|referencias)/],
  ['cercania', /\b(cerca|cercan[oa]s?|cerquita)\b/],
];

function detectar(textos, patrones) {
  for (const texto of textos) {
    const normalizado = sinTildes(texto ?? '');
    const hallado = patrones.find(([, patron]) => patron.test(normalizado));
    if (hallado) return hallado[0];
  }
  return null;
}

// textos: lo que escribió la persona, del mensaje más reciente al más antiguo.
function atencionPedida(textos) {
  const modalidad = detectar(textos, MODALIDADES);
  const criterio = detectar(textos, CRITERIOS);
  // Online no se ordena por cercanía: queda el orden propio de esa modalidad (los mejor evaluados).
  return { modalidad, criterio: criterio === 'cercania' && modalidad === 'online' ? null : criterio };
}

// Revisión del PO del 01-12-2026: la persona pide que le recomienden un gimnasio («¿qué gimnasio me recomiendas?», «busco
// un gym cerca», «gimnasios abiertos ahora», «¿dónde puedo hacer crossfit?»). Respaldo por si el modelo no marca la línea
// GIMNASIOS; no se activa cuando solo pregunta qué hacer en el gimnasio («una rutina para el gimnasio»).
const GIMNASIO = '(gimnasios?|gyms?)';
const PIDE_GIMNASIO = [
  new RegExp(`\\b(recomiend\\w*|recomendar\\w*|busc\\w*|necesit\\w*|quiero|quisiera|conoce\\w*|hay|sabes de|algun\\w*|un buen|mejor(es)?|que|cual(es)?|donde (hay|queda|encuentro|puedo encontrar))\\s+(\\S+\\s+){0,2}${GIMNASIO}\\b`),
  new RegExp(`\\b${GIMNASIO}\\s+(\\S+\\s+){0,2}(cerca|cercanos?|abiertos?|baratos?|economicos?|recomendados?|buenos?|bien evaluados?)\\b`),
  /\bdonde (puedo |podria )?(entrenar|hacer pesas|hacer crossfit|practicar (boxeo|muay thai|kickboxing)|hacer (boxeo|kickboxing|muay thai|crossfit))\b/,
];
const pideGimnasios = (texto) => {
  const normalizado = sinTildes(texto ?? '');
  return PIDE_GIMNASIO.some((patron) => patron.test(normalizado));
};

module.exports = { atencionPedida, pideGimnasios };
