// «Mis fichas por profesional» (SC-49, revisión del PO del 28-11-2026): en el historial de Mis citas, una ficha por cada
// profesional con el que la persona se atendió o con el que tiene documentos («mi ficha con Juanito»), con sus citas y su
// documentación ordenada por fecha, separada de la de otros profesionales. Los documentos sin un profesional de FitSearch
// quedan aparte («Otros documentos»). Solo la propia persona ve sus fichas.
const prisma = require('../models/prisma');
const documentos = require('./documentoUsuario.service');
const ErrorHttp = require('../utils/ErrorHttp');
const { CON_FOTO, fotoUrlDe } = require('../utils/fotos');
const { fechaEnChile, horaEnChile } = require('../utils/fechaChile');

const PROFESIONAL = { id: true, especialidad: true, usuario: { select: { id: true, nombre: true, ...CON_FOTO } } };
const quien = (p) => ({ id: p.id, nombre: p.usuario.nombre, especialidad: p.especialidad, fotoUrl: fotoUrlDe(p.usuario) });

function cita(r, ahora) {
  const horario = {
    fecha: r.disponibilidad.fecha.toISOString().slice(0, 10),
    horaInicio: r.disponibilidad.horaInicio.toISOString().slice(11, 16),
    horaFin: r.disponibilidad.horaFin.toISOString().slice(11, 16),
  };
  const pasada = horario.fecha < ahora.fecha || (horario.fecha === ahora.fecha && horario.horaInicio <= ahora.hora);
  return {
    id: r.id, estado: r.estado, mensaje: r.mensaje, horario, pasada,
    asistenciaConfirmada: Boolean(r.asistenciaConfirmadaEn),
    lugar: r.disponibilidad.ubicacion ? { nombre: r.disponibilidad.ubicacion.nombre, comuna: r.disponibilidad.ubicacion.comuna, direccion: r.disponibilidad.ubicacion.direccion } : null,
  };
}
// Igual que en Clientes (FS-HU-27): una cita confirmada que ya ocurrió cuenta como realizada.
function resumen(citas) {
  const cuenta = { realizadas: 0, proximas: 0, canceladas: 0, sinConfirmar: 0 };
  for (const c of citas) {
    if (c.estado === 'cancelada') cuenta.canceladas += 1;
    else if (!c.pasada) cuenta.proximas += 1;
    else if (c.estado === 'confirmada') cuenta.realizadas += 1;
    else cuenta.sinConfirmar += 1;
  }
  return cuenta;
}
const momento = (c) => `${c.horario.fecha}T${c.horario.horaInicio}`;
const ahoraEnChile = (ahora) => ({ fecha: fechaEnChile(ahora), hora: horaEnChile(ahora) });
const SELECCION_RESERVA = {
  id: true, estado: true, mensaje: true, asistenciaConfirmadaEn: true,
  disponibilidad: { select: { fecha: true, horaInicio: true, horaFin: true, ubicacion: { select: { nombre: true, comuna: true, direccion: true } }, profesional: { select: PROFESIONAL } } },
};

