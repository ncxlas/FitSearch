// «Mis documentos» (SC-49, feedback de usuaria del 27-11-2026): cada cuenta (usuario o profesional) ve, sube, descarga y
// elimina solo sus documentos. El archivo llega como cuerpo binario (PDF, JPG o PNG de hasta 5 MB) y sus datos en la consulta.
const { Router, raw } = require('express');
const { param, query, matchedData } = require('express-validator');
const { autenticar, autorizarRoles } = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const servicio = require('../services/documentoUsuario.service');

const router = Router();
router.use(autenticar, autorizarRoles('usuario', 'profesional'));
const id = param('id').isInt({ min: 1, max: 2147483647 }).withMessage('El documento indicado no es válido').toInt();

router.get('/', async (req, res) => res.json(await servicio.listar(req.usuario)));
router.post('/',
  query('tipo').isString().withMessage('Elige qué tipo de documento es'),
  query('titulo').isString().withMessage('Ponle un nombre al documento'),
  query(['emisor', 'nota', 'nombre', 'fechaDocumento']).optional().isString(),
  query('profesionalId').optional({ values: 'falsy' }).isInt({ min: 1, max: 2147483647 }).withMessage('Elige uno de tus profesionales').toInt(),
  validar,
  raw({ type: ['application/pdf', 'image/jpeg', 'image/png', 'application/octet-stream'], limit: '5mb' }),
  async (req, res) => res.status(201).json(await servicio.subir(req.usuario, matchedData(req, { locations: ['query'] }), req.body)));
router.get('/:id/archivo', id, validar, async (req, res) => {
  const { documento, buffer } = await servicio.descargar(req.usuario, matchedData(req).id);
  res.set({
    'Content-Type': documento.mime,
    'Content-Disposition': `inline; filename="documento-${documento.id}"; filename*=UTF-8''${encodeURIComponent(documento.nombreArchivo).replace(/'/g, '%27')}`,
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  }).send(buffer);
});
router.delete('/:id', id, validar, async (req, res) => res.json(await servicio.eliminar(req.usuario, matchedData(req).id)));

module.exports = router;
