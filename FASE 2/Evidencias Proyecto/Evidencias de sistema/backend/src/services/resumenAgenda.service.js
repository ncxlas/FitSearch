// Agenda del asistente del profesional. El modelo solo elige qué consultar (función consultar_agenda: tipo, período o
// fechas y cliente); el backend lee la agenda y arma el texto, así la respuesta es exacta y nunca inventa citas
// (como el resumen del día del usuario, SC-47).
// Revisión del PO del 01-12-2026: «¿qué tengo hoy?», «¿tengo reservas por confirmar?».
// Revisión del PO del 02-12-2026: responde lo que se preguntó, no siempre el mismo resumen: la próxima cita aunque sea en
// tres semanas, las citas con un cliente, las de un día o un período, las pasadas, las canceladas y los totales. Cada
// respuesta trae sugerencias para seguir la conversación.
const agenda = require('./agenda.service');
const { normalizarConsulta, rangoDePeriodo, sinTildes, nombreVisible } = require('../utils/agendaPedida');

const VIGENTES = ['pendiente', 'confirmada'];
const SEMANA = 7;
const MAXIMO_LISTA = 8;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NOMBRE_PERIODO = {
  hoy: 'hoy', manana: 'mañana', esta_semana: 'esta semana', proxima_semana: 'la próxima semana', semana_pasada: 'la semana pasada',
  este_mes: 'este mes', proximo_mes: 'el próximo mes', mes_pasado: 'el mes pasado',
};
const PUBLICAR = 'Si quieres recibir reservas, publica horarios en Agenda › Calendario › Publicar horarios.';
const CONFIRMAR = 'Confírmalas en Agenda › Reservas › Por confirmar.';

const sumarDias = (fecha, dias) => new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const titulo = (texto) => texto.split(' ').map(mayuscula).join(' ');
const primerNombre = (nombre) => titulo(String(nombre).trim().split(/\s+/)[0] ?? '');

// «lunes 21 de diciembre» (con el año si no es el de hoy).
function fechaLarga(fecha, hoy) {
  const dia = new Date(`${fecha}T00:00:00Z`);
  const anio = fecha.slice(0, 4) === hoy.slice(0, 4) ? '' : ` de ${fecha.slice(0, 4)}`;
  return `${DIAS[dia.getUTCDay()]} ${dia.getUTCDate()} de ${MESES[dia.getUTCMonth()]}${anio}`;
}
// «hoy», «mañana», «ayer» o «el lunes 21 de diciembre».
function cuando(fecha, hoy) {
  if (fecha === hoy) return 'hoy';
  if (fecha === sumarDias(hoy, 1)) return 'mañana';
  if (fecha === sumarDias(hoy, -1)) return 'ayer';
  return `el ${fechaLarga(fecha, hoy)}`;
}
// «en 19 días» para una cita que viene (no hace falta para hoy ni mañana).
const faltan = (fecha, hoy) => {
  const dias = diasEntre(hoy, fecha);
  return dias > 1 ? `, en ${dias} días` : '';
};

