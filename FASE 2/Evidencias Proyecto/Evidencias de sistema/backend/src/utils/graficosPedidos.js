// Revisión del PO del 02-12-2026: el asistente del administrador responde con gráficos cuando le preguntan cómo va la
// plataforma o un tema («¿cómo va la semana?», «¿cómo van las reservas?», «muéstrame un gráfico de las cuentas»).
// Aquí está la lista de temas y cómo se reconoce en lo que escribió el administrador (respaldo por si el modelo no usa
// la función mostrar_graficos, y para el modo de prueba sin proveedor).
const TEMAS_GRAFICOS = ['semana', 'cuentas', 'reservas', 'profesionales', 'resenas', 'asistente', 'gimnasios', 'uso'];

const sinTildes = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// «¿Cómo está la plataforma?» sí, «¿cómo estás?» no: después de «está» debe venir de qué se habla.
const PIDE_GRAFICOS = /\b(grafic\w*|como (va|van|vamos|anda|andan|estuvo|estuvieron|fue|le fue|les fue|ha ido|han ido)|como (esta|estan) (la|el|los|las)|resumen|estadisticas?|metricas?|tendencias?|evolucion|balance|panorama|mejorando|empeorando|mejoro|empeoro)\b/;
// El tema se elige por la primera coincidencia; sin tema, el resumen de la semana.
const TEMAS = [
  [/\b(opinion\w*|valoraci\w*|asistente|chat|ia)\b/, 'asistente'],
  [/\b(reservas?|citas?|cancelaci\w*|demanda)\b/, 'reservas'],
  [/\b(gimnasios?|gyms?)\b/, 'gimnasios'],
  [/\b(resenas?|estrellas?|calificaci\w*)\b/, 'resenas'],
  [/\b(verificaci\w*|profesionales?|especialistas?|oferta)\b/, 'profesionales'],
  [/\b(cuentas?|usuarios?|registros?|crecimiento|personas)\b/, 'cuentas'],
  [/\b(funcion\w*|uso)\b/, 'uso'],
];

function temaPedido(texto) {
  const plano = sinTildes(texto);
  if (!PIDE_GRAFICOS.test(plano)) return null;
  return TEMAS.find(([patron]) => patron.test(plano))?.[1] ?? 'semana';
}

module.exports = { TEMAS_GRAFICOS, temaPedido };