// Las fichas: profesionales con reservas o con documentos de la persona, el que tiene una cita próxima primero y luego por
// la actividad más reciente. "otros" cuenta los documentos sin profesional de FitSearch.
async function listar(usuario, ahora = new Date()) {
  const instante = ahoraEnChile(ahora);
  const [reservas, propios, chats] = await Promise.all([
    prisma.reserva.findMany({ where: { usuarioId: usuario.id }, select: SELECCION_RESERVA }),
    prisma.documentoUsuario.findMany({ where: { usuarioId: usuario.id }, select: { id: true, profesionalId: true, mensajeId: true, fechaDocumento: true, fechaCreacion: true, profesional: { select: PROFESIONAL } } }),
    prisma.chatCita.findMany({
      where: { usuarioId: usuario.id },
      select: {
        id: true, borradoUsuarioHasta: true, profesional: { select: PROFESIONAL },
        mensajes: { where: documentos.MENSAJES_CON_DOCUMENTO, select: { id: true, fechaCreacion: true } },
      },
    }),
  ]);
  const fichas = new Map();
  const ficha = (p) => {
    if (!fichas.has(p.id)) fichas.set(p.id, { profesional: quien(p), citas: [], documentos: 0, ultimoDocumento: null });
    return fichas.get(p.id);
  };
  const anotarDocumento = (f, fecha) => {
    f.documentos += 1;
    if (!f.ultimoDocumento || fecha > f.ultimoDocumento) f.ultimoDocumento = fecha;
  };
  for (const r of reservas) ficha(r.disponibilidad.profesional).citas.push(cita(r, instante));
  let otros = 0;
  const guardadosDelChat = new Set();
  for (const d of propios) {
    if (d.mensajeId) guardadosDelChat.add(d.mensajeId);
    if (d.profesional) anotarDocumento(ficha(d.profesional), (d.fechaDocumento ?? d.fechaCreacion).toISOString());
    else if (!d.mensajeId) otros += 1;
  }
  for (const chat of chats) {
    const visibles = chat.mensajes.filter((m) => m.id > (chat.borradoUsuarioHasta ?? 0) && !guardadosDelChat.has(m.id));
    if (!visibles.length) continue;
    const f = ficha(chat.profesional);
    for (const m of visibles) anotarDocumento(f, m.fechaCreacion.toISOString());
  }
  const lista = [...fichas.values()].map(({ profesional, citas, documentos: total, ultimoDocumento }) => {
    const activas = citas.filter((c) => c.estado !== 'cancelada');
    const proximas = activas.filter((c) => !c.pasada).sort((a, b) => momento(a).localeCompare(momento(b)));
    const pasadas = activas.filter((c) => c.pasada).sort((a, b) => momento(b).localeCompare(momento(a)));
    return {
      profesional, totalCitas: citas.length, resumen: resumen(citas), totalDocumentos: total, ultimoDocumento,
      proximaCita: proximas[0]?.horario ?? null, ultimaCita: pasadas[0]?.horario ?? null,
    };
  });
  const actividad = (f) => [f.ultimaCita && `${f.ultimaCita.fecha}T${f.ultimaCita.horaInicio}`, f.ultimoDocumento].filter(Boolean).sort().at(-1) ?? '';
  lista.sort((a, b) => {
    if (a.proximaCita && b.proximaCita) return momento({ horario: a.proximaCita }).localeCompare(momento({ horario: b.proximaCita }));
    if (a.proximaCita || b.proximaCita) return a.proximaCita ? -1 : 1;
    return actividad(b).localeCompare(actividad(a)) || a.profesional.nombre.localeCompare(b.profesional.nombre, 'es');
  });
  return { fichas: lista, otros: { totalDocumentos: otros } };
}

// Una ficha: el profesional, todas las citas con él (de la más reciente a la más antigua) y la documentación con él.
// Si la persona nunca reservó ni tiene documentos con ese profesional, responde 404.
async function detalle(usuario, profesionalId, ahora = new Date()) {
  const instante = ahoraEnChile(ahora);
  const [profesional, reservas, existente] = await Promise.all([
    prisma.profesional.findUnique({ where: { id: profesionalId }, select: PROFESIONAL }),
    prisma.reserva.findMany({ where: { usuarioId: usuario.id, disponibilidad: { profesionalId } }, select: SELECCION_RESERVA }),
    prisma.chatCita.findUnique({ where: { usuarioId_profesionalId: { usuarioId: usuario.id, profesionalId } }, select: { id: true, borradoUsuarioHasta: true, borradoProfesionalHasta: true } }),
  ]);
  if (!profesional) throw new ErrorHttp(404, 'No encontramos esta ficha');
  // Con reservas, el chat de la pareja se crea si aún no existía (igual que al abrir Mensajes).
  const chat = existente ?? (reservas.length
    ? await prisma.chatCita.upsert({
      where: { usuarioId_profesionalId: { usuarioId: usuario.id, profesionalId } },
      create: { usuarioId: usuario.id, profesionalId }, update: {},
      select: { id: true, borradoUsuarioHasta: true, borradoProfesionalHasta: true },
    })
    : null);
  const lista = await documentos.documentosDePareja(usuario, { chat, profesionalId, lado: 'usuario' });
  if (!reservas.length && !lista.length) throw new ErrorHttp(404, 'No encontramos esta ficha');
  const citas = reservas.map((r) => cita(r, instante)).sort((a, b) => momento(b).localeCompare(momento(a)));
  return { profesional: quien(profesional), chatId: chat?.id ?? null, resumen: resumen(citas), citas, documentos: lista };
}

module.exports = { listar, detalle };
