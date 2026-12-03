// Opiniones de los asistentes de IA para el administrador (revisión del PO del 02-12-2026): cada respuesta se puede marcar
// como útil o no útil (SC-47) y, si no sirvió, con un motivo y un comentario. Aquí se juntan las de los tres asistentes
// (usuario, profesional y administrador) para saber si el asistente mejora: el porcentaje útil por semana, por asistente,
// por tipo de respuesta y por motivo, y las últimas respuestas que no sirvieron con su pregunta, sin el nombre ni ningún
// dato de quien la hizo (la pantalla del asistente avisa que el equipo puede revisarlas).
const prisma = require('../models/prisma');
const { fechaEnChile, sumarDias, lunesDeLaSemana } = require('../utils/fechaChile');
const { inicioDelDia, grupos } = require('./estadisticasAdmin.service');
const { asistente: reglas } = require('../../../shared/reglas.json');

const ESPACIOS = [['usuario', 'Asistente del usuario'], ['profesional', 'Asistente del profesional'], ['administrador', 'Asistente del administrador']];
const TIPOS = [
  ['recomendacion', 'Recomienda un profesional'], ['gimnasios', 'Gimnasios'], ['navegacion', 'Lleva a una sección'],
  ['comidas', 'Agrega comidas'], ['resumen', '«¿Cómo voy hoy?»'], ['agenda', 'Agenda del profesional'], ['general', 'Conversación general'],
];
const MOTIVOS = new Map(reglas.motivosValoracion.map(({ valor, etiqueta }) => [valor, etiqueta]));
const ULTIMAS = 20;
const LARGO = 300;

const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : null);
// Revisión del PO del 02-12-2026: la respuesta del asistente del usuario puede repetir datos de su perfil (edad, peso,
// estatura) o de contacto. El administrador revisa las respuestas sin ellos.
const DATOS_PERSONALES = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[correo]'],
  [/\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g, '[RUT]'],
  [/(\+?56\s?)?\b9\s?\d{4}\s?\d{4}\b/g, '[teléfono]'],
  [/\b\d{1,3}\s*años\b/gi, '[edad]'],
  [/\b\d{2,3}([.,]\d+)?\s*(kg|kilos?)\b/gi, '[peso]'],
  [/\b[12][.,]\d{1,2}\s*(m|metros?)\b/gi, '[estatura]'],
  [/\b1\d{2}\s*cm\b/gi, '[estatura]'],
];
const sinDatosPersonales = (texto) => DATOS_PERSONALES.reduce((resto, [patron, reemplazo]) => resto.replace(patron, reemplazo), texto);
const recortar = (texto) => {
  const plano = sinDatosPersonales(String(texto ?? '').replace(/\s+/g, ' ').trim());
  return plano.length > LARGO ? `${plano.slice(0, LARGO - 1).trimEnd()}…` : plano;
};
// Qué hizo la respuesta, según lo que guarda el mensaje.
function tipoDe(m) {
  if (m.especialidad) return 'recomendacion';
  if (m.gimnasios) return 'gimnasios';
  if (m.destino) return 'navegacion';
  if (m.comidasAgregadas) return 'comidas';
  if (m.resumenDia) return 'resumen';
  if (m.espacio === 'profesional' && /^Hoy (tienes|no tienes)/.test(m.contenido ?? '')) return 'agenda';
  return 'general';
}
const conteo = (lista) => {
  const utiles = lista.filter((m) => m.valoracion === 1).length;
  const noUtiles = lista.filter((m) => m.valoracion === -1).length;
  return { valoradas: utiles + noUtiles, utiles, noUtiles, porcentajeUtil: porcentaje(utiles, utiles + noUtiles) };
};