function estadoDe(r) {
  if (r.estado === 'cancelada') {
    const quien = { profesional: ' por ti', usuario: ' por la persona' }[r.canceladaPor] ?? '';
    return `cancelada${quien}`;
  }
  if (r.pasada) return r.estado === 'confirmada' ? 'realizada' : 'no se confirmó a tiempo';
  return r.estado === 'confirmada' ? 'confirmada' : 'por confirmar';
}
const lugarDe = (r) => (r.modalidad === 'online' ? 'online' : r.lugarCita?.nombre ?? null);
const detalle = (r) => `(${[estadoDe(r), lugarDe(r)].filter(Boolean).join(' · ')})`;
const lineaDelDia = (r) => `- ${r.horario.horaInicio} · ${r.usuario.nombre} ${detalle(r)}`;
const lineaConFecha = (r, hoy) => `- ${mayuscula(fechaLarga(r.horario.fecha, hoy))}, ${r.horario.horaInicio} · ${r.usuario.nombre} ${detalle(r)}`;
function lista(citas, hoy, conFecha = true) {
  const lineas = citas.slice(0, MAXIMO_LISTA).map((r) => (conFecha ? lineaConFecha(r, hoy) : lineaDelDia(r))).join('\n');
  return citas.length > MAXIMO_LISTA ? `${lineas}\n\nY ${plural(citas.length - MAXIMO_LISTA, 'más', 'más')}: míralas en Agenda › Reservas.` : lineas;
}
// «Tu próxima cita es con Victoria Figueroa el lunes 21 de diciembre a las 22:22, en 19 días. Está confirmada y es en
// Lugar principal.»
function fraseProxima(r, hoy, inicio = 'Tu próxima cita es') {
  const estado = r.estado === 'confirmada' ? 'Está confirmada' : 'Está por confirmar';
  const lugar = lugarDe(r);
  const donde = lugar === 'online' ? ' y es online' : lugar ? ` y es en ${lugar}` : '';
  return `${inicio} con ${r.usuario.nombre} ${cuando(r.horario.fecha, hoy)} a las ${r.horario.horaInicio}${faltan(r.horario.fecha, hoy)}. ${estado}${donde}.`;
}

// Las reservas del profesional, ordenadas por fecha, con cuáles ya pasaron (una cita de hoy que aún no empieza sigue
// siendo próxima).
async function leerAgenda(usuarioId, ahora) {
  const { reservas } = await agenda.listarReservas({ id: usuarioId, rol: 'profesional' });
  const momento = agenda.ahoraChile(ahora);
  const clave = (r) => `${r.horario.fecha}${r.horario.horaInicio}`;
  const todas = reservas
    .map((r) => ({ ...r, usuario: { ...r.usuario, nombre: nombreVisible(r.usuario.nombre) }, pasada: r.horario.fecha < momento.fecha || (r.horario.fecha === momento.fecha && r.horario.horaInicio < momento.hora) }))
    .sort((a, b) => clave(a).localeCompare(clave(b)) || a.id - b.id);
  return { todas, momento };
}

// Nombres de los clientes que coinciden con lo que escribió («victoria» encuentra a Victoria Figueroa).
function coincideCon(cliente) {
  const buscadas = sinTildes(cliente).split(/\s+/).filter(Boolean);
  return (nombre) => {
    const partes = sinTildes(nombre).split(/\s+/);
    return buscadas.every((buscada) => partes.some((parte) => parte.startsWith(buscada)));
  };
}

function textoPeriodo(consulta, hoy) {
  if (consulta.periodo) return NOMBRE_PERIODO[consulta.periodo];
  if (consulta.desde && consulta.hasta && consulta.desde === consulta.hasta) return `el ${fechaLarga(consulta.desde, hoy)}`;
  if (consulta.desde && consulta.hasta) return `entre el ${fechaLarga(consulta.desde, hoy)} y el ${fechaLarga(consulta.hasta, hoy)}`;
  if (consulta.desde) return `desde el ${fechaLarga(consulta.desde, hoy)}`;
  if (consulta.hasta) return `hasta el ${fechaLarga(consulta.hasta, hoy)}`;
  return '';
}

const sinRepetir = (lista) => [...new Set(lista.filter(Boolean))].slice(0, 3);

