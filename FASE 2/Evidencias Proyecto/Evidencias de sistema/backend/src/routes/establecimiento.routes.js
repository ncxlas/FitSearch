const { Router } = require('express');
const validar = require('../middlewares/validar');
const v = require('../validators/establecimiento.validators');
const servicio = require('../services/establecimiento.service');
const resenas = require('../services/resenaGimnasio.service');
const vProfesional = require('../validators/profesional.validators');
const fotos = require('../services/fotoGimnasio.service');
const { autenticar, autorizarRoles } = require('../middlewares/autenticar');
const { profesionales: reglas } = require('../../../shared/reglas.json');
const { unirEspacios } = require('../utils/regiones');

// Directorio de gimnasios (FS-HU-25; solo gimnasios desde el 30-11-2026, SC-50): /api/establecimientos. Es del usuario,
// como el buscador de profesionales (DAS, D25). Los gimnasios los registra el administrador (FS-HU-30).
const router = Router();

// Fotos de un gimnasio (SC-50): sin sesión, porque una etiqueta <img> no envía el token y son la imagen pública del
// gimnasio. Cada foto tiene su propio id y nunca cambia (se quita y se sube otra), así que el navegador la guarda.
router.get('/fotos/:fotoId', v.fotoId, validar, async (req, res) => {
  const { imagen, tipo } = await fotos.leer(Number(req.params.fotoId));
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type(tipo).send(imagen);
});

router.use(autenticar, autorizarRoles('usuario'));

// Express 5 entrega req.query de solo lectura: los valores ya validados se normalizan aquí.
const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');
const entero = (valor, porDefecto) => (valor === undefined ? porDefecto : Number(valor));
// La ubicación se redondea a 3 decimales (unos 100 m): basta para la distancia y no se guarda en ninguna parte.
const coordenada = (valor) => Math.round(Number(valor) * 1000) / 1000;

const filtrosDesdeConsulta = (query) => ({
  // Revisión del PO del 01-12-2026: búsqueda por nombre, dirección o comuna y calificación mínima en Google.
  q: unirEspacios(query.q),
  calificacionMin: query.calificacion === undefined ? null : Number(query.calificacion),
  comuna: unirEspacios(query.comuna),
  region: texto(query.region),
  servicio: texto(query.servicio),
  ubicacion: query.lat === undefined ? null : { lat: coordenada(query.lat), lng: coordenada(query.lng) },
  distanciaKm: entero(query.distanciaKm, null),
  orden: query.orden || 'nombre',
  pagina: entero(query.pagina, 1),
  limite: entero(query.limite, reglas.porPagina),
});

router.get('/filtros', async (req, res) => res.json(await servicio.filtros()));
router.get('/', v.listar, validar, async (req, res) => res.json(await servicio.listar(filtrosDesdeConsulta(req.query))));
// Revisión del PO del 01-12-2026: todos los gimnasios de la búsqueda para el mapa (no solo los de la página).
router.get('/mapa', v.listar, validar, async (req, res) => res.json(await servicio.mapa(filtrosDesdeConsulta(req.query))));
router.get('/:id', v.id, validar, async (req, res) => res.json(await servicio.ficha(Number(req.params.id), req.usuario)));

// Reseñas de gimnasios (revisión del PO del 01-12-2026): las mismas reglas que las de profesionales.
router.get('/:id/resenas', v.id, vProfesional.pagina, vProfesional.tipoResena, validar,
  async (req, res) => res.json(await resenas.listar(Number(req.params.id), req.usuario.id, Number(req.query.pagina || 1), req.query.tipo || undefined)));
router.put('/:id/resenas', v.id, vProfesional.guardarResena, validar, async (req, res) => {
  const { creada, ...respuesta } = await resenas.guardar(Number(req.params.id), req.usuario, { puntaje: req.body.puntaje, comentario: req.body.comentario });
  res.status(creada ? 201 : 200).json(respuesta);
});
router.delete('/:id/resenas', v.id, validar, async (req, res) => res.json(await resenas.eliminar(Number(req.params.id), req.usuario.id)));

module.exports = router;
