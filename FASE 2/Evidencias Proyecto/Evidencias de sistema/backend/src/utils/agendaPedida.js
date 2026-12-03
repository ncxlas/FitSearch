// Revisión del PO del 02-12-2026: el asistente del profesional responde con precisión lo que pregunta de su agenda
// («¿cuál es mi próxima cita?», «¿tengo citas con Victoria?», «¿qué tengo el 21 de diciembre?», «¿cuántas citas tengo en
// total?») y le muestra gráficos de su actividad («¿cómo voy?», «muéstrame mis reservas»). Aquí están los tipos de
// consulta, los períodos y cómo se reconoce cada pedido en lo que escribió el profesional: es el respaldo si el modelo no
// usa sus funciones y el modo de prueba sin proveedor.
const { sumarDias, lunesDeLaSemana } = require('./fechaChile');

const TIPOS_AGENDA = ['resumen', 'proximas', 'por_confirmar', 'citas', 'pasadas', 'canceladas', 'totales'];
const PERIODOS_AGENDA = ['hoy', 'manana', 'esta_semana', 'proxima_semana', 'semana_pasada', 'este_mes', 'proximo_mes', 'mes_pasado'];
const TEMAS_GRAFICOS_PROFESIONAL = ['resumen', 'reservas', 'clientes', 'resenas', 'horarios'];

const sinTildes = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

// 'AAAA-MM-DD' que existe en el calendario.
function esFecha(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const dia = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === texto;
}
const dosDigitos = (n) => String(n).padStart(2, '0');
const ultimoDiaDelMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();
function mesCompleto(hoy, desplazamiento) {
  const base = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 1 + desplazamiento, 1));
  const anio = base.getUTCFullYear();
  const mes = base.getUTCMonth() + 1;
  return { desde: `${anio}-${dosDigitos(mes)}-01`, hasta: `${anio}-${dosDigitos(mes)}-${dosDigitos(ultimoDiaDelMes(anio, mes))}` };
}

// Desde y hasta (inclusive) de un período, según el día de hoy en Chile.
function rangoDePeriodo(periodo, hoy) {
  const lunes = lunesDeLaSemana(hoy);
  const rangos = {
    hoy: () => ({ desde: hoy, hasta: hoy }),
    manana: () => ({ desde: sumarDias(hoy, 1), hasta: sumarDias(hoy, 1) }),
    esta_semana: () => ({ desde: lunes, hasta: sumarDias(lunes, 6) }),
    proxima_semana: () => ({ desde: sumarDias(lunes, 7), hasta: sumarDias(lunes, 13) }),
    semana_pasada: () => ({ desde: sumarDias(lunes, -7), hasta: sumarDias(lunes, -1) }),
    este_mes: () => mesCompleto(hoy, 0),
    proximo_mes: () => mesCompleto(hoy, 1),
    mes_pasado: () => mesCompleto(hoy, -1),
  };
  return rangos[periodo]?.() ?? null;
}

// Una fecha sin año es la de este año, salvo que ya haya pasado hace más de dos meses: entonces es la del próximo año
// («el 5 de enero», preguntado en diciembre).
function conAnio(dia, mes, anio, hoy) {
  const anioHoy = Number(hoy.slice(0, 4));
  let elegido = anio ? Number(anio) : anioHoy;
  if (elegido < 100) elegido += 2000;
  let fecha = `${elegido}-${dosDigitos(mes)}-${dosDigitos(dia)}`;
  if (!anio && esFecha(fecha) && fecha < sumarDias(hoy, -60)) fecha = `${elegido + 1}-${dosDigitos(mes)}-${dosDigitos(dia)}`;
  return esFecha(fecha) ? fecha : null;
}

