// Chat entre un usuario y un profesional (FS-HU-31; decisión del PO del 09-11-2026). Hay uno por pareja, con el historial
// de todas sus reservas, y sigue disponible aunque una reserva se cancele. Solo los dos participantes lo ven: para cualquier
// otra cuenta «no existe» (404). Cada uno puede eliminarlo para sí; si el otro vuelve a escribir, reaparece con lo nuevo.
const modelo = require('../models/chat.model');
const avisos = require('./aviso.service');
const ErrorHttp = require('../utils/ErrorHttp');
const { fotoUrlDe } = require('../utils/fotos');
const { mensajesReserva: reglas } = require('../../../shared/reglas.json');

const noExiste = () => new ErrorHttp(404, 'No encontramos esta conversación');
const dia = (fecha) => fecha.toISOString().slice(0, 10);
const hora = (valor) => valor.toISOString().slice(11, 16);

// Lado de la cuenta en el chat ('usuario' o 'profesional'), o null si no participa. Manda el rol de la sesión.
function ladoEn(chat, usuario) {
  if (!chat) return null;
  if (usuario.rol === 'usuario' && chat.usuarioId === usuario.id) return 'usuario';
  if (usuario.rol === 'profesional' && chat.profesional.usuarioId === usuario.id) return 'profesional';
  return null;
}
const corte = (chat, lado) => (lado === 'usuario'
  ? { hasta: chat.borradoUsuarioHasta, en: chat.borradoUsuarioEn }
  : { hasta: chat.borradoProfesionalHasta, en: chat.borradoProfesionalEn });

// Con quién se conversa, visto desde quien consulta, con su foto de perfil (15-11-2026).
const con = (chat, lado) => (lado === 'profesional'
  ? { nombre: chat.usuario.nombre, fotoUrl: fotoUrlDe(chat.usuario), detalle: 'Cliente', clienteId: chat.usuario.id }
  : {
    nombre: chat.profesional.usuario.nombre, fotoUrl: fotoUrlDe(chat.profesional.usuario),
    detalle: chat.profesional.especialidad, profesionalId: chat.profesional.id,
  });

// Un plan enviado por el chat (SC-46) llega con su vista y con cuándo lo guardó la persona. Un documento (SC-49) llega con
// su nombre, tipo y tamaño, sin la clave del archivo (se descarga por su propia ruta).
const { documentos: reglasDocumentos } = require('../../../shared/reglas.json');
const TIPO_DOCUMENTO = Object.fromEntries(reglasDocumentos.tipos.map(({ valor, etiqueta }) => [valor, etiqueta]));
const adjuntoDe = (a, guardadoEn) => {
  if (!a) return null;
  const guardado = guardadoEn ? guardadoEn.toISOString() : null;
  if (a.tipo === 'documento') {
    const { nombre, titulo, tipoDocumento, mime, tamano } = a.documento;
    return { tipo: 'documento', automatico: true, guardadoEn: guardado,
      documento: { nombre, titulo, tipo: tipoDocumento, tipoEtiqueta: TIPO_DOCUMENTO[tipoDocumento] ?? 'Documento', mime, tamano } };
  }
  return { tipo: a.tipo, plan: a.tipo === 'plan_comidas' ? a.vista : a.plan, automatico: Boolean(a.automatico), guardadoEn: guardado };
};
const formatear = (m, lectorId) => ({
  id: m.id, texto: m.texto, fecha: m.fechaCreacion.toISOString(), propio: m.autorId === lectorId, leido: m.leido, adjunto: adjuntoDe(m.adjunto, m.guardadoEn),
});
const reserva = (r) => ({
  id: r.id, estado: r.estado, mensaje: r.mensaje, fecha: r.fechaCreacion.toISOString(),
  cita: { fecha: dia(r.disponibilidad.fecha), horaInicio: hora(r.disponibilidad.horaInicio), horaFin: hora(r.disponibilidad.horaFin) },
});

async function listar(usuario) {
  const chats = await modelo.chatsDe(usuario);
  const lado = usuario.rol === 'profesional' ? 'profesional' : 'usuario';
  const items = await Promise.all(chats.map(async (chat) => {
    const { hasta, en } = corte(chat, lado);
    const [ultimo, noLeidos, reservas] = await Promise.all([
      modelo.ultimoMensaje(chat.id, hasta),
      modelo.noLeidos(chat.id, usuario.id, hasta),
      modelo.reservasDePareja(chat.usuarioId, chat.profesionalId, en),
    ]);
    // Un chat eliminado no aparece hasta que haya algo nuevo (un mensaje o una reserva).
    if (en && !ultimo && !reservas.length) return null;
    const ultimaReserva = reservas.at(-1);
    const actividad = [ultimo?.fechaCreacion, ultimaReserva?.fechaCreacion].filter(Boolean).sort((a, b) => b - a)[0] || chat.fechaCreacion;
    return {
      id: chat.id,
      con: con(chat, lado),
      ultimo: ultimo ? formatear(ultimo, usuario.id) : null,
      ultimaCita: ultimaReserva ? { ...reserva(ultimaReserva).cita, estado: ultimaReserva.estado } : null,
      noLeidos,
      actividad: actividad.toISOString(),
    };
  }));
  return { chats: items.filter(Boolean).sort((a, b) => b.actividad.localeCompare(a.actividad)) };
}

