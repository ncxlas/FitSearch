// Chat entre un usuario y un profesional (FS-HU-31): solo los dos participantes.
const { Router } = require('express');
const { param, body, matchedData } = require('express-validator');
const { autenticar, autorizarRoles } = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const servicio = require('../services/chat.service');

const router = Router();
router.use(autenticar, autorizarRoles('usuario', 'profesional'));
const id = param('id').isInt({ min: 1, max: 2147483647 }).withMessage('La conversación indicada no es válida').toInt();

router.get('/', async (req, res) => res.json(await servicio.listar(req.usuario)));
router.get('/no-leidos', async (req, res) => res.json(await servicio.noLeidos(req.usuario)));
// Abre (o crea) el chat de la pareja de una reserva, para los enlaces desde Mis citas, la agenda y la ficha.
router.post('/', body('reservaId').isInt({ min: 1, max: 2147483647 }).withMessage('La reserva indicada no es válida').toInt(), validar,
  async (req, res) => res.json(await servicio.deReserva(req.usuario, matchedData(req).reservaId)));
router.get('/:id', id, validar, async (req, res) => res.json(await servicio.abrir(req.usuario, matchedData(req).id)));
router.post('/:id/mensajes', id, body('texto').isString().withMessage('Escribe un mensaje'), validar,
  async (req, res) => res.status(201).json(await servicio.enviar(req.usuario, matchedData(req).id, req.body.texto)));
// Planes por el chat (SC-46): el profesional envía un plan de comidas o de macronutrientes y la persona lo guarda en sus planes.
const planes = require('../services/planesPorChat.service');
router.post('/:id/planes', id, body('tipo').isIn(['comidas', 'macros']).withMessage('Elige qué plan quieres enviar'),
  body('plan').isObject().withMessage('Falta el plan'), body('texto').optional({ values: 'null' }).isString().withMessage('Escribe un mensaje'), validar,
  async (req, res) => res.status(201).json(await planes.enviar(req.usuario, matchedData(req).id, req.body)));
router.post('/:id/mensajes/:mensajeId/guardar', id, param('mensajeId').isInt({ min: 1, max: 2147483647 }).withMessage('El plan indicado no es válido').toInt(), validar,
  async (req, res) => { const { id: chatId, mensajeId } = matchedData(req); res.status(201).json(await planes.guardar(req.usuario, chatId, mensajeId)); });
// SC-49: documentos por el chat (recetas, licencias, exámenes…). Cualquiera de los dos los envía; quien los recibe los
// guarda en sus documentos. El archivo llega como cuerpo binario y sus datos en la consulta.
const { raw } = require('express');
const { query } = require('express-validator');
const documentos = require('../services/documentoUsuario.service');
const mensajeId = param('mensajeId').isInt({ min: 1, max: 2147483647 }).withMessage('El documento indicado no es válido').toInt();
router.post('/:id/documentos', id,
  query('tipo').isString().withMessage('Elige qué tipo de documento es'), query('titulo').isString().withMessage('Ponle un nombre al documento'),
  query('nombre').optional().isString(), validar,
  raw({ type: ['application/pdf', 'image/jpeg', 'image/png', 'application/octet-stream'], limit: '5mb' }),
  async (req, res) => {
    const { id: chatId, tipo, titulo, nombre } = matchedData(req);
    res.status(201).json(await documentos.enviarPorChat(req.usuario, chatId, { tipo, titulo, nombre }, req.body));
  });
router.get('/:id/mensajes/:mensajeId/archivo', id, mensajeId, validar, async (req, res) => {
  const { id: chatId, mensajeId: mensaje } = matchedData(req);
  const { documento, buffer } = await documentos.descargarDeChat(req.usuario, chatId, mensaje);
  res.set(cabecerasArchivo(documento)).send(buffer);
});
router.post('/:id/mensajes/:mensajeId/guardar-documento', id, mensajeId, validar, async (req, res) => {
  const { id: chatId, mensajeId: mensaje } = matchedData(req);
  res.status(201).json(await documentos.guardarDesdeChat(req.usuario, chatId, mensaje));
});
function cabecerasArchivo(documento) {
  return {
    'Content-Type': documento.mime,
    'Content-Disposition': `inline; filename="documento-${documento.id}"; filename*=UTF-8''${encodeURIComponent(documento.nombre).replace(/'/g, '%27')}`,
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  };
}
// Elimina el chat solo para quien lo pide.
router.delete('/:id', id, validar, async (req, res) => res.json(await servicio.eliminar(req.usuario, matchedData(req).id)));

module.exports = router;
