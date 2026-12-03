const { Router, raw } = require('express');
const { body, param, query, matchedData } = require('express-validator');
const { autenticar, autorizarRoles } = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const servicio = require('../services/verificacion.service');
const documentos = require('../services/documento.service');
const ErrorHttp = require('../utils/ErrorHttp');
// SC-49: el mismo cálculo y la misma forma de guardar el RUT que en la cuenta de usuario.
const { normalizarRut, rutValido } = require('../utils/rut');
const router = Router();
router.use(autenticar);
router.get('/mi-solicitud', autorizarRoles('profesional'), async (req, res) => {
  res.json(await servicio.obtenerSolicitud(req.usuario.id));
});
router.post('/mi-solicitud', autorizarRoles('profesional'),
  body('rut').isString().bail().custom(rutValido).withMessage('Ingresa un RUT válido, con guion y dígito verificador').bail().customSanitizer(normalizarRut),
  body('telefono').optional({ values: 'falsy' }).isString().bail().trim().matches(/^\+?[\d\s-]{8,20}$/).withMessage('Ingresa un teléfono válido'), validar,
  async (req, res) => res.json(await servicio.enviarSolicitud(req.usuario.id, { telefono: null, ...matchedData(req) })));
router.post('/documentos', autorizarRoles('profesional'),
  query('tipo').isIn(['identidad', 'titulo', 'antecedentes']), query('nombre').isString().bail().trim().isLength({ min: 1, max: 150 }), validar,
  raw({ type: ['application/pdf', 'image/jpeg', 'image/png', 'application/octet-stream'], limit: '5mb' }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw new ErrorHttp(400, 'Envía el archivo como PDF, JPG o PNG');
    const datos = matchedData(req);
    res.status(201).json({ documento: await documentos.guardar(req.usuario.id, datos.tipo, datos.nombre, req.body) });
  });
router.get('/documentos/:id', param('id').isInt({ min: 1 }).toInt(), validar, async (req, res) => {
  const { documento, buffer } = await documentos.descargar(matchedData(req).id, req.usuario);
  res.set({ 'Content-Type': documento.mime, 'Content-Disposition': `attachment; filename="documento-${documento.id}"; filename*=UTF-8''${encodeURIComponent(documento.nombre).replace(/'/g, '%27')}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).send(buffer);
});
module.exports = router;
