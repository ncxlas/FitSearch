// El asistente responde preguntas por gimnasios concretos con los datos reales de FitSearch (revisión del PO del
// 01-12-2026): «¿qué gimnasio abre los domingos en San Antonio?», «¿dónde hay boxeo en Melipilla?». El modelo solo pide
// la búsqueda (función buscar_gimnasios); el backend busca y arma el texto, así nunca inventa nombres ni horarios.
const establecimientos = require('./establecimiento.service');

const DIAS = { lun: 'lunes', mar: 'martes', mie: 'miércoles', jue: 'jueves', vie: 'viernes', sab: 'sábado', dom: 'domingo' };
// Orden de Date.getDay() en Chile: el domingo es el 0.
const CLAVES = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const EN_INGLES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MOSTRADOS = 5;
const numero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

const diaDeHoy = (ahora) => CLAVES[EN_INGLES.indexOf(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santiago', weekday: 'short' }).format(ahora))];
function horarioDelDia(horario, dia) {
  const tramo = horario?.[dia];
  if (!tramo) return null;
  return tramo.todoElDia ? 'abierto las 24 horas' : `de ${tramo.abre} a ${tramo.cierra}`;
}
const calificacion = ({ calificacionGoogle, resenasGoogle }) => (calificacionGoogle != null && resenasGoogle > 0
  ? `${numero.format(calificacionGoogle)} estrellas en Google (${resenasGoogle} ${resenasGoogle === 1 ? 'reseña' : 'reseñas'})`
  : 'sin reseñas en Google');

// { comuna, tipo, dia }: lo que pidió la persona (dia: hoy, lun…dom). Devuelve el texto de la respuesta.
async function responder({ comuna = null, tipo = null, dia = null } = {}, ahora = new Date()) {
  const clave = dia === 'hoy' ? diaDeHoy(ahora) : dia;
  const { establecimientos: lista } = await establecimientos.listar({ comuna: comuna ?? '', q: tipo ?? '', orden: 'calificacion', pagina: 1, limite: 100 });
  const encontrados = clave ? lista.filter((g) => horarioDelDia(g.horario, clave)) : lista;
  const criterio = [
    comuna && `en ${comuna}`,
    tipo && `de ${tipo}`,
    clave && (dia === 'hoy' ? 'abiertos hoy' : `que abren el ${DIAS[clave]}`),
  ].filter(Boolean).join(' ');
  if (!encontrados.length) {
    return {
      texto: `No encontré gimnasios de FitSearch${criterio ? ` ${criterio}` : ''}.${clave ? ' Puede que algunos no informen su horario.' : ''} `
        + 'Abajo puedes ver los gimnasios más cercanos a ti o los mejor evaluados, con su ficha y cómo llegar.',
      total: 0,
    };
  }
  const primeros = encontrados.slice(0, MOSTRADOS);
  const lineas = primeros.map((g) => {
    const lugar = [g.direccion, g.comuna].filter(Boolean).join(', ');
    const horario = clave ? horarioDelDia(g.horario, clave) : null;
    return `- ${g.nombre} (${lugar})${horario ? `: el ${DIAS[clave]} ${horario}` : g.tipo ? `: ${g.tipo.toLowerCase()}` : ''} · ${calificacion(g)}`;
  });
  const cuantos = encontrados.length === 1 ? 'Encontré 1 gimnasio' : `Encontré ${encontrados.length} gimnasios`;
  const intro = `${cuantos} de FitSearch${criterio ? ` ${criterio}` : ''}${encontrados.length > MOSTRADOS ? `. Estos son los ${MOSTRADOS} mejor evaluados` : ''}:`;
  const nota = clave ? 'Los horarios son los que informa cada gimnasio en Google Maps: confírmalos antes de ir. ' : '';
  return { texto: `${intro}\n${lineas.join('\n')}\n\n${nota}Abajo puedes ver más gimnasios, su ficha y cómo llegar.`, total: encontrados.length };
}

module.exports = { responder, horarioDelDia };
