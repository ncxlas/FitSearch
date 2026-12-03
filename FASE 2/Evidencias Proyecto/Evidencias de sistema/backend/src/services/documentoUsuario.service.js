// «Mis documentos» (SC-49, feedback de usuaria del 27-11-2026): recetas, licencias, exámenes y otros papeles. La persona
// los sube o los guarda desde el chat con su profesional («Guardar en mis documentos»), y el profesional y la persona se los
// pueden enviar por el chat. Cada cuenta ve solo los suyos. Los archivos se guardan en el almacenamiento del backend con una
// clave aleatoria, igual que los documentos de verificación (documento.service): solo PDF, JPG o PNG reconocidos por su
// contenido y de hasta 5 MB.
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const prisma = require('../models/prisma');
const chatModelo = require('../models/chat.model');
const { detectarMime } = require('./documento.service');
const avisos = require('./aviso.service');
const ErrorHttp = require('../utils/ErrorHttp');
const { documentos: reglas } = require('../../../shared/reglas.json');

const carpeta = path.resolve(process.env.DOCUMENTS_STORAGE_DIR || path.join(__dirname, '../../storage/documentos'));
const CLAVE_VALIDA = /^[a-f0-9-]{36}\.data$/;
const TIPOS = reglas.tipos.map(({ valor }) => valor);
const ETIQUETA = Object.fromEntries(reglas.tipos.map(({ valor, etiqueta }) => [valor, etiqueta]));
const MAX_BYTES = reglas.maxMb * 1024 * 1024;
const noEncontrado = () => new ErrorHttp(404, 'No encontramos este documento');

// ---------- Archivos ----------
const limpiar = (texto) => [...String(texto ?? '')].filter((c) => c.codePointAt(0) >= 32 && c.codePointAt(0) !== 127).join('').trim();
async function guardarArchivo(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > MAX_BYTES) {
    throw new ErrorHttp(400, `El archivo debe pesar hasta ${reglas.maxMb} MB`, { archivo: `Adjunta un archivo de hasta ${reglas.maxMb} MB` });
  }
  let mime;
  try { mime = detectarMime(buffer); } catch { throw new ErrorHttp(400, `Adjunta un ${reglas.formatos} válido`, { archivo: `Adjunta un ${reglas.formatos}` }); }
  const clave = `${randomUUID()}.data`;
  await fs.mkdir(carpeta, { recursive: true });
  await fs.writeFile(path.join(carpeta, clave), buffer, { flag: 'wx', mode: 0o600 });
  return { clave, mime, tamano: buffer.length };
}
async function leerArchivo(clave) {
  if (!CLAVE_VALIDA.test(clave)) throw new ErrorHttp(404, 'El documento no está disponible');
  try { return await fs.readFile(path.join(carpeta, clave)); }
  catch (error) { if (error.code === 'ENOENT') throw new ErrorHttp(404, 'El documento no está disponible'); throw error; }
}
async function copiarArchivo(clave) {
  const buffer = await leerArchivo(clave);
  return guardarArchivo(buffer);
}
async function eliminarArchivos(claves = []) {
  for (const clave of claves) {
    if (!CLAVE_VALIDA.test(clave)) continue;
    await fs.unlink(path.join(carpeta, clave)).catch((error) => {
      if (error.code !== 'ENOENT') console.error(`[documentos] No se pudo borrar ${clave}: ${error.message}`);
    });
  }
}

