// Gráficos del asistente del administrador (revisión del PO del 02-12-2026): si pregunta cómo va la plataforma o un tema,
// la respuesta trae cifras y gráficos (los mismos datos de su Inicio y sus Reportes) y un comentario breve escrito por
// FitSearch con esas cifras, para que las palabras y los gráficos digan siempre lo mismo. Todo son cifras agregadas: nunca
// nombres ni datos de una persona. Lo que se guarda en el mensaje es la foto de ese momento.
const estadisticas = require('./estadisticasAdmin.service');
const { opiniones } = require('./opinionesAsistente.service');
const { TEMAS_GRAFICOS } = require('../utils/graficosPedidos');

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const corta = (fecha) => `${Number(fecha.slice(8, 10))} ${MESES[Number(fecha.slice(5, 7)) - 1]}`;
const larga = (fecha) => `${Number(fecha.slice(8, 10))} de ${MESES_LARGOS[Number(fecha.slice(5, 7)) - 1]}`;
const diaDe = (fecha) => DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()];

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// «3 más que la semana anterior», «2 menos…» o «igual que…».
function comparacion(actual, anterior, referencia) {
  const diferencia = actual - anterior;
  if (diferencia === 0) return `igual que ${referencia}`;
  return `${Math.abs(diferencia)} ${diferencia > 0 ? 'más' : 'menos'} que ${referencia}`;
}
// Etiquetas de los grupos de los reportes: semanas (por su lunes) o meses.
const grupoVisible = (grupo, hoy) => {
  const mensual = grupo.clave.length === 7;
  const mes = Number(grupo.clave.slice(5, 7)) - 1;
  return {
    clave: grupo.clave,
    etiqueta: mensual ? MESES[mes] : corta(grupo.clave),
    titulo: mensual ? `${MESES_LARGOS[mes]} de ${grupo.clave.slice(0, 4)}` : `Semana del ${larga(grupo.clave)}`,
    actual: grupo.hasta >= hoy,
  };
};
const mayor = (filas, valorDe) => filas.reduce((mejor, fila) => (valorDe(fila) > valorDe(mejor) ? fila : mejor), filas[0]);

// Últimos 7 días frente a los 7 anteriores (lo mismo que el Inicio del administrador).
function semana({ hoy, cifras, actividad, cola }) {
  const dias = actividad.slice(-7).map((dia) => ({
    clave: dia.fecha, etiqueta: corta(dia.fecha), titulo: `${diaDe(dia.fecha)} ${larga(dia.fecha)}`, actual: dia.fecha === hoy, ...dia,
  }));
  const total = (dia) => dia.cuentas + dia.reservas + dia.resenas;
  const pico = mayor(dias, total);
  const ref = 'los 7 días anteriores';
  const texto = [
    `En los últimos 7 días hubo ${plural(cifras.cuentas.actual, 'cuenta nueva', 'cuentas nuevas')} (${comparacion(cifras.cuentas.actual, cifras.cuentas.anterior, ref)}), `
      + `${plural(cifras.reservas.actual, 'reserva', 'reservas')} (${comparacion(cifras.reservas.actual, cifras.reservas.anterior, ref)}), `
      + `${plural(cifras.resenas.actual, 'reseña', 'reseñas')} y ${plural(cifras.preguntas.actual, 'pregunta', 'preguntas')} a los asistentes `
      + `(${comparacion(cifras.preguntas.actual, cifras.preguntas.anterior, ref)}).`,
    total(pico) > 0 ? `El día con más actividad fue el ${pico.titulo}, con ${plural(total(pico), 'registro', 'registros')}.` : 'No hubo cuentas nuevas, reservas ni reseñas en estos días.',
    cola.total > 0
      ? `Tienes ${plural(cola.total, 'verificación', 'verificaciones')} por revisar${cola.masAntiguaDias ? `; la más antigua espera ${plural(cola.masAntiguaDias, 'día', 'días')}` : ''}.`
      : 'No hay verificaciones pendientes.',
  ].join(' ');
  return {
    titulo: 'Así va la semana',
    periodo: 'Últimos 7 días, comparados con los 7 anteriores',
    cifras: [
      { etiqueta: 'Cuentas nuevas', valor: cifras.cuentas.actual, delta: cifras.cuentas.actual - cifras.cuentas.anterior },
      { etiqueta: 'Reservas', valor: cifras.reservas.actual, delta: cifras.reservas.actual - cifras.reservas.anterior },
      { etiqueta: 'Reseñas', valor: cifras.resenas.actual, delta: cifras.resenas.actual - cifras.resenas.anterior },
      { etiqueta: 'Preguntas a los asistentes', valor: cifras.preguntas.actual, delta: cifras.preguntas.actual - cifras.preguntas.anterior },
    ],
    graficos: [
      {
        tipo: 'columnas', titulo: 'Actividad por día', unidad: ['registro', 'registros'],
        series: [{ clave: 'cuentas', nombre: 'Cuentas nuevas' }, { clave: 'reservas', nombre: 'Reservas' }, { clave: 'resenas', nombre: 'Reseñas' }],
        grupos: dias.map(({ clave, etiqueta, titulo, actual, cuentas, reservas, resenas }) => ({ clave, etiqueta, titulo, actual, cuentas, reservas, resenas })),
      },
      {
        tipo: 'linea', titulo: 'Preguntas a los asistentes por día', nombre: 'Preguntas', unidad: ['pregunta', 'preguntas'],
        puntos: dias.map(({ clave, etiqueta, titulo, actual, preguntas }) => ({ clave, etiqueta, titulo, actual, valor: preguntas })),
      },
    ],
    texto,
  };
}