async function participante(usuario, chatId) {
  const chat = await modelo.buscar(chatId);
  const lado = ladoEn(chat, usuario);
  if (!lado) throw noExiste();
  return { chat, lado };
}

// El chat completo: mensajes y avisos de cada reserva, sin lo que la persona eliminó. Al abrirlo quedan leídos.
async function abrir(usuario, chatId) {
  const { chat, lado } = await participante(usuario, chatId);
  const { hasta, en } = corte(chat, lado);
  await modelo.marcarLeidos(chat.id, usuario.id);
  const [mensajes, reservas] = await Promise.all([
    modelo.mensajes(chat.id, hasta),
    modelo.reservasDePareja(chat.usuarioId, chat.profesionalId, en),
  ]);
  return {
    chat: { id: chat.id, con: con(chat, lado), reservas: reservas.map(reserva) },
    mensajes: mensajes.map((m) => formatear(m, usuario.id)),
  };
}

// Desde una reserva (Mis citas, la agenda, la ficha): el chat de esa pareja, creado si aún no existía.
async function deReserva(usuario, reservaId) {
  const r = await modelo.participantesDeReserva(reservaId);
  const { profesional } = r?.disponibilidad || {};
  const participa = r && ((usuario.rol === 'usuario' && r.usuarioId === usuario.id)
    || (usuario.rol === 'profesional' && profesional.usuarioId === usuario.id));
  if (!participa) throw noExiste();
  return { id: (await modelo.obtenerOCrear(r.usuarioId, profesional.id)).id };
}

async function enviar(usuario, chatId, texto) {
  const limpio = typeof texto === 'string' ? texto.trim() : '';
  if (limpio.length < reglas.texto.min || limpio.length > reglas.texto.max) {
    throw new ErrorHttp(400, `Escribe un mensaje de hasta ${reglas.texto.max} caracteres`, { texto: `Escribe un mensaje de hasta ${reglas.texto.max} caracteres` });
  }
  const { chat } = await participante(usuario, chatId);
  const mensaje = await modelo.crearMensaje(chat.id, usuario.id, limpio);
  if (usuario.rol === 'profesional' && chat.usuario?.avisosMensajesCorreo) {
    avisos.avisarMensajeNuevo(chat.usuarioId, mensaje.id);
  }
  return { mensaje: formatear(mensaje, usuario.id) };
}

async function eliminar(usuario, chatId) {
  const { chat, lado } = await participante(usuario, chatId);
  await modelo.eliminarPara(chat.id, lado);
  return { id: chat.id };
}

async function noLeidos(usuario) {
  return { total: await modelo.noLeidosDe(usuario) };
}

// Mis citas: mensajes sin leer del chat de cada reserva (la misma cifra en todas las reservas de una pareja).
async function noLeidosPorPareja(usuario) {
  const chats = await modelo.chatsVisibles(usuario);
  return new Map(chats.map((c) => [`${c.usuarioId}-${c.profesionalId}`, c.noLeidos]));
}

// SC-49: cuando la persona confirma su asistencia, el chat con el profesional recibe un mensaje automático en su nombre. Así
// el profesional lo ve en Mensajes y en sus notificaciones aunque no tenga activos los avisos por correo. Si falla, la
// confirmación igual queda guardada.
const FORMATO_DIA = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
function textoAsistencia({ fecha, horaInicio, horaFin }) {
  return `✅ Confirmo mi asistencia a la cita del ${FORMATO_DIA.format(fecha).replace(',', '')}, de ${hora(horaInicio)} a ${hora(horaFin)}. ¡Nos vemos!`;
}
function avisarAsistencia(r) {
  return Promise.resolve()
    .then(async () => {
      const chat = await modelo.obtenerOCrear(r.usuarioId, r.disponibilidad.profesionalId);
      await modelo.crearMensaje(chat.id, r.usuarioId, textoAsistencia(r.disponibilidad));
    })
    .catch((error) => console.error(`[chat] No se pudo avisar la asistencia confirmada: ${error.message}`));
}

module.exports = { listar, abrir, deReserva, enviar, eliminar, noLeidos, noLeidosPorPareja, formatear, avisarAsistencia, textoAsistencia };