// ---------- Datos ----------
function validarDatos({ tipo, titulo, emisor, nota, fechaDocumento, nombre }) {
  const detalles = {};
  const limpio = { tipo, titulo: limpiar(titulo), emisor: limpiar(emisor) || null, nota: limpiar(nota) || null, nombreArchivo: limpiar(nombre) || 'documento' };
  if (!TIPOS.includes(tipo)) detalles.tipo = 'Elige qué tipo de documento es';
  if (limpio.titulo.length < reglas.titulo.min || limpio.titulo.length > reglas.titulo.max) detalles.titulo = `Ponle un nombre de ${reglas.titulo.min} a ${reglas.titulo.max} caracteres`;
  if (limpio.emisor && limpio.emisor.length > reglas.emisor.max) detalles.emisor = `Usa hasta ${reglas.emisor.max} caracteres`;
  if (limpio.nota && limpio.nota.length > reglas.nota.max) detalles.nota = `Usa hasta ${reglas.nota.max} caracteres`;
  if (fechaDocumento) {
    const fecha = new Date(`${fechaDocumento}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaDocumento) || Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== fechaDocumento) {
      detalles.fechaDocumento = 'Indica una fecha válida';
    } else limpio.fechaDocumento = fecha;
  }
  limpio.nombreArchivo = limpio.nombreArchivo.slice(0, 150);
  if (Object.keys(detalles).length) throw new ErrorHttp(400, Object.values(detalles)[0], detalles);
  return limpio;
}

const formatear = (d) => ({
  id: d.id,
  tipo: d.tipo,
  tipoEtiqueta: ETIQUETA[d.tipo] ?? 'Documento',
  titulo: d.titulo,
  emisor: d.emisor ?? (d.profesional?.usuario?.nombre ?? null),
  profesional: d.profesional ? { id: d.profesional.id, nombre: d.profesional.usuario.nombre, especialidad: d.profesional.especialidad } : null,
  fechaDocumento: d.fechaDocumento ? d.fechaDocumento.toISOString().slice(0, 10) : null,
  nota: d.nota ?? null,
  origen: d.origen,
  nombreArchivo: d.nombreArchivo,
  mime: d.mime,
  tamano: d.tamano,
  fechaCreacion: d.fechaCreacion.toISOString(),
});
const incluir = { profesional: { select: { id: true, especialidad: true, usuario: { select: { nombre: true } } } } };

async function exigirCupo(usuarioId) {
  if (await prisma.documentoUsuario.count({ where: { usuarioId } }) >= reglas.maxPorCuenta) {
    throw new ErrorHttp(409, `Puedes guardar hasta ${reglas.maxPorCuenta} documentos. Elimina alguno para agregar otro`);
  }
}

async function listar(usuario) {
  const filas = await prisma.documentoUsuario.findMany({ where: { usuarioId: usuario.id }, include: incluir, orderBy: [{ fechaCreacion: 'desc' }, { id: 'desc' }] });
  // Profesionales con los que la persona tiene un chat, para elegir de quién es un documento propio.
  const chats = usuario.rol === 'usuario'
    ? await prisma.chatCita.findMany({ where: { usuarioId: usuario.id }, select: { profesional: { select: { id: true, especialidad: true, usuario: { select: { nombre: true } } } } } })
    : [];
  return {
    documentos: filas.map(formatear),
    profesionales: chats.map(({ profesional: p }) => ({ id: p.id, nombre: p.usuario.nombre, especialidad: p.especialidad })),
  };
}

async function subir(usuario, datos, buffer) {
  const limpio = validarDatos(datos);
  await exigirCupo(usuario.id);
  // Solo se enlaza un profesional con el que la persona tiene un chat o una reserva (no se puede atribuir a cualquiera).
  let profesionalId = null;
  if (datos.profesionalId) {
    const pedido = Number(datos.profesionalId);
    const chat = await prisma.chatCita.findFirst({ where: { usuarioId: usuario.id, profesionalId: pedido }, select: { profesionalId: true } });
    const reserva = chat ? null : await prisma.reserva.findFirst({ where: { usuarioId: usuario.id, disponibilidad: { profesionalId: pedido } }, select: { id: true } });
    if (!chat && !reserva) throw new ErrorHttp(400, 'Elige uno de tus profesionales', { profesionalId: 'Elige uno de tus profesionales' });
    profesionalId = pedido;
  }
  const archivo = await guardarArchivo(buffer);
  try {
    const fila = await prisma.documentoUsuario.create({ data: { usuarioId: usuario.id, ...limpio, profesionalId, origen: 'propio', ...archivo }, include: incluir });
    return { documento: formatear(fila) };
  } catch (error) {
    await eliminarArchivos([archivo.clave]);
    throw error;
  }
}

async function propio(usuario, id) {
  const fila = await prisma.documentoUsuario.findFirst({ where: { id, usuarioId: usuario.id }, include: incluir });
  if (!fila) throw noEncontrado();
  return fila;
}
async function descargar(usuario, id) {
  const documento = await propio(usuario, id);
  return { documento, buffer: await leerArchivo(documento.clave) };
}
async function eliminar(usuario, id) {
  const documento = await propio(usuario, id);
  await prisma.documentoUsuario.delete({ where: { id: documento.id } });
  await eliminarArchivos([documento.clave]);
  return { id: documento.id };
}

// ---------- Por el chat ----------
async function participante(usuario, chatId) {
  const chat = await chatModelo.buscar(chatId);
  if (chat && usuario.rol === 'usuario' && chat.usuarioId === usuario.id) return { chat, lado: 'usuario' };
  if (chat && usuario.rol === 'profesional' && chat.profesional.usuarioId === usuario.id) return { chat, lado: 'profesional' };
  throw new ErrorHttp(404, 'No encontramos esta conversación');
}

// El profesional o la persona envía un documento; llega como un mensaje con el archivo adjunto.
async function enviarPorChat(usuario, chatId, datos, buffer) {
  const { chat, lado } = await participante(usuario, chatId);
  const limpio = validarDatos({ ...datos, emisor: null, nota: null });
  const archivo = await guardarArchivo(buffer);
  try {
    const mensaje = await prisma.mensajeCita.create({
      data: {
        chatId: chat.id, autorId: usuario.id, texto: `Te envié un documento: «${limpio.titulo}» (${ETIQUETA[limpio.tipo].toLowerCase()}).`,
        adjunto: { tipo: 'documento', automatico: true, documento: { ...archivo, nombre: limpio.nombreArchivo, titulo: limpio.titulo, tipoDocumento: limpio.tipo } },
      },
      select: chatModelo.seleccionMensaje,
    });
    if (lado === 'profesional' && chat.usuario?.avisosMensajesCorreo) avisos.avisarMensajeNuevo(chat.usuarioId, mensaje.id);
    return { mensaje: require('./chat.service').formatear(mensaje, usuario.id) };
  } catch (error) {
    await eliminarArchivos([archivo.clave]);
    throw error;
  }
}

async function mensajeConDocumento(usuario, chatId, mensajeId) {
  const { chat, lado } = await participante(usuario, chatId);
  const mensaje = await prisma.mensajeCita.findFirst({ where: { id: mensajeId, chatId: chat.id }, select: { ...chatModelo.seleccionMensaje, chatId: true } });
  if (mensaje?.adjunto?.tipo !== 'documento') throw noEncontrado();
  return { chat, lado, mensaje };
}

async function descargarDeChat(usuario, chatId, mensajeId) {
  const { mensaje } = await mensajeConDocumento(usuario, chatId, mensajeId);
  const { documento } = mensaje.adjunto;
  return { documento: { nombre: documento.nombre, mime: documento.mime, id: mensaje.id }, buffer: await leerArchivo(documento.clave) };
}

// Quien recibe el documento lo guarda en sus documentos (una vez). El archivo se copia: el documento guardado sigue
// disponible aunque el chat se elimine.
async function guardarDesdeChat(usuario, chatId, mensajeId) {
  const { chat, lado, mensaje } = await mensajeConDocumento(usuario, chatId, mensajeId);
  if (mensaje.autorId === usuario.id) throw new ErrorHttp(409, 'Este documento lo enviaste tú');
  if (mensaje.guardadoEn) throw new ErrorHttp(409, 'Ya guardaste este documento en tus documentos');
  await exigirCupo(usuario.id);
  const { documento } = mensaje.adjunto;
  const deProfesional = lado === 'usuario';
  const emisor = deProfesional
    ? [chat.profesional.usuario?.nombre, chat.profesional.especialidad].filter(Boolean).join(' · ')
    : chat.usuario?.nombre ?? null;
  const archivo = await copiarArchivo(documento.clave);
  try {
    const fila = await prisma.$transaction(async (tx) => {
      const { count } = await tx.mensajeCita.updateMany({ where: { id: mensaje.id, guardadoEn: null }, data: { guardadoEn: new Date() } });
      if (!count) throw new ErrorHttp(409, 'Ya guardaste este documento en tus documentos');
      return tx.documentoUsuario.create({
        data: {
          usuarioId: usuario.id, tipo: TIPOS.includes(documento.tipoDocumento) ? documento.tipoDocumento : 'otro', titulo: documento.titulo,
          emisor: emisor || null, profesionalId: deProfesional ? chat.profesionalId : null, origen: 'chat', mensajeId: mensaje.id,
          nombreArchivo: documento.nombre, ...archivo,
        },
        include: incluir,
      });
    });
    return { documento: formatear(fila) };
  } catch (error) {
    await eliminarArchivos([archivo.clave]);
    throw error;
  }
}

// ---------- Por profesional (SC-49, revisión del 28-11-2026) ----------
// La documentación de una persona con un profesional, vista por una de las dos cuentas y del más reciente al más
// antiguo: lo que esa cuenta guardó (relacionado con ese profesional o guardado desde su chat) y los documentos que van y
// vienen por el chat y todavía no guarda. Respeta lo que la cuenta eliminó del chat y nunca entrega la clave del archivo.
const esDocumento = (m) => m.adjunto?.tipo === 'documento' && m.adjunto.documento;
const MENSAJES_CON_DOCUMENTO = { adjunto: { path: '$.tipo', equals: 'documento' } };

function entradaDeChat(m, chatId, cuentaId) {
  const { documento } = m.adjunto;
  const tipo = TIPOS.includes(documento.tipoDocumento) ? documento.tipoDocumento : 'otro';
  return {
    clave: `chat-${m.id}`, fuente: 'chat', chatId, mensajeId: m.id, tipo, tipoEtiqueta: ETIQUETA[tipo],
    titulo: documento.titulo || documento.nombre, nombreArchivo: documento.nombre, mime: documento.mime, tamano: documento.tamano,
    enviadoPorMi: m.autorId === cuentaId, guardado: Boolean(m.guardadoEn), fecha: m.fechaCreacion.toISOString(),
  };
}
const entradaGuardada = (d) => ({ clave: `doc-${d.id}`, fuente: 'guardado', documento: formatear(d), fecha: (d.fechaDocumento ?? d.fechaCreacion).toISOString() });

async function documentosDePareja(cuenta, { chat, profesionalId = null, lado }) {
  const hasta = !chat ? 0 : lado === 'usuario' ? chat.borradoUsuarioHasta ?? 0 : chat.borradoProfesionalHasta ?? 0;
  const mensajes = chat
    ? (await prisma.mensajeCita.findMany({ where: { chatId: chat.id, ...MENSAJES_CON_DOCUMENTO }, select: { id: true, autorId: true, adjunto: true, guardadoEn: true, fechaCreacion: true }, orderBy: { id: 'desc' } })).filter(esDocumento)
    : [];
  const condiciones = [];
  if (lado === 'usuario' && profesionalId) condiciones.push({ profesionalId });
  if (mensajes.length) condiciones.push({ mensajeId: { in: mensajes.map((m) => m.id) } });
  const guardados = condiciones.length
    ? await prisma.documentoUsuario.findMany({ where: { usuarioId: cuenta.id, OR: condiciones }, include: incluir })
    : [];
  const yaGuardados = new Set(guardados.map((d) => d.mensajeId).filter(Boolean));
  return [
    ...guardados.map(entradaGuardada),
    ...mensajes.filter((m) => m.id > hasta && !yaGuardados.has(m.id)).map((m) => entradaDeChat(m, chat.id, cuenta.id)),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.clave.localeCompare(a.clave));
}

// Claves de los archivos de una cuenta, para borrarlos al eliminarla (SC-42).
async function clavesDe(usuarioId) {
  return (await prisma.documentoUsuario.findMany({ where: { usuarioId }, select: { clave: true } })).map((d) => d.clave);
}

module.exports = {
  listar, subir, descargar, eliminar, enviarPorChat, descargarDeChat, guardarDesdeChat, clavesDe, eliminarArchivos, formatear, ETIQUETA,
  documentosDePareja, MENSAJES_CON_DOCUMENTO,
};
