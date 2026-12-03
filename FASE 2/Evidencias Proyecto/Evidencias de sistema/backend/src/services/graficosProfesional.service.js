// Gráficos del asistente del profesional (revisión del PO del 02-12-2026): si pregunta cómo va («¿cómo voy?», «dame el
// reporte», «muéstrame mis reservas»), la respuesta trae cifras y gráficos de su propia actividad (las mismas reservas y
// reseñas de su Agenda y sus Reportes) y un comentario escrito por FitSearch con esas cifras, para que las palabras y los
// gráficos digan siempre lo mismo. El comentario no nombra a sus clientes; lo que se guarda en el mensaje es la foto de
// ese momento.
const agenda = require('./agenda.service');
const actividad = require('../models/actividadProfesional.model');
const { fechaEnChile, sumarDias, lunesDeLaSemana } = require('../utils/fechaChile');
const { TEMAS_GRAFICOS_PROFESIONAL, nombreVisible } = require('../utils/agendaPedida');

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const VIGENTES = ['pendiente', 'confirmada'];
const REFERENCIA = 'los 30 días anteriores';
const PUBLICAR = 'publica horarios en Agenda › Calendario › Publicar horarios';
// Cómo se nombra cada estado en el comentario (una o varias citas).
const NOMBRE_ESTADO = {
  realizadas: ['realizada', 'realizadas'], confirmadas: ['confirmada', 'confirmadas'], pendientes: ['por confirmar', 'por confirmar'],
  sinConfirmar: ['no confirmada a tiempo', 'no confirmadas a tiempo'], canceladas: ['cancelada', 'canceladas'],
};
const unir = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : items[0]);
const SERIES_ESTADO = [
  ['realizadas', 'Realizadas'], ['confirmadas', 'Confirmadas'], ['pendientes', 'Por confirmar'], ['sinConfirmar', 'No confirmadas a tiempo'], ['canceladas', 'Canceladas'],
];
const FRANJAS = [['Mañana', 'antes de las 12:00', (h) => h < '12:00'], ['Tarde', 'de 12:00 a 18:00', (h) => h >= '12:00' && h < '18:00'], ['Noche', 'desde las 18:00', (h) => h >= '18:00']];

