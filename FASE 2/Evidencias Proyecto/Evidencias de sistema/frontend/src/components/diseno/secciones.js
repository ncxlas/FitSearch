// Secciones de la aplicación con sesión: las usan el menú lateral, la barra inferior y la página "Próximamente"
// (los accesos rápidos del Inicio se quitaron el 01-12-2026, revisión del PO). Las marcadas como próximamente aún no están construidas.
// El usuario y el profesional tienen cada uno su propio espacio, con su menú y su Inicio (DAS, D25).
export const SECCIONES = {
  inicio: { ruta: '/inicio', nombre: 'Inicio', icono: 'casa' },
  profesionales: { ruta: '/profesionales', nombre: 'Profesionales', icono: 'profesional' },
  // Directorio de gimnasios que registra el administrador (FS-HU-25 y FS-HU-30). Los centros de salud salieron de
  // FitSearch el 30-11-2026 (SC-50).
  gimnasios: { ruta: '/gimnasios', nombre: 'Gimnasios', icono: 'mancuerna' },
  // El historial de chats vive dentro del asistente IA, no en el menú (decisión del PO del 05-10-2026; FS-HU-07).
  asistente: { ruta: '/asistente', nombre: 'Asistente IA', icono: 'chispa' },
  // Gestor de alimentación (FS-HU-09 y FS-HU-10).
  comidas: { ruta: '/comidas', nombre: 'Comidas', icono: 'comida' },
  perfil: { ruta: '/perfil', nombre: 'Mi perfil', icono: 'usuario' },
  favoritos: { ruta: '/favoritos', nombre: 'Favoritos', icono: 'corazon' },
  configuracion: { ruta: '/configuracion', nombre: 'Configuración', icono: 'ajustes' },
  citas: {
    ruta: '/citas', nombre: 'Mis citas', icono: 'calendario',
    descripcion: 'Pronto podrás reservar horas con profesionales y ver aquí tus próximas citas.',
  },
  // SC-49 (feedback de usuaria): recetas, licencias, exámenes y otros papeles.
  // SC-49 (28-11-2026): sin botón en el menú; los documentos están en el historial de Mis citas, por profesional.
  documentos: { ruta: '/citas?grupo=historial', nombre: 'Mis documentos', icono: 'documento' },
};

export const MENU_LATERAL = ['inicio', 'profesionales', 'gimnasios', 'asistente', 'comidas', 'perfil', 'citas'];
export const BARRA_INFERIOR = [
  { seccion: 'inicio', nombre: 'Inicio', icono: 'casa' },
  { seccion: 'profesionales', nombre: 'Profesionales', icono: 'buscar' },
  // Mismo ícono que «Asistente IA» en el menú lateral (18-11-2026, pedido del PO).
  { seccion: 'asistente', nombre: 'Chat IA', icono: 'chispa' },
  { seccion: 'comidas', nombre: 'Comidas', icono: 'comida' },
  { seccion: 'perfil', nombre: 'Perfil', icono: 'usuario' },
];

// Espacio del profesional (mockup del PO del 04-10-2026).
export const SECCIONES_PROFESIONAL = {
  inicio: { ruta: '/profesional/inicio', nombre: 'Inicio', icono: 'casa' },
  agenda: {
    ruta: '/profesional/agenda', nombre: 'Agenda', icono: 'calendario',
    descripcion: 'Pronto podrás publicar tus horarios disponibles y ver tus citas de la semana.',
  },
  // FS-HU-27 y FS-HU-28 (Clientes y Reportes, PR #50), FS-HU-29 y FS-HU-31 (Configuración y Mensajes, PR #49).
  clientes: { ruta: '/profesional/clientes', nombre: 'Clientes', icono: 'grupo' },
  perfil: { ruta: '/profesional/perfil', nombre: 'Perfil profesional', icono: 'medico' },
  mensajes: { ruta: '/profesional/mensajes', nombre: 'Mensajes', icono: 'chat' },
  reportes: { ruta: '/profesional/reportes', nombre: 'Reportes', icono: 'grafico' },
  configuracion: { ruta: '/profesional/configuracion', nombre: 'Configuración', icono: 'ajustes' },
  // Revisión del PO del 01-12-2026: asistente de IA del profesional, para todo lo de su espacio.
  asistente: { ruta: '/profesional/asistente', nombre: 'Asistente IA', icono: 'chispa' },
  // SC-49: la documentación de cada cliente está en Clientes › Ver historial (28-11-2026).
  documentos: { ruta: '/profesional/clientes', nombre: 'Documentos', icono: 'documento' },
};

