// Variables de entorno para las pruebas: no se usa la base de datos real (el acceso a datos se simula).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'mysql://prueba:prueba@localhost:3306/fitsearch_pruebas';
process.env.JWT_SECRET = 'secreto-de-pruebas';
process.env.JWT_EXPIRES_IN = '1h';
process.env.BCRYPT_COST = '4';
// ID de cliente de Google de prueba (FS-HU-16): la librería de Google se simula en las pruebas.
process.env.GOOGLE_CLIENT_ID = 'pruebas.apps.googleusercontent.com';
// El asistente IA (FS-HU-07) responde en modo simulado: las pruebas nunca llaman al proveedor real aunque
// backend/.env tenga una clave. Las pruebas del proveedor simulan fetch.
process.env.IA_API_KEY = '';
// Las pruebas existentes usan sesiones firmadas y modelos simulados, sin consultar MySQL.
// La invalidación de cuentas y versiones se prueba explícitamente en sesion.api.test.js.
jest.mock('../src/models/sesion.model', () => ({ estadoCuenta: async () => ({ activo: true, versionSesion: 0 }) }));
// FS-HU-30: el catálogo de especialidades vive en MySQL. Las pruebas usan el catálogo inicial de la migración, con
// funciones simples para que jest.resetAllMocks() no las borre. especialidad.model.test.js prueba el modelo real.
jest.mock('../src/models/especialidad.model', () => {
  const catalogo = ['Entrenamiento personal', 'Kinesiología', 'Medicina deportiva', 'Nutrición', 'Psicología deportiva'];
  const clave = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return {
    CATALOGO_DE_PRUEBA: catalogo,
    nombresActivos: async () => catalogo,
    activaPorNombre: async (nombre) => catalogo.find((activa) => clave(activa) === clave(String(nombre ?? ''))) ?? null,
  };
});
// SC-49: los otros lugares de atención de los profesionales viven en MySQL. Las pruebas del buscador y de la ficha parten
// sin lugares adicionales; lugarAtencion.service.test.js prueba el servicio real.
jest.mock('../src/services/lugarAtencion.service', () => {
  const real = jest.requireActual('../src/services/lugarAtencion.service');
  return { ...real, lugaresDe: async () => new Map() };
});