// Panorama: hoy, la próxima cita, lo que espera confirmación, la semana y los mensajes sin leer.
function resumen({ todas, momento }) {
  const hoy = momento.fecha;
  const vigentes = todas.filter((r) => VIGENTES.includes(r.estado));
  const proximas = vigentes.filter((r) => !r.pasada);
  const deHoy = vigentes.filter((r) => r.horario.fecha === hoy);
  const porConfirmar = proximas.filter((r) => r.estado === 'pendiente');
  const enLaSemana = proximas.filter((r) => r.horario.fecha <= sumarDias(hoy, SEMANA));
  const siguiente = proximas.find((r) => r.horario.fecha > hoy);
  // Un chat por persona: los mensajes sin leer se cuentan una vez por cliente.
  const sinLeer = [...new Map(todas.map((r) => [r.usuario.id, r.mensajesNoLeidos || 0])).values()].reduce((suma, n) => suma + n, 0);

  const partes = [deHoy.length ? `Hoy tienes ${plural(deHoy.length, 'cita', 'citas')}:\n${deHoy.map(lineaDelDia).join('\n')}` : 'Hoy no tienes citas.'];
  if (siguiente && !deHoy.some((r) => !r.pasada)) partes.push(fraseProxima(siguiente, hoy));
  if (porConfirmar.length) {
    const primeras = porConfirmar.slice(0, 3).map((r) => `${r.usuario.nombre}, ${cuando(r.horario.fecha, hoy)} a las ${r.horario.horaInicio}`);
    partes.push(`Tienes ${plural(porConfirmar.length, 'reserva por confirmar', 'reservas por confirmar')}: ${primeras.join('; ')}${porConfirmar.length > 3 ? '; y otras más' : ''}. ${CONFIRMAR}`);
  } else if (proximas.length) {
    partes.push('No hay reservas esperando tu confirmación.');
  }
  if (!proximas.length) partes.push(`No tienes citas próximas. ${PUBLICAR}`);
  else if (enLaSemana.length) partes.push(`En los próximos ${SEMANA} días tienes ${plural(enLaSemana.length, 'cita', 'citas')} (contando las de hoy que aún no empiezan)${proximas.length > enLaSemana.length ? `, y ${plural(proximas.length, 'cita próxima', 'citas próximas')} en total` : ''}.`);
  else if (proximas.length > 1) partes.push(`En los próximos ${SEMANA} días no tienes citas; en total tienes ${proximas.length} citas próximas.`);
  if (sinLeer) partes.push(`Tienes ${plural(sinLeer, 'mensaje sin leer', 'mensajes sin leer')} de tus clientes en Mensajes.`);
  return {
    texto: partes.join('\n\n'),
    sugerencias: sinRepetir([
      porConfirmar.length && 'Llévame a las reservas por confirmar',
      proximas.length > 1 ? '¿Cuáles son todas mis próximas citas?' : '¿Cómo publico mis horarios?',
      'Muéstrame cómo voy este mes',
    ]),
    datos: { hoy: deHoy.length, porConfirmar: porConfirmar.length, semana: enLaSemana.length, proximas: proximas.length, sinLeer },
  };
}

