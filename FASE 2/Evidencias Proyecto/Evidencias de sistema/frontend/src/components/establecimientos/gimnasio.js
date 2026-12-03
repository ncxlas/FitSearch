import reglas from '@shared/reglas.json';
import { SECCIONES } from '../diseno/secciones.js';

// Directorio de gimnasios (FS-HU-25). Desde el 30-11-2026 (SC-50) es solo de gimnasios: los centros de salud salieron de
// FitSearch. Aquí están los textos de la sección, los servicios con su ícono y los enlaces de contacto de la ficha.
const { servicios, dias } = reglas.contenido.establecimiento;

export const GIMNASIO = {
  icono: 'mancuerna', etiqueta: 'Gimnasio', singular: 'gimnasio', plural: 'gimnasios', este: 'este gimnasio',
  titulo: SECCIONES.gimnasios.nombre, ruta: SECCIONES.gimnasios.ruta,
  bajada: 'Descubre gimnasios cerca de ti: su horario, sus servicios, sus planes y cómo contactarlos.',
};

const ICONOS_SERVICIO = {
  musculacion: 'mancuerna', cardio: 'corazon', funcional: 'rayo', clases: 'grupo', spinning: 'actividad', yoga: 'persona',
  combate: 'fuego', piscina: 'gota', entrenador: 'profesional', camarines: 'ducha', estacionamiento: 'auto', accesible: 'sillaRuedas',
};
export const SERVICIOS = servicios.map(({ valor, etiqueta }) => ({ valor, etiqueta, icono: ICONOS_SERVICIO[valor] ?? 'check' }));
const SERVICIO = Object.fromEntries(SERVICIOS.map((servicio) => [servicio.valor, servicio]));
// Los servicios guardados, con su etiqueta e ícono; un valor que ya no existe en la lista se omite.
export const serviciosDe = (valores = []) => valores.map((valor) => SERVICIO[valor]).filter(Boolean);
export const DIAS = dias;

export const direccionCompleta = ({ direccion, comuna }) => (comuna ? `${direccion}, ${comuna}` : direccion);

// Redes: se guarda solo el usuario, sin «@» (Instagram desde el 11-11-2026; Facebook y TikTok, SC-50).
export const enlaceInstagram = (usuario) => `https://www.instagram.com/${usuario}/`;
export const enlaceFacebook = (usuario) => `https://www.facebook.com/${usuario}`;
export const enlaceTiktok = (usuario) => `https://www.tiktok.com/@${usuario}`;

// Teléfonos guardados como +56 y 9 dígitos: se muestran «+56 9 1234 5678» o «+56 2 2345 6789».
export function telefonoLegible(numero) {
  const digitos = String(numero).replace(/\D/g, '').replace(/^56/, '');
  if (digitos.length !== 9) return numero;
  return `+56 ${digitos[0]} ${digitos.slice(1, 5)} ${digitos.slice(5)}`;
}
export const enlaceTelefono = (numero) => `tel:${numero}`;
export const enlaceWhatsapp = (numero) => `https://wa.me/${String(numero).replace(/\D/g, '')}`;
// Sin «https://» ni la barra final, para mostrar el sitio web como texto.
export const sitioLegible = (url) => url.replace(/^https?:\/\//i, '').replace(/\/$/, '');

// Google Maps sin API ni clave: buscar el gimnasio por su nombre y dirección abre su ficha de Google, con sus reseñas y
// fotos. «Cómo llegar» ya no abre Google Maps: la ruta se traza dentro de FitSearch (revisión del PO del 01-12-2026).
export const enlaceGoogleMaps = (gimnasio) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${gimnasio.nombre}, ${direccionCompleta(gimnasio)}`)}`;

const PESOS = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
export const formatearPrecio = (precio) => PESOS.format(precio);
// El plan más barato, para «Desde $X» en la tarjeta. Sin planes, null.
export const precioDesde = (planes = []) => (planes.length ? Math.min(...planes.map(({ precio }) => precio)) : null);