// Espacio del administrador (11-11-2026): mismo diseño que los otros espacios. Verificaciones va segunda porque es la cola
// de trabajo del día; Profesionales es el directorio.
export const SECCIONES_ADMINISTRADOR = {
  // Revisión del PO del 02-12-2026: el botón se llama «Inicio», como en los otros espacios.
  dashboard: { ruta: '/admin/dashboard', nombre: 'Inicio', icono: 'casa' },
  verificaciones: { ruta: '/admin/verificaciones', nombre: 'Verificaciones', icono: 'escudo' },
  profesionales: { ruta: '/admin/profesionales', nombre: 'Profesionales', icono: 'profesional' },
  usuarios: { ruta: '/admin/usuarios', nombre: 'Usuarios', icono: 'grupo' },
  reportes: { ruta: '/admin/reportes', nombre: 'Reportes', icono: 'grafico' },
  // Catálogos de especialidades, alimentos y establecimientos (FS-HU-30).
  contenido: { ruta: '/admin/contenido', nombre: 'Contenido', icono: 'capas' },
  // Revisión del PO del 02-12-2026: asistente de IA del administrador.
  asistente: { ruta: '/admin/asistente', nombre: 'Asistente IA', icono: 'chispa' },
};

export const ESPACIOS = {
  // Mensajes de las reservas (FS-HU-31) va al final del menú del usuario, después de Mis citas.
  usuario: { secciones: { ...SECCIONES, mensajes: { ruta: '/mensajes', nombre: 'Mensajes', icono: 'chat' } }, menu: [...MENU_LATERAL, 'mensajes'], barra: BARRA_INFERIOR },
  profesional: {
    secciones: SECCIONES_PROFESIONAL,
    menu: ['inicio', 'agenda', 'clientes', 'mensajes', 'asistente', 'reportes', 'perfil'],
    barra: [
      { seccion: 'inicio', nombre: 'Inicio', icono: 'casa' },
      { seccion: 'agenda', nombre: 'Agenda', icono: 'calendario' },
      // Revisión del PO del 01-12-2026: el asistente de IA también en la barra del celular, al centro como en la del usuario.
      { seccion: 'asistente', nombre: 'Chat IA', icono: 'chispa' },
      { seccion: 'clientes', nombre: 'Clientes', icono: 'grupo' },
      { seccion: 'perfil', nombre: 'Perfil', icono: 'usuario' },
    ],
  },
  administrador: {
    secciones: SECCIONES_ADMINISTRADOR,
    menu: ['dashboard', 'verificaciones', 'profesionales', 'usuarios', 'reportes', 'contenido', 'asistente'],
    barra: [
      { seccion: 'dashboard', nombre: 'Inicio', icono: 'casa' },
      { seccion: 'verificaciones', nombre: 'Verificar', icono: 'escudo' },
      { seccion: 'asistente', nombre: 'Chat IA', icono: 'chispa' },
      { seccion: 'usuarios', nombre: 'Usuarios', icono: 'grupo' },
      { seccion: 'reportes', nombre: 'Reportes', icono: 'grafico' },
    ],
  },
};

const proximasDe = (secciones) => Object.keys(secciones).filter((clave) => secciones[clave].proximamente);
export const SECCIONES_PROXIMAMENTE = proximasDe(SECCIONES);
export const SECCIONES_PROXIMAMENTE_PROFESIONAL = proximasDe(SECCIONES_PROFESIONAL);
