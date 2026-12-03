// Íconos de línea usados en la interfaz (SVG en línea, heredan el color del texto).
const TRAZOS = {
  actualizar: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M6.1 7a7 7 0 0 1 11.8-1L20 9M4 15l2.1 3A7 7 0 0 0 17.9 17" /></>,
  camara: <><path d="M8 6l2-3h4l2 3h5v15H3V6Z" /><circle cx="12" cy="13" r="4" /></>,
  buscar: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  usuario: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>,
  correo: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  candado: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  ojo: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  ojoTachado: <><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="m3 3 18 18" /></>,
  flecha: <path d="M5 12h14m-6-6 6 6-6 6" />,
  flechaIzquierda: <path d="M19 12H5m6-6-6 6 6 6" />,
  maletin: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>,
  enlace: <><path d="m10 14 4-4M8 16l-1 1a4 4 0 0 1-5-5l4-4a4 4 0 0 1 5 0M16 8l1-1a4 4 0 0 1 5 5l-4 4a4 4 0 0 1-5 0" /></>,
  documento: <><path d="M14 3H5v18h14V8Z" /><path d="M14 3v5h5M8 12h8M8 16h6" /></>,
  salir: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9" />,
  balanza: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 9a4 4 0 0 1 8 0Z" /><path d="m12 9 1.2-2" /></>,
  regla: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M7 6h4M7 10h3M7 14h4M7 18h3" /></>,
  calendario: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  // Accesos a las citas (SC-49): consultar, confirmar y anular una hora.
  calendarioBuscar: <><path d="M21 11V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6M3 10h18M8 3v4M16 3v4" /><circle cx="17" cy="17" r="3" /><path d="m19.2 19.2 1.8 1.8" /></>,
  calendarioCheck: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4m-7 11 2 2 4-4" /></>,
  calendarioX: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4m-6 11 4 4m0-4-4 4" /></>,
  // Formación del profesional (FS-HU-29).
  birrete: <><path d="m2 9 10-5 10 5-10 5Z" /><path d="M6 11v5c3 2 9 2 12 0v-5" /><path d="M22 9v6" /></>,
  persona: <><circle cx="10" cy="14" r="5" /><path d="M14 10l6-6m-5 0h5v5" /></>,
  actividad: <><circle cx="14" cy="4" r="2" /><path d="m7 21 3-6 3 2v5M10 15l1-6 4 3 3-1M11 9 7 10l-2 3" /></>,
  objetivoBajar: <><path d="M12 3v14m-5-5 5 5 5-5" /><path d="M5 21h14" /></>,
  objetivoMantener: <><path d="M4 12h16" /><path d="M4 8h16M4 16h16" opacity=".35" /></>,
  mancuerna: <><path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12" /></>,
  rayo: <path d="M13 2 4 14h7l-1 8 9-12h-7Z" />,
  mas: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  check: <path d="m5 12 5 5 9-10" />,
  // Valoración de las respuestas del asistente (SC-47): «me sirvió» y «no me sirvió».
  meGusta: <><path d="M7 10v10H4V10Z" /><path d="M7 10l4.2-6.3a1.8 1.8 0 0 1 3.2 1.5L13.6 9H19a2 2 0 0 1 2 2.4l-1.4 6.8A2.2 2.2 0 0 1 17.4 20H7" /></>,
  noMeGusta: <g transform="rotate(180 12 12)"><path d="M7 10v10H4V10Z" /><path d="M7 10l4.2-6.3a1.8 1.8 0 0 1 3.2 1.5L13.6 9H19a2 2 0 0 1 2 2.4l-1.4 6.8A2.2 2.2 0 0 1 17.4 20H7" /></g>,
  lapiz: <><path d="M4 20h4L19 9l-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></>,
  escudo: <><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6Z" /><path d="m9 12 2 2 4-4" /></>,
  corazon: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  grafico: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  estrella: <path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8Z" />,
  candadoCerrado: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2" /></>,
  medico: <><path d="M6 3v6a4 4 0 0 0 8 0V3" /><path d="M10 13v2a5 5 0 0 0 10 0v-2" /><circle cx="20" cy="11" r="2" /></>,
  // Navegación de la aplicación con sesión (Inicio, menú lateral y barra inferior).
  casa: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h5v-6h4v6h5V10" /></>,
  profesional: <><circle cx="10" cy="8" r="4" /><path d="M3 21c0-4 3.1-7 7-7 1.2 0 2.3.3 3.2.8" /><circle cx="17.5" cy="17.5" r="2.5" /><path d="m19.3 19.3 2.2 2.2" /></>,
  hospital: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M12 7.5v6M9 10.5h6M10 21v-3.5h4V21" /></>,
  pastilla: <><path d="M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7Z" /><path d="m7 7 7 7" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4Z" /><path d="M8 9h8M8 12h5" /></>,
  chispa: <><path d="M11 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" /><path d="M19 15v5M16.5 17.5h5" /></>,
  campana: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  // Flechas de los carruseles (11-11-2026).
  chevronIzquierda: <path d="m15 6-6 6 6 6" />,
  chevronDerecha: <path d="m9 6 6 6-6 6" />,
  filtro: <><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
  mira: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
  diana: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  fuego: <path d="M12 21c-3.9 0-7-2.7-7-6.5 0-3 2-5.2 3.5-6.5.3 2 1.2 3 2.5 3.5C11 8 12 5 14 3c1 3 5 5.5 5 11 0 4-3.1 7-7 7Z" />,
  gota: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />,
  comida: <><path d="M7 3v8a2 2 0 0 0 4 0V3M9 3v18" /><path d="M17 3c-1.7 1.3-2.5 3.5-2.5 6.5V13H17v8" /></>,
  grupo: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2" /></>,
  ajustes: <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  // Clima del Inicio del profesional.
  sol: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  luna: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  nube: <path d="M7 18h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 18Z" />,
  nubeSol: <><path d="M8 4V2.5M3.5 8.5H2M4.8 5.3l-1-1M12.2 5.3l1-1" /><path d="M5.3 11A3.5 3.5 0 0 1 11.6 7" /><path d="M9 20h8.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 9 20Z" /></>,
  lluvia: <><path d="M7 15h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 15Z" /><path d="m8 18-1 3M12 18l-1 3M16 18l-1 3" /></>,
  nieve: <><path d="M7 15h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 15Z" /><path d="M8 19h.01M12 20h.01M16 19h.01M10 22h.01M14 22h.01" /></>,
  tormenta: <><path d="M7 15h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 15Z" /><path d="m13 15-2.5 4h3L11 23" /></>,
  niebla: <><path d="M8 5h9M4 9h14M3 13h18M6 17h12M9 21h7" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  // Pausar y reanudar el avance automático de un carrusel (SC-49, 28-11-2026).
  pausa: <path d="M9 5v14M15 5v14" />,
  reproducir: <path d="M8 5.5v13a.5.5 0 0 0 .76.43l10.4-6.5a.5.5 0 0 0 0-.86L8.76 5.07A.5.5 0 0 0 8 5.5Z" fill="currentColor" />,
  video: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
  globo: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" /></>,
  descargar: <><path d="M12 4v11m-5-5 5 5 5-5" /><path d="M5 20h14" /></>,
  enviar: <><path d="M21 3 10 14" /><path d="m21 3-7 18-4-7-7-4Z" /></>,
  // Instagram (11-11-2026): mismo trazo que el resto de los íconos.
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.8" /><path d="M17.2 6.8h.01" strokeWidth="2.6" /></>,
  // Ficha del gimnasio (SC-50): contacto, redes y precios.
  telefono: <path d="M6.6 3.5h3l1.5 4-2 1.3a11 11 0 0 0 6.1 6.1l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />,
  whatsapp: <><path d="M4.3 19.7 5.5 16A8.5 8.5 0 1 1 8.6 19Z" /><path d="M9.2 8.6c0 3.2 2.9 6.2 6.2 6.2l1-1.6-1.9-.9-.8.8a5 5 0 0 1-2.8-2.8l.8-.8-.9-1.9Z" strokeWidth="1.4" /></>,
  facebook: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><path d="M15.5 8H14a2 2 0 0 0-2 2v10.5M9.5 13h5" /></>,
  tiktok: <path d="M14 3.5v11.2a3.8 3.8 0 1 1-3.8-3.8M14 3.5c.4 2.6 2.3 4.4 5 4.6" />,
  billete: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v.01M18 14.5v.01" strokeWidth="2.4" /></>,
  ducha: <><path d="M4 21V8a4 4 0 0 1 4-4h0a4 4 0 0 1 4 4" /><path d="M8.5 9h7a3.5 3.5 0 0 0-7 0Z" /><path d="M10 13v.01M12 15v.01M14 13v.01M12 18v.01M16 16v.01" strokeWidth="2.2" /></>,
  auto: <><path d="M5 16V11l2-5h10l2 5v5" /><path d="M3.5 16h17v3h-17ZM5 11h14" /><path d="M7.5 13.5h.01M16.5 13.5h.01" strokeWidth="2.4" /></>,
  sillaRuedas: <><circle cx="10" cy="4.5" r="1.6" /><path d="M10 7.5v6h5l2 5h2M10 10.5h5" /><path d="M7.5 11.2a5 5 0 1 0 7.3 6.2" /></>,
  chincheta: <><path d="M9 4h6l-1 6 3 3H7l3-3Z" /><path d="M12 13v8" /></>,
  basura: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  capas: <><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
  robot: <><rect x="5" y="8" width="14" height="11" rx="3" /><path d="M12 8V5" /><circle cx="12" cy="4" r="1" /><path d="M9.5 13h.01M14.5 13h.01M10 16.5h4M3 12v3M21 12v3" /></>,
};

