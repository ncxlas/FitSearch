// Lógica de negocio del perfil: tipo de cuenta (pantalla "Elegir perfil"; DAS, D25), datos básicos (FS-HU-02),
// objetivos y estilo de vida (FS-HU-18) e información de salud (FS-HU-19).
const usuarioModel = require('../models/usuario.model');
const { ROLES_CUENTA, refirmarToken } = require('./auth.service');
const perfilModel = require('../models/perfil.model');
const saludModel = require('../models/salud.model');
const { requerimientoCalorico } = require('./nutricion.service');
const ErrorHttp = require('../utils/ErrorHttp');

const aNumero = (valor) => (valor === null || valor === undefined ? null : Number(valor));
const lista = (valor) => (Array.isArray(valor) ? valor : []);

function formatearPerfil(perfil) {
  const datos = {
    pesoKg: aNumero(perfil?.pesoKg),
    alturaCm: aNumero(perfil?.alturaCm),
    edad: perfil?.edad ?? null,
    sexo: perfil?.sexo ?? null,
    actividadFisica: perfil?.actividadFisica ?? null,
  };
  return {
    perfil: datos,
    completo: Object.values(datos).every((valor) => valor !== null),
    requerimientoCaloricoKcal: requerimientoCalorico(datos),
  };
}

function formatearObjetivos(perfil) {
  return {
    objetivoPrincipal: perfil?.objetivoPrincipal ?? null,
    comidasDia: perfil?.comidasDia ?? null,
    horasSueno: perfil?.horasSueno ?? null,
  };
}

function formatearSalud(salud) {
  if (!salud) return null;
  return {
    condicionesMedicas: lista(salud.condicionesMedicas),
    // SC-49: cuál es la condición cuando se marcó «Otra».
    condicionOtra: salud.condicionOtra ?? null,
    tomaMedicamentos: salud.tomaMedicamentos,
    medicamentos: lista(salud.medicamentos),
    alergias: lista(salud.alergias),
  };
}

async function obtener(usuarioId) {
  const usuario = await usuarioModel.buscarPorIdConPerfil(usuarioId);
  if (!usuario) {
    throw new ErrorHttp(401, 'La sesión no corresponde a un usuario válido');
  }
  const basico = formatearPerfil(usuario.perfil);
  const objetivos = formatearObjetivos(usuario.perfil);
  const salud = formatearSalud(usuario.informacionSalud);
  return {
    usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol.nombre, rolConfirmado: usuario.rolConfirmado === true },
    ...basico,
    objetivos,
    salud,
    // Pasos del perfil: tipoCuenta se resuelve en "Elegir perfil" y los otros tres en el asistente del usuario.
    pasos: {
      tipoCuenta: usuario.rolConfirmado === true,
      datosPersonales: basico.completo,
      objetivos: Object.values(objetivos).every((valor) => valor !== null),
      salud: salud !== null,
    },
  };
}

// "Elegir perfil" (DAS, D25): la persona indica una sola vez si usa FitSearch como usuario o como profesional.
// Para cambiarlo después hay que pedírselo al administrador (CU-07).
async function actualizarTipoCuenta(usuarioId, { rol }, vencimientoToken) {
  if (!ROLES_CUENTA.includes(rol)) {
    throw new ErrorHttp(400, 'Los datos enviados no son válidos', { rol: 'Selecciona el tipo de cuenta' });
  }
  const usuario = await usuarioModel.confirmarRol(usuarioId, rol);
  if (!usuario) {
    throw new ErrorHttp(409, 'Ya elegiste cómo usar FitSearch. Si necesitas cambiarlo, el administrador de FitSearch puede hacerlo.');
  }
  // Se devuelve un token nuevo porque el rol viaja dentro del token.
  return { ...(await obtener(usuarioId)), token: refirmarToken(usuario, vencimientoToken) };
}

async function actualizar(usuarioId, { pesoKg, alturaCm, edad, sexo, actividadFisica }) {
  await perfilModel.guardar(usuarioId, { pesoKg, alturaCm, edad, sexo, actividadFisica });
  return obtener(usuarioId);
}

async function actualizarObjetivos(usuarioId, { objetivoPrincipal, comidasDia, horasSueno }) {
  await perfilModel.guardar(usuarioId, { objetivoPrincipal, comidasDia, horasSueno });
  return obtener(usuarioId);
}

async function actualizarSalud(usuarioId, { condicionesMedicas, condicionOtra, tomaMedicamentos, medicamentos, alergias }) {
  await saludModel.guardar(usuarioId, {
    condicionesMedicas,
    // Solo se guarda si marcó «Otra» (el validador ya exige el texto en ese caso).
    condicionOtra: condicionesMedicas.includes('otra') ? String(condicionOtra ?? '').trim() : null,
    tomaMedicamentos,
    medicamentos: tomaMedicamentos ? medicamentos : [],
    alergias,
  });
  return obtener(usuarioId);
}

module.exports = { obtener, actualizarTipoCuenta, actualizar, actualizarObjetivos, actualizarSalud, formatearPerfil };
