// Asistente del administrador (revisión del PO del 02-12-2026): responde sobre todo lo que el administrador ve en su panel.
// En cada pregunta, FitSearch calcula las cifras de la plataforma y se las pasa al modelo como contexto. Son solo cifras
// agregadas (cuántas cuentas, reservas o reseñas): nunca nombres, correos ni datos de una persona.
const estadisticas = require('./estadisticasAdmin.service');
const { opiniones } = require('./opinionesAsistente.service');

const lista = (filas, unidad = '') => (filas.length ? filas.map(({ etiqueta, valor }) => `${etiqueta} (${valor}${unidad})`).join(', ') : 'sin datos');
const variacion = ({ actual, anterior }) => `${actual} (los 7 días anteriores: ${anterior})`;
const pct = (valor) => (valor == null ? 'sin datos' : `${valor} %`);

async function contextoAdministrador(ahora = new Date()) {
  const [tablero, mes, opinionesMes] = await Promise.all([estadisticas.dashboard(ahora), estadisticas.reportes(30, ahora), opiniones(30, ahora)]);
  const { plataforma, cola, cifras } = tablero;
  const { crecimiento, oferta, demanda, calidad, uso } = mes;
  const lineas = [
    `- Fecha de hoy (Chile): ${tablero.hoy}.`,
    `- Cuentas activas: ${plataforma.usuariosActivos} de usuario y ${plataforma.profesionalesActivos} de profesional; ${plataforma.profesionales} profesionales tienen su ficha completa y ${plataforma.verificados} están verificados. Cuentas desactivadas: ${plataforma.usuariosInactivos}. Gimnasios activos: ${plataforma.gimnasios}.`,
    `- Verificaciones pendientes: ${cola.total}${cola.masAntiguaDias != null ? ` (la más antigua espera ${cola.masAntiguaDias} días)` : ''}.`,
    `- Últimos 7 días: cuentas nuevas ${variacion(cifras.cuentas)}; reservas ${variacion(cifras.reservas)}; reseñas ${variacion(cifras.resenas)}; preguntas al asistente ${variacion(cifras.preguntas)}.`,
    `- Últimos 30 días: ${crecimiento.nuevas} cuentas nuevas (${crecimiento.profesionalesNuevos} de profesionales; los 30 días anteriores: ${crecimiento.nuevasAnterior}).`,
    `- Reservas en 30 días: ${demanda.reservas} (los 30 anteriores: ${demanda.reservasAnterior}); canceladas ${demanda.canceladas} (${pct(demanda.tasaCancelacion)}). Especialidades más pedidas: ${lista(demanda.porEspecialidad)}. Profesionales verificados con reservas: ${demanda.profesionalesConReservas} de ${demanda.verificados}.`,
    `- Verificación de profesionales: ${oferta.embudo.sinSolicitud} sin solicitar, ${oferta.embudo.pendiente} pendientes, ${oferta.embudo.verificado} verificados y ${oferta.embudo.rechazado} rechazados. Días promedio para verificar (30 días): ${oferta.verificacion.promedio ?? 'sin datos'}.`,
    `- Profesionales verificados por especialidad: ${lista(oferta.porEspecialidad)}. Por comuna: ${lista(oferta.porComuna)}.`,
    `- Reseñas en 30 días: ${calidad.resenas}, promedio ${calidad.promedio ?? 'sin datos'} estrellas; ${calidad.conCita} con cita verificada.`,
    `- Personas que usaron cada función en 30 días: asistente ${uso.asistente}, comidas ${uso.comidas}, agua ${uso.agua}, reservas ${uso.reservas}, favoritos ${uso.favoritos}, planes ${uso.planes}.`,
    `- Opiniones de los asistentes en 30 días: ${opinionesMes.resumen.valoradas} respuestas valoradas de ${opinionesMes.resumen.respuestas}; útiles ${pct(opinionesMes.resumen.porcentajeUtil)}. `
      + `Por asistente: ${opinionesMes.porEspacio.map((e) => `${e.etiqueta.toLowerCase()} ${pct(e.porcentajeUtil)} de ${e.valoradas}`).join('; ')}. `
      + `Motivos de las no útiles: ${opinionesMes.porMotivo.length ? opinionesMes.porMotivo.map((m) => `${m.etiqueta} (${m.cantidad})`).join(', ') : 'ninguno'}.`,
  ];
  return lineas.join('\n');
}

module.exports = { contextoAdministrador };
