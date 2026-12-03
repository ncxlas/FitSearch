const { Router } = require('express');
const { query } = require('express-validator');
const validar = require('../middlewares/validar');
const { autenticar } = require('../middlewares/autenticar');
const servicio = require('../services/ruta.service');
const { profesionales: { ubicacionChile: CHILE } } = require('../../../shared/reglas.json');

// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026): GET /api/rutas con el origen (la ubicación de la
// persona), el destino (el gimnasio o el lugar del profesional) y el modo. Lo usan el usuario y el profesional (que ve
// la vista previa de su ficha). Los dos puntos deben estar en Chile, como los marcadores del mapa.
const router = Router();
router.use(autenticar);

const unico = (campo) => query(campo).custom((valor) => typeof valor === 'string').withMessage('Indica un solo valor').bail();
const latitud = (campo, nombre) => unico(campo).isFloat({ min: CHILE.latMin, max: CHILE.latMax }).withMessage(`${nombre} debe estar en Chile`);
const longitud = (campo, nombre) => unico(campo).isFloat({ min: CHILE.lngMin, max: CHILE.lngMax }).withMessage(`${nombre} debe estar en Chile`);

const validadores = [
  latitud('origenLat', 'Tu ubicación'), longitud('origenLng', 'Tu ubicación'),
  latitud('destinoLat', 'El destino'), longitud('destinoLng', 'El destino'),
  query('modo').optional().custom((valor) => servicio.MODOS.includes(valor)).withMessage('Elige cómo quieres ir: en auto, a pie o en bicicleta'),
];

router.get('/', validadores, validar, async (req, res) => {
  const { origenLat, origenLng, destinoLat, destinoLng, modo = 'auto' } = req.query;
  res.json({
    ruta: await servicio.calcular({
      origen: { lat: Number(origenLat), lng: Number(origenLng) }, destino: { lat: Number(destinoLat), lng: Number(destinoLng) }, modo,
    }),
  });
});

module.exports = router;