// La consulta ya validada, sobre la agenda leída. Devuelve { texto, sugerencias, datos }.
function responderConsulta(agendaLeida, pedida) {
  const consulta = normalizarConsulta(pedida);
  const { todas, momento } = agendaLeida;
  const hoy = momento.fecha;
  const rango = consulta.periodo ? rangoDePeriodo(consulta.periodo, hoy) : { desde: consulta.desde, hasta: consulta.hasta };
  const conRango = Boolean(rango.desde || rango.hasta);
  // «¿Qué tengo hoy?»: el panorama del día, con lo que viene después.
  if (consulta.tipo === 'resumen' || (consulta.periodo === 'hoy' && consulta.tipo === 'citas' && !consulta.cliente)) return resumen(agendaLeida);

  let base = todas;
  let conQuien = '';
  let nombreCliente = null;
  if (consulta.cliente) {
    const coincide = coincideCon(consulta.cliente);
    base = todas.filter((r) => coincide(r.usuario.nombre));
    const nombres = [...new Set(base.map((r) => r.usuario.nombre))];
    if (!nombres.length) {
      return {
        texto: `No encontré a «${titulo(consulta.cliente)}» entre las personas que han reservado contigo. Revisa cómo está escrito el nombre o búscalo en Clientes.`,
        sugerencias: ['¿Cuáles son mis próximas citas?', 'Llévame a Clientes'],
        datos: { citas: 0, clientes: 0 },
      };
    }
    nombreCliente = nombres.length === 1 ? nombres[0] : null;
    conQuien = nombreCliente ? ` con ${nombreCliente}` : ` con ${titulo(consulta.cliente)}`;
    if (nombres.length > 1) conQuien += ` (encontré a ${nombres.length}: ${nombres.join(', ')})`;
  }
  const enRango = (r) => (!rango.desde || r.horario.fecha >= rango.desde) && (!rango.hasta || r.horario.fecha <= rango.hasta);
  const periodo = textoPeriodo({ ...consulta, ...(consulta.periodo ? {} : rango) }, hoy);
  const enPeriodo = periodo ? ` ${periodo}` : '';
  const proximasTodas = todas.filter((r) => VIGENTES.includes(r.estado) && !r.pasada);
  const siguienteGeneral = proximasTodas[0];
  const sobreCliente = nombreCliente ? `¿Qué citas he tenido con ${primerNombre(nombreCliente)}?` : null;
  const responderCon = (texto, sugerencias, datos = {}) => ({ texto, sugerencias: sinRepetir(sugerencias), datos });

  if (consulta.tipo === 'proximas' || (consulta.tipo === 'citas' && !conRango)) {
    const citas = base.filter((r) => VIGENTES.includes(r.estado) && !r.pasada && enRango(r));
    const pendientes = citas.filter((r) => r.estado === 'pendiente').length;
    const sugerencias = [pendientes && 'Llévame a las reservas por confirmar', sobreCliente, '¿Qué tengo la próxima semana?', 'Muéstrame cómo van mis reservas'];
    if (!citas.length) {
      const partes = [`No tienes citas próximas${conQuien}${enPeriodo}.`];
      if (consulta.cliente) {
        const ultima = [...base].reverse().find((r) => r.pasada && r.estado !== 'cancelada');
        if (ultima) partes.push(`La última fue ${cuando(ultima.horario.fecha, hoy)} a las ${ultima.horario.horaInicio} ${detalle(ultima)}.`);
        else if (base.every((r) => r.estado === 'cancelada')) partes.push(`Las reservas${conQuien} están canceladas.`);
      }
      if (siguienteGeneral && (conRango || consulta.cliente)) partes.push(fraseProxima(siguienteGeneral, hoy, 'Tu próxima cita en general es'));
      if (!siguienteGeneral) partes.push(PUBLICAR);
      return responderCon(partes.join(' '), siguienteGeneral ? sugerencias : ['¿Cómo publico mis horarios?', 'Dame ideas para conseguir más reservas'], { citas: 0 });
    }
    if (citas.length === 1) {
      const unica = !conRango && !consulta.cliente ? ' Es la única cita que tienes agendada.' : '';
      return responderCon(`${fraseProxima(citas[0], hoy, `Tu próxima cita${conRango ? enPeriodo : ''} es`)}${unica}`, sugerencias, { citas: 1 });
    }
    const partes = [`Tienes ${plural(citas.length, 'cita próxima', 'citas próximas')}${conQuien}${enPeriodo}:\n${lista(citas, hoy)}`];
    if (pendientes) partes.push(`${pendientes === 1 ? 'Una está' : `${pendientes} están`} por confirmar. ${CONFIRMAR}`);
    return responderCon(partes.join('\n\n'), sugerencias, { citas: citas.length, porConfirmar: pendientes });
  }

  if (consulta.tipo === 'por_confirmar') {
    const citas = base.filter((r) => r.estado === 'pendiente' && !r.pasada && enRango(r));
    if (!citas.length) {
      const partes = [`No tienes reservas esperando tu confirmación${conQuien}${enPeriodo}.`];
      if (siguienteGeneral) partes.push(fraseProxima(siguienteGeneral, hoy));
      else partes.push(`Tampoco tienes citas próximas. ${PUBLICAR}`);
      return responderCon(partes.join(' '), ['¿Cuáles son mis próximas citas?', 'Muéstrame cómo van mis reservas'], { porConfirmar: 0 });
    }
    return responderCon(
      `Tienes ${plural(citas.length, 'reserva por confirmar', 'reservas por confirmar')}${conQuien}${enPeriodo}:\n${lista(citas, hoy)}\n\n${CONFIRMAR}`,
      ['Llévame a las reservas por confirmar', '¿Cómo confirmo una reserva?', '¿Cuáles son mis próximas citas?'],
      { porConfirmar: citas.length },
    );
  }

  if (consulta.tipo === 'citas') {
    const citas = base.filter((r) => r.estado !== 'cancelada' && enRango(r));
    const canceladas = base.filter((r) => r.estado === 'cancelada' && enRango(r)).length;
    const yaPaso = rango.hasta && rango.hasta < hoy;
    const notaCanceladas = canceladas ? ` (además, ${canceladas === 1 ? 'se canceló 1' : `se cancelaron ${canceladas}`})` : '';
    const sugerencias = [sobreCliente, '¿Cuál es mi próxima cita?', '¿Tengo reservas por confirmar?', 'Llévame al calendario'];
    if (!citas.length) {
      const partes = [`${mayuscula(periodo)} no ${yaPaso ? 'tuviste' : 'tienes'} citas${conQuien}${notaCanceladas}.`];
      if (!yaPaso && siguienteGeneral) partes.push(fraseProxima(siguienteGeneral, hoy));
      else if (!yaPaso) partes.push(`No tienes citas próximas. ${PUBLICAR}`);
      return responderCon(partes.join(' '), sugerencias, { citas: 0 });
    }
    const verbo = yaPaso ? 'tuviste' : 'tienes';
    const unDia = rango.desde && rango.desde === rango.hasta;
    return responderCon(
      `${mayuscula(periodo)} ${verbo} ${plural(citas.length, 'cita', 'citas')}${conQuien}${notaCanceladas}:\n${unDia ? citas.map(lineaDelDia).join('\n') : lista(citas, hoy)}`,
      sugerencias,
      { citas: citas.length },
    );
  }

  if (consulta.tipo === 'pasadas') {
    const citas = base.filter((r) => r.estado !== 'cancelada' && r.pasada && enRango(r)).reverse();
    const sugerencias = [sobreCliente ? null : '¿Cuántas citas tengo en total?', '¿Cuál es mi próxima cita?', 'Muéstrame cómo van mis reservas'];
    if (!citas.length) {
      // «¿Cuándo la atendí por última vez?» de alguien que aún no viene: cuándo es su primera cita.
      const primera = nombreCliente && !conRango ? base.find((r) => VIGENTES.includes(r.estado) && !r.pasada) : null;
      const texto = primera
        ? `Aún no has atendido a ${nombreCliente}: su primera cita es ${cuando(primera.horario.fecha, hoy)} a las ${primera.horario.horaInicio}${faltan(primera.horario.fecha, hoy)} ${detalle(primera)}.`
        : `No tienes citas pasadas${conQuien}${enPeriodo}.`;
      return responderCon(texto, sugerencias, { citas: 0 });
    }
    const realizadas = citas.filter((r) => r.estado === 'confirmada').length;
    const partes = [`Tu última cita${conQuien}${enPeriodo} fue ${cuando(citas[0].horario.fecha, hoy)} a las ${citas[0].horario.horaInicio}${nombreCliente ? '' : ` con ${citas[0].usuario.nombre}`} ${detalle(citas[0])}.`];
    if (citas.length > 1) {
      const sinConfirmar = citas.length - realizadas;
      partes.push(`En total ${plural(citas.length, 'cita pasada', 'citas pasadas')}: ${plural(realizadas, 'realizada', 'realizadas')}${sinConfirmar ? ` y ${sinConfirmar} que no se ${sinConfirmar === 1 ? 'confirmó' : 'confirmaron'} a tiempo` : ''}. Las más recientes:\n${lista(citas, hoy)}`);
    }
    return responderCon(partes.join('\n\n'), sugerencias, { citas: citas.length, realizadas });
  }

  if (consulta.tipo === 'canceladas') {
    const citas = base.filter((r) => r.estado === 'cancelada' && enRango(r)).reverse();
    const sugerencias = ['Muéstrame cómo van mis reservas', '¿Cuál es mi próxima cita?'];
    if (!citas.length) return responderCon(`No tienes citas canceladas${conQuien}${enPeriodo}.`, sugerencias, { canceladas: 0 });
    return responderCon(`Tienes ${plural(citas.length, 'cita cancelada', 'citas canceladas')}${conQuien}${enPeriodo}:\n${lista(citas, hoy)}`, sugerencias, { canceladas: citas.length });
  }

  // totales
  const citas = base.filter(enRango);
  if (!citas.length) {
    return responderCon(`Aún no tienes reservas${conQuien}${enPeriodo}. ${PUBLICAR}`, ['¿Cómo publico mis horarios?', 'Dame ideas para conseguir más reservas'], { total: 0 });
  }
  const cuenta = (filtro) => citas.filter(filtro).length;
  const confirmadas = cuenta((r) => r.estado === 'confirmada' && !r.pasada);
  const pendientes = cuenta((r) => r.estado === 'pendiente' && !r.pasada);
  const realizadas = cuenta((r) => r.estado === 'confirmada' && r.pasada);
  const sinConfirmar = cuenta((r) => r.estado === 'pendiente' && r.pasada);
  const canceladas = cuenta((r) => r.estado === 'cancelada');
  const proximas = confirmadas + pendientes;
  const detalleProximas = confirmadas && pendientes
    ? `${plural(confirmadas, 'confirmada', 'confirmadas')} y ${pendientes} por confirmar`
    : confirmadas ? (confirmadas === 1 ? 'confirmada' : 'confirmadas') : 'por confirmar';
  const partes = [
    proximas && `${plural(proximas, 'próxima', 'próximas')} (${detalleProximas})`,
    realizadas && plural(realizadas, 'realizada', 'realizadas'),
    sinConfirmar && `${sinConfirmar} que no se ${sinConfirmar === 1 ? 'confirmó' : 'confirmaron'} a tiempo`,
    canceladas && plural(canceladas, 'cancelada', 'canceladas'),
  ].filter(Boolean);
  const unir = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : items[0]);
  const clientes = new Set(citas.map((r) => r.usuario.id)).size;
  const texto = [
    `En total tienes ${plural(citas.length, 'reserva', 'reservas')}${conQuien}${enPeriodo}: ${unir(partes)}.`,
    !consulta.cliente && clientes > 1 ? `Son con ${clientes} clientes distintos.` : '',
    siguienteGeneral ? fraseProxima(consulta.cliente ? citas.find((r) => VIGENTES.includes(r.estado) && !r.pasada) ?? siguienteGeneral : siguienteGeneral, hoy) : '',
  ].filter(Boolean).join(' ');
  return responderCon(texto, [pendientes && 'Llévame a las reservas por confirmar', 'Muéstrame cómo van mis reservas', '¿Cuál fue mi última cita?'], {
    total: citas.length, proximas, realizadas, sinConfirmar, canceladas, clientes,
  });
}

async function consultarAgenda(usuarioId, consulta, ahora = new Date()) {
  return responderConsulta(await leerAgenda(usuarioId, ahora), consulta);
}

// El panorama de siempre («¿qué tengo hoy?»).
const resumenAgenda = (usuarioId, ahora = new Date()) => consultarAgenda(usuarioId, { tipo: 'resumen' }, ahora);

module.exports = { consultarAgenda, resumenAgenda, responderConsulta };