async function opiniones(dias = 30, ahora = new Date()) {
  const hoy = fechaEnChile(ahora);
  const desde = sumarDias(hoy, -(dias - 1));
  const rango = { gte: inicioDelDia(desde), lt: inicioDelDia(sumarDias(hoy, 1)) };
  const [respuestas, valoradas, negativas, preguntas] = await Promise.all([
    prisma.mensaje.groupBy({ by: ['espacio'], where: { remitente: 'asistente', fecha: rango }, _count: { _all: true } }),
    prisma.mensaje.findMany({
      where: { remitente: 'asistente', valoracion: { not: null }, fecha: rango },
      select: { fecha: true, valoracion: true, espacio: true, especialidad: true, gimnasios: true, destino: true, comidasAgregadas: true, resumenDia: true, contenido: true, motivoValoracion: true },
    }),
    prisma.mensaje.findMany({
      where: { remitente: 'asistente', valoracion: -1, fecha: rango },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: ULTIMAS,
      select: {
        id: true, conversacionId: true, fecha: true, contenido: true, espacio: true, especialidad: true, gimnasios: true, destino: true,
        comidasAgregadas: true, resumenDia: true, motivoValoracion: true, comentarioValoracion: true,
      },
    }),
    // Preguntas que recibió cada asistente en el período (para ver su uso por semana o por mes).
    prisma.mensaje.findMany({ where: { remitente: 'usuario', fecha: rango }, select: { fecha: true, espacio: true } }),
  ]);
  // La pregunta de cada respuesta no útil: el último mensaje de la persona antes de ella en la misma conversación.
  const preguntasNoUtiles = await Promise.all(negativas.map((m) => prisma.mensaje.findFirst({
    where: { conversacionId: m.conversacionId, remitente: 'usuario', id: { lt: m.id } }, orderBy: { id: 'desc' }, select: { contenido: true },
  })));
  const totalDe = (espacio) => respuestas.find((fila) => fila.espacio === espacio)?._count._all ?? 0;
  const totalRespuestas = respuestas.reduce((suma, fila) => suma + fila._count._all, 0);
  const resumen = conteo(valoradas);

  const agrupacion = dias > 120 ? 'mes' : 'semana';
  const grupoDe = (dia) => (agrupacion === 'mes' ? dia.slice(0, 7) : lunesDeLaSemana(dia));
  const porGrupo = grupos(desde, hoy, agrupacion).map((grupo) => ({ ...grupo, utiles: 0, noUtiles: 0 }));
  const indice = new Map(porGrupo.map((grupo) => [grupo.clave, grupo]));
  for (const m of valoradas) {
    const grupo = indice.get(grupoDe(fechaEnChile(m.fecha)));
    if (grupo) grupo[m.valoracion === 1 ? 'utiles' : 'noUtiles'] += 1;
  }

  const usoPorGrupo = grupos(desde, hoy, agrupacion).map((grupo) => ({ ...grupo, usuario: 0, profesional: 0, administrador: 0 }));
  const indiceUso = new Map(usoPorGrupo.map((grupo) => [grupo.clave, grupo]));
  for (const p of preguntas) {
    const grupo = indiceUso.get(grupoDe(fechaEnChile(p.fecha)));
    if (grupo && p.espacio in grupo) grupo[p.espacio] += 1;
  }

  const motivos = new Map();
  for (const m of valoradas.filter((v) => v.valoracion === -1)) {
    const clave = MOTIVOS.has(m.motivoValoracion) ? m.motivoValoracion : 'sin_motivo';
    motivos.set(clave, (motivos.get(clave) ?? 0) + 1);
  }

  return {
    periodo: { dias, desde, hasta: hoy, agrupacion },
    resumen: { respuestas: totalRespuestas, ...resumen, tasaValoracion: porcentaje(resumen.valoradas, totalRespuestas) },
    porEspacio: ESPACIOS.map(([espacio, etiqueta]) => ({ espacio, etiqueta, respuestas: totalDe(espacio), ...conteo(valoradas.filter((m) => m.espacio === espacio)) })),
    porTipo: TIPOS.map(([tipo, etiqueta]) => ({ tipo, etiqueta, ...conteo(valoradas.filter((m) => tipoDe(m) === tipo)) })).filter((fila) => fila.valoradas > 0),
    porMotivo: [...motivos.entries()].map(([motivo, cantidad]) => ({ motivo, etiqueta: MOTIVOS.get(motivo) ?? 'Sin motivo', cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad),
    porGrupo,
    usoPorGrupo,
    noUtiles: negativas.map((m, i) => ({
      id: m.id,
      fecha: m.fecha.toISOString(),
      espacio: m.espacio,
      tipo: tipoDe(m),
      motivo: m.motivoValoracion ? MOTIVOS.get(m.motivoValoracion) ?? null : null,
      comentario: m.comentarioValoracion ? recortar(m.comentarioValoracion) : null,
      pregunta: preguntasNoUtiles[i] ? recortar(preguntasNoUtiles[i].contenido) : null,
      respuesta: recortar(m.contenido),
    })),
  };
}

module.exports = { opiniones, tipoDe, sinDatosPersonales, ESPACIOS, TIPOS };
