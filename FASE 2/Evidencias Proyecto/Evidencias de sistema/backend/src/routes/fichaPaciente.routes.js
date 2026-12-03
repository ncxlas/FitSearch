// Fichas por profesional del usuario (SC-49, revisión del 28-11-2026): la lista para el historial de Mis citas y el detalle
// de cada ficha (citas y documentación con ese profesional). Solo la cuenta de usuario ve las suyas.
const { Router } = require('express');
const { param, matchedData } = require('express-validator');
const { autenticar, autorizarRoles } = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const servicio = require('../services/fichaPaciente.service');

const router = Router();
router.use(autenticar, autorizarRoles('usuario'));

router.get('/', async (req, res) => res.json(await servicio.listar(req.usuario)));
router.get('/:profesionalId',
  param('profesionalId').isInt({ min: 1, max: 2147483647 }).withMessage('El profesional indicado no es válido').toInt(),
  validar,
  async (req, res) => res.json(await servicio.detalle(req.usuario, matchedData(req).profesionalId)));

module.exports = router;