const corta = (fecha) => `${Number(fecha.slice(8, 10))} ${MESES[Number(fecha.slice(5, 7)) - 1]}`;
const larga = (fecha) => `${Number(fecha.slice(8, 10))} de ${MESES_LARGOS[Number(fecha.slice(5, 7)) - 1]}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const decimal = (n) => String(n).replace('.', ',');
const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const entre = (fecha, [desde, hasta]) => fecha >= desde && fecha <= hasta;
function comparacion(actual, anterior) {
  const diferencia = actual - anterior;
  if (diferencia === 0) return `igual que ${REFERENCIA}`;
  return `${Math.abs(diferencia)} ${diferencia > 0 ? 'más' : 'menos'} que ${REFERENCIA}`;
}
const mayor = (filas) => filas.reduce((mejor, fila) => (fila.valor > mejor.valor ? fila : mejor), filas[0]);

function contar(citas) {
  const cuenta = { realizadas: 0, confirmadas: 0, pendientes: 0, sinConfirmar: 0, canceladas: 0 };
  for (const c of citas) {
    if (c.estado === 'cancelada') cuenta.canceladas += 1;
    else if (c.estado === 'confirmada') cuenta[c.pasada ? 'realizadas' : 'confirmadas'] += 1;
    else cuenta[c.pasada ? 'sinConfirmar' : 'pendientes'] += 1;
  }
  return cuenta;
}

async function leerDatos(usuarioId, ahora) {
  const [{ reservas }, ficha] = await Promise.all([
    agenda.listarReservas({ id: usuarioId, rol: 'profesional' }),
    actividad.fichaDe(usuarioId).catch(() => null),
  ]);
  const resenas = ficha ? await actividad.resenas(ficha.id) : [];
  const momento = agenda.ahoraChile(ahora);
  const hoy = momento.fecha;
  const citas = reservas.map((r) => ({
    ...r,
    pasada: r.horario.fecha < hoy || (r.horario.fecha === hoy && r.horario.horaInicio < momento.hora),
    creada: fechaEnChile(new Date(r.fechaCreacion)),
  }));
  return {
    hoy,
    citas,
    resenas: resenas.map((r) => ({ puntaje: r.puntaje, fecha: fechaEnChile(new Date(r.fechaCreacion)) })),
    ultimos30: [sumarDias(hoy, -29), hoy],
    anteriores30: [sumarDias(hoy, -59), sumarDias(hoy, -30)],
  };
}

// Citas por semana: las 5 anteriores, la actual y las 2 siguientes, por el estado de cada cita.
function graficoSemanas({ citas, hoy }) {
  const lunesActual = lunesDeLaSemana(hoy);
  const grupos = Array.from({ length: 8 }, (_, i) => {
    const inicio = sumarDias(lunesActual, (i - 5) * 7);
    const fin = sumarDias(inicio, 6);
    return { clave: inicio, etiqueta: corta(inicio), titulo: `Semana del ${larga(inicio)}`, actual: inicio === lunesActual, ...contar(citas.filter((c) => entre(c.horario.fecha, [inicio, fin]))) };
  });
  const series = SERIES_ESTADO.filter(([clave]) => grupos.some((g) => g[clave] > 0)).map(([clave, nombre]) => ({ clave, nombre }));
  return series.length ? [{ tipo: 'columnas', titulo: 'Citas por semana', unidad: ['cita', 'citas'], series, grupos }] : [];
}

const promedioDe = (resenas) => (resenas.length ? Math.round((resenas.reduce((s, r) => s + r.puntaje, 0) / resenas.length) * 10) / 10 : null);
const primeraReservaPorCliente = (citas) => citas.reduce((mapa, c) => {
  if (!mapa.has(c.usuario.id) || c.creada < mapa.get(c.usuario.id)) mapa.set(c.usuario.id, c.creada);
  return mapa;
}, new Map());
const proximasDe = (citas) => citas.filter((c) => VIGENTES.includes(c.estado) && !c.pasada)
  .sort((a, b) => `${a.horario.fecha}${a.horario.horaInicio}`.localeCompare(`${b.horario.fecha}${b.horario.horaInicio}`));

function resumen(datos) {
  const { citas, resenas, ultimos30, anteriores30 } = datos;
  const realizadas = (rango) => citas.filter((c) => c.estado === 'confirmada' && c.pasada && entre(c.horario.fecha, rango)).length;
  const recibidas = (rango) => citas.filter((c) => entre(c.creada, rango)).length;
  const primeras = [...primeraReservaPorCliente(citas).values()];
  const nuevos = (rango) => primeras.filter((fecha) => entre(fecha, rango)).length;
  const [r30, rAnt, rec30, recAnt, n30, nAnt] = [realizadas(ultimos30), realizadas(anteriores30), recibidas(ultimos30), recibidas(anteriores30), nuevos(ultimos30), nuevos(anteriores30)];
  const proximas = proximasDe(citas);
  const pendientes = proximas.filter((c) => c.estado === 'pendiente').length;
  const promedio = promedioDe(resenas);
  const texto = [
    `En los últimos 30 días tuviste ${plural(r30, 'cita realizada', 'citas realizadas')} (${comparacion(r30, rAnt)}), recibiste ${plural(rec30, 'reserva', 'reservas')} `
      + `(${comparacion(rec30, recAnt)}) y ${n30 === 1 ? 'llegó 1 cliente nuevo' : `llegaron ${n30} clientes nuevos`}.`,
    proximas.length
      ? `Tienes ${plural(proximas.length, 'cita próxima', 'citas próximas')}; la más cercana es el ${larga(proximas[0].horario.fecha)} a las ${proximas[0].horario.horaInicio}.`
      : `No tienes citas próximas: ${PUBLICAR} para recibir reservas.`,
    pendientes ? `${pendientes === 1 ? 'Una reserva espera' : `${pendientes} reservas esperan`} tu confirmación.` : '',
    promedio !== null ? `Tu calificación es ${decimal(promedio)} de 5 con ${plural(resenas.length, 'reseña', 'reseñas')}.` : '',
  ].filter(Boolean).join(' ');
  return {
    titulo: 'Así vas',
    periodo: 'Últimos 30 días, comparados con los 30 anteriores',
    cifras: [
      { etiqueta: 'Citas realizadas', valor: r30, delta: r30 - rAnt },
      { etiqueta: 'Reservas recibidas', valor: rec30, delta: rec30 - recAnt },
      { etiqueta: 'Clientes nuevos', valor: n30, delta: n30 - nAnt },
      { etiqueta: 'Calificación', valor: promedio ?? 'Sin reseñas', ...(promedio !== null && { detalle: `de 5, con ${plural(resenas.length, 'reseña', 'reseñas')}` }) },
    ],
    graficos: graficoSemanas(datos),
    texto,
  };
}

function lugaresDe(citas) {
  const porLugar = new Map();
  for (const c of citas) {
    const lugar = c.modalidad === 'online' ? 'Online' : c.lugarCita?.nombre ?? 'Presencial';
    porLugar.set(lugar, (porLugar.get(lugar) ?? 0) + 1);
  }
  return [...porLugar].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor);
}

function reservas(datos) {
  const { citas, ultimos30, anteriores30 } = datos;
  const total = contar(citas);
  const recibidas = (rango) => citas.filter((c) => entre(c.creada, rango)).length;
  const deCitas = (rango) => citas.filter((c) => entre(c.horario.fecha, rango));
  const [rec30, recAnt] = [recibidas(ultimos30), recibidas(anteriores30)];
  const canceladas30 = deCitas(ultimos30).filter((c) => c.estado === 'cancelada').length;
  const canceladasAnt = deCitas(anteriores30).filter((c) => c.estado === 'cancelada').length;
  const tasa = deCitas(ultimos30).length ? Math.round((canceladas30 / deCitas(ultimos30).length) * 100) : null;
  const filasEstado = SERIES_ESTADO.map(([clave, etiqueta]) => ({ clave, etiqueta, valor: total[clave] })).filter((f) => f.valor > 0);
  const lugares = lugaresDe(citas.filter((c) => c.estado !== 'cancelada'));
  const texto = citas.length
    ? [
      `Has recibido ${plural(citas.length, 'reserva', 'reservas')} en FitSearch: ${unir(filasEstado.map((f) => `${f.valor} ${NOMBRE_ESTADO[f.clave][f.valor === 1 ? 0 : 1]}`))}.`,
      `En los últimos 30 días recibiste ${plural(rec30, 'reserva', 'reservas')} (${comparacion(rec30, recAnt)})`
        + `${tasa === null ? '' : canceladas30 ? ` y ${canceladas30 === 1 ? 'se canceló 1 cita' : `se cancelaron ${canceladas30} citas`} (${tasa} %)` : ' y no se canceló ninguna cita'}.`,
      total.pendientes ? `${total.pendientes === 1 ? 'Una reserva espera' : `${total.pendientes} reservas esperan`} tu confirmación en Agenda › Reservas › Por confirmar.` : '',
    ].filter(Boolean).join(' ')
    : `Aún no tienes reservas. Para recibirlas, ${PUBLICAR}.`;
  return {
    titulo: 'Tus reservas',
    periodo: 'Por semana y en total; las cifras comparan los últimos 30 días con los 30 anteriores',
    cifras: [
      { etiqueta: 'Reservas recibidas', valor: rec30, delta: rec30 - recAnt, detalle: 'Últimos 30 días' },
      { etiqueta: 'Por confirmar', valor: total.pendientes, detalle: 'Ahora' },
      { etiqueta: 'Canceladas', valor: canceladas30, delta: canceladas30 - canceladasAnt, subirEsBueno: false, detalle: tasa !== null ? `${tasa} % de las citas de los últimos 30 días` : 'Últimos 30 días' },
    ],
    graficos: [
      ...graficoSemanas(datos),
      ...(filasEstado.length ? [{ tipo: 'barras', titulo: 'Reservas según su estado', filas: filasEstado.map(({ etiqueta, valor }) => ({ etiqueta, valor })) }] : []),
      ...(lugares.length > 1 ? [{ tipo: 'barras', titulo: 'Citas por lugar', filas: lugares }] : []),
    ],
    texto,
  };
}

function clientes(datos) {
  const { citas, hoy, ultimos30, anteriores30 } = datos;
  const porCliente = new Map();
  for (const c of citas) {
    const cliente = porCliente.get(c.usuario.id) ?? { nombre: nombreVisible(c.usuario.nombre), citas: 0, proxima: false };
    if (c.estado !== 'cancelada') cliente.citas += 1;
    if (VIGENTES.includes(c.estado) && !c.pasada) cliente.proxima = true;
    porCliente.set(c.usuario.id, cliente);
  }
  const primeras = [...primeraReservaPorCliente(citas).values()];
  const nuevos = (rango) => primeras.filter((fecha) => entre(fecha, rango)).length;
  const [n30, nAnt] = [nuevos(ultimos30), nuevos(anteriores30)];
  const lista = [...porCliente.values()];
  const vuelven = lista.filter((c) => c.citas >= 2).length;
  const conProxima = lista.filter((c) => c.proxima).length;
  const meses = Array.from({ length: 6 }, (_, i) => {
    const base = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 6 + i, 1));
    const clave = base.toISOString().slice(0, 7);
    const mes = base.getUTCMonth();
    return { clave, etiqueta: MESES[mes], titulo: `${MESES_LARGOS[mes]} de ${base.getUTCFullYear()}`, actual: clave === hoy.slice(0, 7), nuevos: primeras.filter((f) => f.startsWith(clave)).length };
  });
  const top = lista.filter((c) => c.citas > 0).sort((a, b) => b.citas - a.citas || a.nombre.localeCompare(b.nombre, 'es')).slice(0, 5);
  const texto = lista.length
    ? [
      `Tienes ${plural(lista.length, 'cliente', 'clientes')} en FitSearch; ${n30 === 1 ? 'llegó 1 nuevo' : `llegaron ${n30} nuevos`} en los últimos 30 días (${comparacion(n30, nAnt)}).`,
      vuelven ? `${vuelven === 1 ? '1 volvió a reservar contigo (tiene' : `${vuelven} volvieron a reservar contigo (tienen`} 2 o más citas).` : 'Todavía ninguno ha vuelto a reservar contigo.',
      conProxima ? `${conProxima === 1 ? '1 tiene' : `${conProxima} tienen`} una cita próxima.` : '',
    ].filter(Boolean).join(' ')
    : `Aún no tienes clientes. Para recibir reservas, ${PUBLICAR}.`;
  return {
    titulo: 'Tus clientes',
    periodo: 'Clientes nuevos por mes en los últimos 6 meses',
    cifras: [
      { etiqueta: 'Clientes', valor: lista.length, detalle: 'Total' },
      { etiqueta: 'Clientes nuevos', valor: n30, delta: n30 - nAnt, detalle: 'Últimos 30 días' },
      { etiqueta: 'Vuelven a reservar', valor: vuelven, detalle: 'Con 2 o más citas' },
    ],
    graficos: [
      ...(primeras.length ? [{ tipo: 'columnas', titulo: 'Clientes nuevos por mes', unidad: ['cliente nuevo', 'clientes nuevos'], series: [{ clave: 'nuevos', nombre: 'Clientes nuevos' }], grupos: meses }] : []),
      ...(top.length ? [{ tipo: 'barras', titulo: 'Clientes con más citas', filas: top.map((c) => ({ etiqueta: c.nombre, valor: c.citas })) }] : []),
    ],
    texto,
  };
}

function resenas({ resenas: lista, ultimos30, anteriores30 }) {
  const promedio = promedioDe(lista);
  const [r30, rAnt] = [lista.filter((r) => entre(r.fecha, ultimos30)).length, lista.filter((r) => entre(r.fecha, anteriores30)).length];
  const filas = [5, 4, 3, 2, 1].map((n) => ({ etiqueta: plural(n, 'estrella', 'estrellas'), valor: lista.filter((r) => r.puntaje === n).length }));
  const comun = mayor(filas);
  const texto = lista.length
    ? `Tu calificación promedio es ${decimal(promedio)} de 5 con ${plural(lista.length, 'reseña', 'reseñas')}; ${r30 === 1 ? 'llegó 1' : `llegaron ${r30}`} en los últimos 30 días `
      + `(${comparacion(r30, rAnt)}). Lo más común es que te den ${comun.etiqueta} (${plural(comun.valor, 'reseña', 'reseñas')}).`
    : 'Aún no tienes reseñas. Cuando tus clientes te evalúen, aquí verás tu calificación y cuántas estrellas te dan.';
  return {
    titulo: 'Tus reseñas',
    periodo: 'Todas tus reseñas; la cifra de nuevas compara los últimos 30 días con los 30 anteriores',
    cifras: [
      { etiqueta: 'Calificación', valor: promedio ?? 'Sin reseñas', ...(promedio !== null && { detalle: 'de 5' }) },
      { etiqueta: 'Reseñas', valor: lista.length, detalle: 'Total' },
      { etiqueta: 'Reseñas nuevas', valor: r30, delta: r30 - rAnt, detalle: 'Últimos 30 días' },
    ],
    graficos: lista.length ? [{ tipo: 'barras', titulo: 'Reseñas por estrellas', filas }] : [],
    texto,
  };
}

function horarios({ citas }) {
  const activas = citas.filter((c) => c.estado !== 'cancelada');
  const porDia = DIAS.map((dia, i) => ({ etiqueta: mayuscula(dia), valor: activas.filter((c) => (new Date(`${c.horario.fecha}T00:00:00Z`).getUTCDay() + 6) % 7 === i).length }));
  const porFranja = FRANJAS.map(([etiqueta, detalle, es]) => ({ etiqueta, detalle, valor: activas.filter((c) => es(c.horario.horaInicio)).length }));
  const lugares = lugaresDe(activas);
  if (!activas.length) {
    return {
      titulo: 'Tus días y horas', periodo: 'Todas tus citas', cifras: [], graficos: [],
      texto: `Aún no tienes citas para saber qué días y horas te piden más. Para recibir reservas, ${PUBLICAR}.`,
    };
  }
  const dia = mayor(porDia);
  const franja = mayor(porFranja);
  const online = activas.filter((c) => c.modalidad === 'online').length;
  const texto = [
    `El día con más citas es el ${dia.etiqueta.toLowerCase()} (${plural(dia.valor, 'cita', 'citas')}) y la franja más pedida es la ${franja.etiqueta.toLowerCase()}, ${franja.detalle} (${plural(franja.valor, 'cita', 'citas')}).`,
    online ? `${Math.round((online / activas.length) * 100)} % de tus citas son online.` : '',
    'Publicar más horarios en esos días y horas puede ayudarte a recibir más reservas.',
  ].filter(Boolean).join(' ');
  return {
    titulo: 'Tus días y horas',
    periodo: 'Todas tus citas, sin contar las canceladas',
    cifras: [
      { etiqueta: 'Día con más citas', valor: dia.etiqueta, detalle: plural(dia.valor, 'cita', 'citas') },
      { etiqueta: 'Franja más pedida', valor: franja.etiqueta, detalle: `${franja.detalle}, ${plural(franja.valor, 'cita', 'citas')}` },
      { etiqueta: 'Citas online', valor: online, detalle: `de ${plural(activas.length, 'cita', 'citas')}` },
    ],
    graficos: [
      { tipo: 'barras', titulo: 'Citas por día de la semana', filas: porDia },
      { tipo: 'barras', titulo: 'Citas por franja horaria', filas: porFranja.map(({ etiqueta, valor }) => ({ etiqueta, valor })) },
      ...(lugares.length > 1 ? [{ tipo: 'barras', titulo: 'Citas por lugar', filas: lugares }] : []),
    ],
    texto,
  };
}

const POR_TEMA = { resumen, reservas, clientes, resenas, horarios };

// Devuelve { tema, titulo, periodo, cifras, graficos, texto } o null si el tema no existe.
async function graficos(usuarioId, tema, ahora = new Date()) {
  if (!TEMAS_GRAFICOS_PROFESIONAL.includes(tema)) return null;
  return { tema, ...POR_TEMA[tema](await leerDatos(usuarioId, ahora)) };
}

module.exports = { graficos };