function cuentas({ crecimiento }, hoy) {
  const grupos = crecimiento.grupos.map((g) => ({ ...grupoVisible(g, hoy), usuario: g.usuario, profesional: g.profesional }));
  const pico = mayor(grupos, (g) => g.usuario + g.profesional);
  const totalHoy = crecimiento.acumulado.at(-1)?.total ?? 0;
  const texto = [
    `En los últimos 30 días se crearon ${plural(crecimiento.nuevas, 'cuenta nueva', 'cuentas nuevas')} (${comparacion(crecimiento.nuevas, crecimiento.nuevasAnterior, 'los 30 días anteriores')}), `
      + `${plural(crecimiento.profesionalesNuevos, 'de profesional', 'de profesionales')}.`,
    `FitSearch suma ${plural(totalHoy, 'cuenta', 'cuentas')} de usuario y de profesional.`,
    pico && pico.usuario + pico.profesional > 0 ? `La ${pico.titulo.toLowerCase()} fue la de más registros (${pico.usuario + pico.profesional}).` : '',
  ].filter(Boolean).join(' ');
  return {
    titulo: 'Crecimiento de las cuentas',
    periodo: 'Últimos 30 días, por semana',
    cifras: [
      { etiqueta: 'Cuentas nuevas', valor: crecimiento.nuevas, delta: crecimiento.nuevas - crecimiento.nuevasAnterior },
      { etiqueta: 'Profesionales nuevos', valor: crecimiento.profesionalesNuevos },
      { etiqueta: 'Usuarios activos', valor: crecimiento.usuariosActivos, detalle: 'Total actual' },
    ],
    graficos: [
      {
        tipo: 'columnas', titulo: 'Cuentas nuevas por semana', unidad: ['cuenta nueva', 'cuentas nuevas'],
        series: [{ clave: 'usuario', nombre: 'Usuarios' }, { clave: 'profesional', nombre: 'Profesionales' }], grupos,
      },
      {
        tipo: 'linea', titulo: 'Total de cuentas al cierre de cada semana', nombre: 'Cuentas', unidad: ['cuenta', 'cuentas'],
        puntos: crecimiento.acumulado.map((g) => ({ ...grupoVisible(g, hoy), valor: g.total })),
      },
    ],
    texto,
  };
}

function textoConReservas(conReservas, verificados) {
  if (!verificados) return 'Todavía no hay profesionales verificados.';
  if (verificados === 1) return conReservas ? 'El único profesional verificado recibió reservas.' : 'El único profesional verificado aún no recibe reservas.';
  return `${conReservas} de los ${verificados} profesionales verificados recibieron reservas.`;
}