// Versión de la opción seleccionada en toda la app (18-11-2026, pedido del PO): menú lateral, barra inferior, secciones
// del perfil y pestañas. Lo que en el ícono de línea es blanco por dentro se pinta del color del ícono, y las líneas
// interiores quedan blancas (.icono__detalle y .icono__claro en index.css). Los íconos que son solo líneas o en los que
// el relleno no se entiende (buscar, mancuerna, comida, medico, grafico, ajustes, objetivos) conservan su dibujo con un
// trazo más grueso (.icono--activo-linea). En ambos casos van en el azul vivo de .icono--activo.
const ACTIVOS = {
  campana: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z" fill="currentColor" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  // La puerta es un hueco del relleno (no un parche blanco), para que tome el color del fondo también al pasar el mouse.
  casa: <><path d="M5 10 12 4.5l7 5.5v10h-4.1v-5.7a1 1 0 0 0-1-1h-3.8a1 1 0 0 0-1 1V20H5Z" fill="currentColor" /><path d="M3 11 12 4l9 7" /></>,
  profesional: <><circle cx="10" cy="8" r="4" fill="currentColor" /><path d="M3 21c0-4 3.1-7 7-7 1.2 0 2.3.3 3.2.8C12.4 16.6 12.2 19 12.8 21Z" fill="currentColor" />
    <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" /><path d="m19.3 19.3 2.2 2.2" /></>,
  hospital: <><path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3.1v-4.4h-5.8V21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="currentColor" />
    <path className="icono__detalle" d="M12 7.5v6M9 10.5h6" /></>,
  chispa: <><path d="M11 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" fill="currentColor" /><path d="M19 15v5M16.5 17.5h5" /></>,
  usuario: <><circle cx="12" cy="8" r="4" fill="currentColor" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7Z" fill="currentColor" /></>,
  corazon: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="currentColor" />,
  calendario: <><rect x="3" y="5" width="18" height="16" rx="2" fill="currentColor" /><path d="M8 3v4M16 3v4" />
    <path className="icono__detalle" d="M3.9 10h16.2" strokeLinecap="butt" />
    <path className="icono__detalle" d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2.2" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4Z" fill="currentColor" /><path className="icono__detalle" d="M8 9h8M8 12h5" /></>,
  grupo: <><circle cx="9" cy="8" r="3.5" fill="currentColor" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5Z" fill="currentColor" />
    <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2" /></>,
  escudo: <><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6Z" fill="currentColor" /><path className="icono__detalle" d="m9 12 2 2 4-4" /></>,
  capas: <><path d="m12 3 9 5-9 5-9-5Z" fill="currentColor" /><path d="m3 13 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
  // Secciones del perfil, pestañas de la ficha pública y de la agenda.
  balanza: <><rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" /><path className="icono__claro" d="M8 9a4 4 0 0 1 8 0Z" />
    <path d="m12 9 1.2-2" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" fill="currentColor" /><circle className="icono__claro" cx="12" cy="10" r="2.6" /></>,
  birrete: <><path d="m2 9 10-5 10 5-10 5Z" fill="currentColor" /><path d="M6 11v5c3 2 9 2 12 0v-5l-6 3Z" fill="currentColor" />
    <path className="icono__detalle" d="M7.2 11.6 12 14l4.8-2.4" strokeWidth="1.4" /><path d="M22 9v6" /></>,
  info: <><circle cx="12" cy="12" r="9" fill="currentColor" /><path className="icono__detalle" d="M12 11v5M12 8h.01" /></>,
  documento: <><path d="M14 3H5v18h14V8Z" fill="currentColor" /><path className="icono__detalle" d="M14 3v5h5M8 12h8M8 16h6" /></>,
  // Conversación abierta en el asistente (fijada).
  chincheta: <><path d="M9 4h6l-1 6 3 3H7l3-3Z" fill="currentColor" /><path d="M12 13v8" /></>,
};

// "relleno" pinta el interior del ícono (estrella de la calificación, corazón de un favorito guardado).
// "activo" usa la versión de la sección actual (ACTIVOS) o, si el ícono es solo líneas, lo marca para el tono intenso.
export default function Icono({ nombre, tamano = 20, className = '', relleno = false, activo = false }) {
  const version = activo ? ACTIVOS[nombre] : undefined;
  const claseActivo = activo ? ` icono--activo${version ? '' : ' icono--activo-linea'}` : '';
  return (
    <svg className={`icono${relleno ? ' icono--relleno' : ''}${claseActivo} ${className}`} width={tamano} height={tamano} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {version ?? TRAZOS[nombre]}
    </svg>
  );
}

export function LogoGoogle({ tamano = 20 }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
