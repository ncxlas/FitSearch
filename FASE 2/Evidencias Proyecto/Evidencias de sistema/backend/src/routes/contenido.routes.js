const { Router, raw } = require('express');
const { matchedData } = require('express-validator');
const validar = require('../middlewares/validar');
const v = require('../validators/contenido.validators');
const servicio = require('../services/contenido.service');
const geocodificacion = require('../services/geocodificacion.service');
const fotos = require('../services/fotoGimnasio.service');
const { contenido: reglas } = require('../../../shared/reglas.json');

// Contenido del administrador (FS-HU-30): /api/administrador/contenido/{especialidades|alimentos|establecimientos}.
// La autenticación y el rol administrador los exige administrador.routes.
const router = Router();
router.get('/establecimientos/ubicacion', v.ubicacion, validar, async (req, res) => {
  const { comuna, direccion } = matchedData(req, { locations: ['query'] });
  res.json(await geocodificacion.ubicar({ comuna, direccion }));
});
// Fotos de un gimnasio (SC-50): llegan como la imagen misma, ya achicada por el navegador (hasta 600 KB).
const recibirFoto = raw({ type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'], limit: `${reglas.establecimiento.fotos.maxKb}kb` });
router.post('/establecimientos/:id/fotos', v.id, validar, recibirFoto,
  async (req, res) => res.status(201).json(await fotos.agregar(req.params.id, req.body)));
router.put('/establecimientos/:id/fotos/orden', v.id, v.ordenFotos, validar,
  async (req, res) => res.json(await fotos.ordenar(req.params.id, req.body.ids)));
router.delete('/establecimientos/:id/fotos/:fotoId', v.id, v.fotoId, validar,
  async (req, res) => res.json(await fotos.quitar(req.params.id, req.params.fotoId)));
router.get('/:catalogo', v.catalogo, v.listado, validar,
  async (req, res) => res.json(await servicio.listar(req.params.catalogo, matchedData(req, { locations: ['query'] }))));
router.post('/:catalogo', v.catalogo, v.datos, validar,
  async (req, res) => res.status(201).json(await servicio.crear(req.params.catalogo, matchedData(req, { locations: ['body'] }))));
router.put('/:catalogo/:id', v.catalogo, v.id, v.datos, validar,
  async (req, res) => res.json(await servicio.actualizar(req.params.catalogo, req.params.id, matchedData(req, { locations: ['body'] }))));
router.patch('/:catalogo/:id/estado', v.catalogo, v.id, v.estado, validar,
  async (req, res) => res.json(await servicio.cambiarEstado(req.params.catalogo, req.params.id, req.body.activo)));
router.delete('/:catalogo/:id', v.catalogo, v.id, validar, async (req, res) => {
  await servicio.eliminar(req.params.catalogo, req.params.id);
  res.status(204).end();
});
module.exports = router;
