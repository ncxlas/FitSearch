const { Router } = require('express');
const controlador = require('../controllers/asistente.controller');
const validadores = require('../validators/asistente.validators');
const validar = require('../middlewares/validar');
const { autenticar, autorizarRoles } = require('../middlewares/autenticar');

// Asistente IA del usuario (FS-HU-07, DAS D33), del profesional (revisión del PO del 01-12-2026) y del administrador
// (revisión del 02-12-2026), cada uno con sus instrucciones. Cada cuenta ve solo sus conversaciones.
const router = Router();
router.use(autenticar, autorizarRoles('usuario', 'profesional', 'administrador'));
router.get('/estado', controlador.estado);
// SC-47: permiso para que el asistente use el perfil de la persona (solo el usuario: el profesional no lo tiene).
router.put('/permiso-perfil', autorizarRoles('usuario'), validadores.permisoPerfil, validar, controlador.guardarPermisoPerfil);
router.get('/conversaciones', controlador.listar);
router.post('/conversaciones', validadores.mensaje, validar, controlador.iniciar);
router.get('/conversaciones/:id', validadores.id, validar, controlador.obtener);
router.post('/conversaciones/:id/mensajes', validadores.id, validadores.mensaje, validar, controlador.enviar);
router.patch('/conversaciones/:id', validadores.id, validadores.fijada, validar, controlador.fijar);
router.delete('/conversaciones/:id', validadores.id, validar, controlador.eliminar);
// SC-47: valorar una respuesta o guardar la modalidad y el orden elegidos en la tarjeta de la recomendación.
router.patch('/mensajes/:id', validadores.idMensaje, validadores.cambiosMensaje, validar, controlador.actualizarMensaje);
// Pedido del 03-12-2026: guardar en Comidas el plan de macronutrientes o de comidas que armó el asistente del usuario.
router.post('/mensajes/:id/guardar-plan', autorizarRoles('usuario'), validadores.idMensaje, validar, controlador.guardarPlan);
module.exports = router;