function reservas({ demanda }, hoy) {
  const top = demanda.porEspecialidad[0];
  const texto = [
    `En los últimos 30 días hubo ${plural(demanda.reservas, 'reserva', 'reservas')} (${comparacion(demanda.reservas, demanda.reservasAnterior, 'los 30 días anteriores')})`
      + `${demanda.reservas ? `; ${plural(demanda.canceladas, 'se canceló', 'se cancelaron')} (${demanda.tasaCancelacion ?? 0} %)` : ''}.`,
    top ? `La especialidad más pedida es ${top.etiqueta}, con ${plural(top.valor, 'reserva', 'reservas')}.` : '',
    textoConReservas(demanda.profesionalesConReservas, demanda.verificados),
  ].filter(Boolean).join(' ');
  return {
    titulo: 'Reservas de horas',
    periodo: 'Últimos 30 días, por semana',
    cifras: [
      { etiqueta: 'Reservas', valor: demanda.reservas, delta: demanda.reservas - demanda.reservasAnterior },
      { etiqueta: 'Cancelación', valor: demanda.tasaCancelacion == null ? '—' : `${demanda.tasaCancelacion} %`, detalle: plural(demanda.canceladas, 'cancelada', 'canceladas') },
      { etiqueta: 'Profesionales con reservas', valor: `${demanda.profesionalesConReservas} de ${demanda.verificados}` },
    ],
    graficos: [
      {
        tipo: 'columnas', titulo: 'Reservas por semana y estado', unidad: ['reserva', 'reservas'],
        series: [{ clave: 'confirmada', nombre: 'Confirmadas' }, { clave: 'pendiente', nombre: 'Por confirmar' }, { clave: 'cancelada', nombre: 'Canceladas' }],
        grupos: demanda.grupos.map((g) => ({ ...grupoVisible(g, hoy), confirmada: g.confirmada, pendiente: g.pendiente, cancelada: g.cancelada })),
      },
      ...(demanda.porEspecialidad.length ? [{ tipo: 'barras', titulo: 'Reservas por especialidad', filas: demanda.porEspecialidad }] : []),
    ],
    texto,
  };
}

function profesionales({ oferta }, { cola }) {
  const { embudo, verificacion } = oferta;
  const top = oferta.porEspecialidad[0];
  const texto = [
    `Hay ${plural(embudo.verificado, 'profesional verificado', 'profesionales verificados')}, ${plural(embudo.pendiente, 'pendiente', 'pendientes')} de revisión, `
      + `${plural(embudo.sinSolicitud, 'sin solicitar', 'sin solicitar')} la verificación y ${plural(embudo.rechazado, 'rechazado', 'rechazados')}.`,
    verificacion.promedio != null ? `En los últimos 30 días cada verificación tardó ${String(verificacion.promedio).replace('.', ',')} días en promedio.` : '',
    top ? `La especialidad con más profesionales verificados es ${top.etiqueta} (${top.valor}).` : '',
    cola.total > 0 && cola.masAntiguaDias ? `La solicitud más antigua espera ${plural(cola.masAntiguaDias, 'día', 'días')}.` : '',
  ].filter(Boolean).join(' ');
  return {
    titulo: 'Profesionales',
    periodo: 'Estado actual; tiempo de verificación de los últimos 30 días',
    cifras: [
      { etiqueta: 'Verificados', valor: embudo.verificado },
      { etiqueta: 'Por revisar', valor: cola.total },
      { etiqueta: 'Días para verificar', valor: verificacion.promedio == null ? '—' : String(verificacion.promedio).replace('.', ','), detalle: 'Promedio en 30 días' },
    ],
    graficos: [
      {
        tipo: 'barras', titulo: 'Profesionales según su verificación',
        filas: [
          { etiqueta: 'Sin solicitar', valor: embudo.sinSolicitud }, { etiqueta: 'Pendientes', valor: embudo.pendiente },
          { etiqueta: 'Verificados', valor: embudo.verificado }, { etiqueta: 'Rechazados', valor: embudo.rechazado },
        ],
      },
      ...(oferta.porEspecialidad.length ? [{ tipo: 'barras', titulo: 'Verificados por especialidad', filas: oferta.porEspecialidad }] : []),
      ...(oferta.porComuna.length ? [{ tipo: 'barras', titulo: 'Verificados por comuna', filas: oferta.porComuna }] : []),
    ],
    texto,
  };
}

const ESTRELLAS = [5, 4, 3, 2, 1].map((n) => [n, `${n} ${n === 1 ? 'estrella' : 'estrellas'}`]);
function resenas({ calidad }) {
  const texto = calidad.resenas
    ? `En los últimos 30 días se escribieron ${plural(calidad.resenas, 'reseña', 'reseñas')} de profesionales, con un promedio de ${String(calidad.promedio).replace('.', ',')} estrellas; `
      + `${plural(calidad.conCita, 'viene', 'vienen')} de una cita verificada.`
    : 'En los últimos 30 días no se escribieron reseñas de profesionales.';
  return {
    titulo: 'Reseñas de profesionales',
    periodo: 'Últimos 30 días',
    cifras: [
      { etiqueta: 'Reseñas', valor: calidad.resenas },
      { etiqueta: 'Promedio', valor: calidad.promedio == null ? '—' : `${String(calidad.promedio).replace('.', ',')} ★` },
      { etiqueta: 'Con cita verificada', valor: calidad.conCita },
    ],
    graficos: [{ tipo: 'barras', titulo: 'Reseñas por estrellas', filas: ESTRELLAS.map(([n, etiqueta]) => ({ etiqueta, valor: calidad.distribucion[n] ?? 0 })) }],
    texto,
  };
}