// Período o fecha que aparece en el texto (ya sin tildes): { periodo } o { desde, hasta }, o null.
function fechasDelTexto(plano, hoy) {
  const texto = plano.replace(/\b(en|por|de|esta) la manana\b|\bmananas\b/g, ' ');
  const explicita = texto.match(new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')})(?: (?:de|del) (\\d{4}))?\\b`));
  if (explicita) {
    const fecha = conAnio(Number(explicita[1]), MESES.indexOf(explicita[2]) + 1, explicita[3], hoy);
    if (fecha) return { desde: fecha, hasta: fecha };
  }
  const numerica = texto.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (numerica) {
    const fecha = conAnio(Number(numerica[1]), Number(numerica[2]), numerica[3], hoy);
    if (fecha) return { desde: fecha, hasta: fecha };
  }
  const periodos = [
    [/\bpasado manana\b/, () => ({ desde: sumarDias(hoy, 2), hasta: sumarDias(hoy, 2) })],
    [/\b(proxima semana|semana que viene|siguiente semana)\b/, () => ({ periodo: 'proxima_semana' })],
    [/\b(semana pasada|ultima semana)\b/, () => ({ periodo: 'semana_pasada' })],
    [/\b(esta semana|en la semana|de la semana)\b/, () => ({ periodo: 'esta_semana' })],
    [/\b(proximo mes|mes que viene|siguiente mes)\b/, () => ({ periodo: 'proximo_mes' })],
    [/\b(mes pasado|ultimo mes)\b/, () => ({ periodo: 'mes_pasado' })],
    [/\b(este mes|del mes|en el mes)\b/, () => ({ periodo: 'este_mes' })],
    [/\bmanana\b/, () => ({ periodo: 'manana' })],
    [/\bhoy\b/, () => ({ periodo: 'hoy' })],
  ];
  const periodo = periodos.find(([patron]) => patron.test(texto));
  if (periodo) return periodo[1]();
  const mes = texto.match(new RegExp(`\\b(?:en|de|para) (${MESES.join('|')})\\b`));
  if (mes) {
    const numero = MESES.indexOf(mes[1]) + 1;
    const desde = conAnio(1, numero, null, hoy);
    const anio = Number(desde.slice(0, 4));
    return { desde, hasta: `${anio}-${dosDigitos(numero)}-${dosDigitos(ultimoDiaDelMes(anio, numero))}` };
  }
  const dia = texto.match(new RegExp(`\\b(${DIAS.join('|')})\\b`));
  if (dia) {
    const actual = new Date(`${hoy}T00:00:00Z`).getUTCDay();
    const fecha = sumarDias(hoy, (DIAS.indexOf(dia[1]) - actual + 7) % 7);
    return { desde: fecha, hasta: fecha };
  }
  return null;
}

// Palabras que no son el nombre de un cliente («con mis clientes», «con quién», «de la semana»).
const NO_SON_NOMBRE = new Set([
  'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'quien', 'quienes', 'alguien', 'algun', 'alguno',
  'alguna', 'nadie', 'cliente', 'clientes', 'paciente', 'pacientes', 'persona', 'personas', 'gente', 'usuario', 'usuarios', 'que', 'cual',
  'cuales', 'cuantos', 'cuantas', 'mas', 'menos', 'todo', 'todos', 'todas', 'hoy', 'manana', 'pasado', 'esta', 'este', 'estos', 'estas',
  'proxima', 'proximo', 'proximas', 'proximos', 'siguiente', 'de', 'del', 'en', 'para', 'por', 'y', 'o', 'a', 'al', 'se', 'me', 'te', 'le',
  'lo', 'nos', 'ya', 'tengo', 'tiene', 'tienes', 'hay', 'cuando', 'dia', 'dias', 'semana', 'semanas', 'mes', 'meses', 'ano', 'fecha', 'hora',
  'horas', 'horario', 'horarios', 'cita', 'citas', 'reserva', 'reservas', 'agenda', 'pendiente', 'pendientes', 'confirmada', 'confirmadas',
  'cancelada', 'canceladas', 'online', 'presencial', 'lugar', 'nueva', 'nuevo', 'nuevas', 'nuevos', 'ella', 'ellos', 'ellas', 'ese', 'esa',
  'total', 'ahora', 'tal', 'atencion', 'confirmar', 'es', 'son', 'fue', 'fueron', 'tuve', 'he', 'ha', 'tenido', 'sin', 'leer', 'mensajes',
  ...MESES, ...DIAS,
]);
// «con Victoria», «tengo citas con victoria figueroa el 21», «la cita de Victoria».
function clienteDelTexto(plano) {
  const encontrado = plano.match(/\bcon ([a-zñ]+(?: [a-zñ]+){0,2})/) ?? plano.match(/\b(?:citas?|reservas?|hora) de ([a-zñ]+(?: [a-zñ]+){0,2})/);
  if (!encontrado) return null;
  const palabras = [];
  for (const palabra of encontrado[1].split(' ')) {
    if (NO_SON_NOMBRE.has(palabra) || palabra.length < 2) break;
    palabras.push(palabra);
  }
  return palabras.length ? palabras.join(' ') : null;
}

// Preguntas de uso o de ideas: no piden datos de la agenda, las responde el modelo.
const NO_ES_CONSULTA = /\b(como (puedo|hago|se|publico|confirmo|cancelo|cambio|muevo|bloqueo|agrego|elimino|borro|reprogramo|edito|configuro|activo|desactivo|envio|acepto|rechazo|consigo|atraigo|mejoro|aumento|evito)|como (le|les) |donde (esta|estan|veo|encuentro|se ve|se ven)|por ?que|que (le|les) (pregunto|digo|recomiendo|pido|escribo)|deberia|debo|ideas?|consejos?|tips?|recomend\w*|sugier\w*|prepar\w*|mejorar|conseguir|aumentar|atraer|llevame|lleva me|abre|abrir|ir a|ve a)\b/;
const HABLA_DE_AGENDA = /\b(citas?|reservas?|agenda|agendad[ao]s?|sesiones?|atenciones|que tengo|tengo algo|hay algo|mensajes? sin leer|por confirmar|sin confirmar)\b/;

// La consulta de agenda que pide el texto ({ tipo, periodo, desde, hasta, cliente }) o null si no pregunta por su agenda.
function consultaAgendaDeTexto(texto, hoy) {
  const plano = sinTildes(texto).replace(/[¿?¡!.,;:()«»"]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!plano || NO_ES_CONSULTA.test(plano) || !HABLA_DE_AGENDA.test(plano)) return null;
  const fechas = fechasDelTexto(plano, hoy);
  const cliente = clienteDelTexto(plano);
  let tipo;
  if (/\b(cancelad[ao]s?|cancelaci\w*|cancelaron|cancele|anulad[ao]s?)\b/.test(plano)) tipo = 'canceladas';
  else if (/\b(por confirmar|sin confirmar|confirmaci\w*|esperando|solicitud\w*|reservas? nuevas?)\b/.test(plano)) tipo = 'por_confirmar';
  else if (/\b(en total|total de|cantidad de|numero de)\b/.test(plano) || (/\bcuant[ao]s\b/.test(plano) && !fechas)) tipo = 'totales';
  else if (/\b(tuve|pasad[ao]s|anteriores|ultimas?|realizad[ao]s|atendi|historial|he tenido)\b/.test(plano)) tipo = 'pasadas';
  else if (/\b(proxim[ao]s?|siguientes?|pendientes?|que vienen?|futur[ao]s?|por venir|agendad[ao]s?)\b/.test(plano)) tipo = 'proximas';
  else if (fechas) tipo = 'citas';
  else if (cliente) tipo = 'proximas';
  else if (/\b(agenda|que tengo|tengo algo|hay algo|mensajes? sin leer)\b/.test(plano)) tipo = 'resumen';
  else tipo = 'proximas';
  return { tipo, periodo: fechas?.periodo ?? null, desde: fechas?.desde ?? null, hasta: fechas?.hasta ?? null, cliente };
}

// Revisión del PO del 02-12-2026: «¿cómo voy?», «dame el reporte», «muéstrame un gráfico de mis reservas».
const PIDE_GRAFICOS = /\b(grafic\w*|reportes?|estadisticas?|metricas?|tendencias?|evolucion|rendimiento|desempeno|balance|como (voy|vamos|me va|me ha ido|ando|estoy)(?! a\b)|como (va|van|ha ido|han ido) (mi|mis|la|las|el|los) (reservas?|citas?|clientes?|resenas?|calificacion|horarios?|mes|semana|consulta|practica|atencion|trabajo|negocio)|dias y horas|me piden mas|mas pedid\w*|mas reservad\w*)\b/;
const TEMAS_PROFESIONAL = [
  [/\b(resenas?|estrellas?|calificaci\w*|opiniones|evaluaci\w*|nota)\b/, 'resenas'],
  [/\b(horarios?|dias y horas|franjas?|lugar(es)?|modalidad|online|presencial|me piden mas|mas pedid\w*|mas reservad\w*)\b/, 'horarios'],
  [/\b(clientes?|pacientes?|personas)\b/, 'clientes'],
  [/\b(reservas?|citas?|cancelaci\w*|canceladas?|asistencia)\b/, 'reservas'],
];
// «¿Dónde veo mis reportes?» o «¿cómo se lee el gráfico?» son preguntas de uso: las responde el modelo.
const PREGUNTA_DE_USO = /\b(donde|como (puedo|hago|se|leo|interpreto)|para que|que significa)\b/;
function temaGraficosProfesional(texto) {
  const plano = sinTildes(texto);
  if (!PIDE_GRAFICOS.test(plano) || PREGUNTA_DE_USO.test(plano)) return null;
  return TEMAS_PROFESIONAL.find(([patron]) => patron.test(plano))?.[1] ?? 'resumen';
}

// Lo que pidió el modelo en consultar_agenda, validado: tipos y períodos conocidos, fechas reales y un nombre corto.
function normalizarConsulta(consulta) {
  const datos = consulta && typeof consulta === 'object' ? consulta : {};
  const tipo = TIPOS_AGENDA.includes(datos.tipo) ? datos.tipo : 'resumen';
  const periodo = PERIODOS_AGENDA.includes(datos.periodo) ? datos.periodo : null;
  let desde = esFecha(datos.desde) ? datos.desde : null;
  let hasta = esFecha(datos.hasta) ? datos.hasta : null;
  if (desde && hasta && desde > hasta) [desde, hasta] = [hasta, desde];
  const cliente = typeof datos.cliente === 'string' && datos.cliente.trim() ? datos.cliente.trim().replace(/\s+/g, ' ').slice(0, 60) : null;
  return { tipo, periodo, desde, hasta, cliente };
}

// Los nombres escritos todo en minúsculas («victoria figueroa») se muestran con mayúscula inicial.
const nombreVisible = (nombre) => {
  const limpio = String(nombre ?? '').trim().replace(/\s+/g, ' ');
  return limpio === limpio.toLowerCase() ? limpio.replace(/(^|\s)(\p{L})/gu, (_, espacio, letra) => espacio + letra.toUpperCase()) : limpio;
};

module.exports = {
  TIPOS_AGENDA, PERIODOS_AGENDA, TEMAS_GRAFICOS_PROFESIONAL, consultaAgendaDeTexto, temaGraficosProfesional, rangoDePeriodo, normalizarConsulta,
  esFecha, sinTildes, nombreVisible,
};
