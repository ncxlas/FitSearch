const { Router } = require('express');
const authRoutes = require('./auth.routes');
const perfilRoutes = require('./perfil.routes');

const router = Router();

router.get('/salud', (req, res) => res.json({ estado: 'ok' }));
// Fotos de perfil (15-11-2026): van antes de la agenda, que monta en '/' y exige sesión para todo lo que sigue.
router.use('/fotos', require('./foto.routes'));
router.use('/auth', authRoutes);
router.use('/perfil', perfilRoutes);
router.use('/profesionales', require('./profesional.routes'));
router.use('/especialidades', require('./especialidad.routes'));
// Gimnasios (FS-HU-25; solo gimnasios desde el 30-11-2026, SC-50).
router.use('/establecimientos', require('./establecimiento.routes'));
router.use('/favoritos', require('./favorito.routes'));
router.use('/clima', require('./clima.routes'));
// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026).
router.use('/rutas', require('./ruta.routes'));
router.use('/asistente', require('./asistente.routes'));
router.use('/comidas', require('./comida.routes'));
// Registro de agua del Inicio (FS-HU-33).
router.use('/agua', require('./agua.routes'));
router.use('/administrador', require('./administrador.routes'));
router.use('/verificaciones', require('./verificacion.routes'));
// Clientes y reportes del profesional (FS-HU-27 y FS-HU-28).
router.use('/profesional', require('./actividadProfesional.routes'));
// Chat entre usuario y profesional (FS-HU-31).
router.use('/chats', require('./chats.routes'));
// «Mis documentos» (SC-49): recetas, licencias, exámenes y otros papeles de cada cuenta.
router.use('/documentos', require('./documentoUsuario.routes'));
// Fichas por profesional del usuario en el historial de Mis citas (SC-49, 28-11-2026).
router.use('/fichas', require('./fichaPaciente.routes'));
// Progreso compartido con un profesional (SC-45).
router.use('/compartir', require('./compartir.routes'));
router.use('/', require('./agenda.routes'));

module.exports = router;