// El motivo más común de las no útiles (las que no traen motivo no cuentan como uno).
function textoMotivo(porMotivo) {
  if (!porMotivo.length) return '';
  const conMotivo = porMotivo.filter((m) => m.motivo !== 'sin_motivo');
  if (!conMotivo.length) return 'Las respuestas no útiles todavía no traen un motivo; puedes revisarlas en Reportes › Opiniones del asistente.';
  return `El motivo más común de las no útiles es «${conMotivo[0].etiqueta}». Los detalles están en Reportes › Opiniones del asistente.`;
}

function asistente(opinion, hoy) {
  const { resumen, porEspacio, porMotivo, porGrupo, usoPorGrupo } = opinion;
  const valorados = porEspacio.filter((e) => e.valoradas > 0);
  const peor = valorados.length > 1 ? valorados.reduce((a, b) => (b.porcentajeUtil < a.porcentajeUtil ? b : a)) : null;
  // Tendencia: las dos últimas semanas con valoraciones.
  const conDatos = porGrupo.filter((g) => g.utiles + g.noUtiles > 0);
  const pct = (g) => Math.round((g.utiles / (g.utiles + g.noUtiles)) * 100);
  const [previa, ultima] = conDatos.slice(-2);
  let tendencia = '';
  if (previa && ultima) {
    if (pct(ultima) > pct(previa)) tendencia = `Va mejorando: la última semana con opiniones tuvo ${pct(ultima)} % de respuestas útiles, frente a ${pct(previa)} % la anterior.`;
    else if (pct(ultima) < pct(previa)) tendencia = `Bajó un poco: la última semana con opiniones tuvo ${pct(ultima)} % de respuestas útiles, frente a ${pct(previa)} % la anterior.`;
    else tendencia = `Se mantiene en ${pct(ultima)} % de respuestas útiles en las dos últimas semanas con opiniones.`;
  }
  const texto = resumen.valoradas
    ? [
      `De las ${plural(resumen.valoradas, 'respuesta valorada', 'respuestas valoradas')} en los últimos 30 días, el ${resumen.porcentajeUtil} % fue útil `
        + `(se valoró el ${resumen.tasaValoracion ?? 0} % de las ${resumen.respuestas} respuestas).`,
      tendencia,
      peor && peor.porcentajeUtil < 100 ? `El que más conviene revisar es el ${peor.etiqueta.toLowerCase()} (${peor.porcentajeUtil} % útil).` : '',
      textoMotivo(porMotivo),
    ].filter(Boolean).join(' ')
    : `En los últimos 30 días los asistentes dieron ${plural(resumen.respuestas, 'respuesta', 'respuestas')}, pero nadie las valoró todavía.`;
  const visibles = (g) => grupoVisible(g, hoy);
  return {
    titulo: 'Opiniones de los asistentes',
    periodo: 'Últimos 30 días, por semana',
    cifras: [
      { etiqueta: 'Respuestas útiles', valor: resumen.porcentajeUtil == null ? '—' : `${resumen.porcentajeUtil} %`, detalle: `${resumen.utiles} de ${resumen.valoradas} valoradas` },
      { etiqueta: 'No útiles', valor: resumen.noUtiles },
      { etiqueta: 'Respuestas valoradas', valor: resumen.tasaValoracion == null ? '—' : `${resumen.tasaValoracion} %`, detalle: `de ${resumen.respuestas} respuestas` },
    ],
    graficos: [
      {
        tipo: 'columnas', titulo: 'Valoraciones por semana', unidad: ['valoración', 'valoraciones'],
        series: [{ clave: 'utiles', nombre: 'Útiles' }, { clave: 'noUtiles', nombre: 'No útiles' }],
        grupos: porGrupo.map((g) => ({ ...visibles(g), utiles: g.utiles, noUtiles: g.noUtiles })),
      },
      {
        tipo: 'columnas', titulo: 'Preguntas a cada asistente por semana', unidad: ['pregunta', 'preguntas'],
        series: [{ clave: 'usuario', nombre: 'Usuario' }, { clave: 'profesional', nombre: 'Profesional' }, { clave: 'administrador', nombre: 'Administrador' }],
        grupos: usoPorGrupo.map((g) => ({ ...visibles(g), usuario: g.usuario, profesional: g.profesional, administrador: g.administrador })),
      },
      ...(porMotivo.length ? [{ tipo: 'barras', titulo: 'Por qué no sirvieron', filas: porMotivo.map(({ etiqueta, cantidad }) => ({ etiqueta, valor: cantidad })) }] : []),
    ],
    texto,
  };
}

function gimnasios({ gimnasios: g }) {
  const top = g.porComuna[0];
  const texto = [
    `FitSearch tiene ${plural(g.activos, 'gimnasio activo', 'gimnasios activos')}${top ? `; la comuna con más es ${top.etiqueta} (${top.valor})` : ''}.`,
    g.promedioGoogle != null ? `${g.conCalificacion} tienen calificación en Google, con un promedio de ${String(g.promedioGoogle).replace('.', ',')} estrellas.` : '',
    g.resenas ? `En los últimos 30 días recibieron ${plural(g.resenas, 'reseña', 'reseñas')} en FitSearch (promedio ${String(g.promedio).replace('.', ',')} estrellas).` : 'En los últimos 30 días no recibieron reseñas en FitSearch.',
  ].filter(Boolean).join(' ');
  return {
    titulo: 'Gimnasios',
    periodo: 'Directorio actual; reseñas de los últimos 30 días',
    cifras: [
      { etiqueta: 'Gimnasios activos', valor: g.activos },
      { etiqueta: 'Promedio en Google', valor: g.promedioGoogle == null ? '—' : `${String(g.promedioGoogle).replace('.', ',')} ★`, detalle: `${g.conCalificacion} con calificación` },
      { etiqueta: 'Reseñas en FitSearch', valor: g.resenas, detalle: 'Últimos 30 días' },
    ],
    graficos: [
      ...(g.porComuna.length ? [{ tipo: 'barras', titulo: 'Gimnasios por comuna', filas: g.porComuna }] : []),
      ...(g.porTipo.length ? [{ tipo: 'barras', titulo: 'Gimnasios por tipo', filas: g.porTipo }] : []),
    ],
    texto,
  };
}

const FUNCIONES = [
  ['asistente', 'Asistente IA'], ['comidas', 'Registro de comidas'], ['reservas', 'Reservas de horas'], ['agua', 'Registro de agua'],
  ['favoritos', 'Favoritos'], ['planes', 'Planes personalizados'],
];
function uso({ uso: u }) {
  const filas = FUNCIONES.map(([clave, etiqueta]) => ({ etiqueta, valor: u[clave] ?? 0 })).sort((a, b) => b.valor - a.valor);
  const [primera] = filas;
  const menos = filas.at(-1);
  const texto = primera.valor
    ? `En los últimos 30 días la función más usada fue ${primera.etiqueta} (${plural(primera.valor, 'persona', 'personas')} de ${u.usuariosActivos} usuarios activos) `
      + `y la menos usada, ${menos.etiqueta} (${menos.valor}).`
    : 'En los últimos 30 días nadie usó las funciones de la app.';
  return {
    titulo: 'Uso de las funciones',
    periodo: 'Personas que usaron cada función en los últimos 30 días',
    cifras: [
      { etiqueta: 'Usuarios activos', valor: u.usuariosActivos, detalle: 'Total actual' },
      { etiqueta: 'Usaron el asistente', valor: u.asistente },
    ],
    graficos: [{ tipo: 'barras', titulo: 'Personas por función', filas }],
    texto,
  };
}

// Devuelve { tema, titulo, periodo, cifras, graficos, texto } o null si el tema no existe.
async function graficos(tema, ahora = new Date()) {
  if (!TEMAS_GRAFICOS.includes(tema)) return null;
  const tablero = await estadisticas.dashboard(ahora);
  let resultado;
  if (tema === 'semana') resultado = semana(tablero);
  else if (tema === 'asistente') resultado = asistente(await opiniones(30, ahora), tablero.hoy);
  else {
    const mes = await estadisticas.reportes(30, ahora);
    const porTema = { cuentas, reservas, profesionales: (m) => profesionales(m, tablero), resenas, gimnasios, uso };
    resultado = porTema[tema](mes, tablero.hoy);
  }
  return { tema, ...resultado };
}

module.exports = { graficos, comparacion };
