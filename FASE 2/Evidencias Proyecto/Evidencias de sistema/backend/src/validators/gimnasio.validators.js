// Ficha completa del gimnasio (SC-50, 30-11-2026): validaciones de los datos que carga el administrador en Contenido.
// Todo es opcional: un campo vacío se guarda como NULL (contenido.service). Los límites y las listas vienen de
// shared/reglas.json (contenido.establecimiento), los mismos que usa el formulario.
const { body } = require('express-validator');
const { contenido } = require('../../../shared/reglas.json');

const reglas = contenido.establecimiento;
const DIAS = reglas.dias;
const SERVICIOS = reglas.servicios.map(({ valor }) => valor);
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const opcional = (campo) => body(campo).optional({ values: 'falsy' });
const limpio = (valor) => String(valor).trim().replace(/\s+/g, ' ');

// Teléfono chileno: se guarda como +56 y 9 dígitos. Acepta espacios, guiones, paréntesis y el 56 o +56 al inicio
// («9 1234 5678», «+56 2 2345 6789», «(56) 912345678»).
function normalizarTelefono(valor) {
  const texto = String(valor).trim().replace(/[\s\-().]/g, '');
  const digitos = texto.replace(/^\+/, '');
  if (!/^\d+$/.test(digitos)) return valor;
  const nacional = digitos.length === 11 && digitos.startsWith('56') ? digitos.slice(2) : digitos;
  return /^[2-9]\d{8}$/.test(nacional) ? `+56${nacional}` : valor;
}
const telefono = (campo, nombre) => opcional(campo).isString().withMessage(`Escribe el ${nombre}`).bail()
  .customSanitizer(normalizarTelefono)
  .matches(/^\+56[2-9]\d{8}$/).withMessage(`Escribe un ${nombre} chileno de 9 dígitos, por ejemplo +56 9 1234 5678`);

// Sitio web: «www.migimnasio.cl» se guarda como «https://www.migimnasio.cl». Solo http o https y con dominio.
function normalizarSitio(valor) {
  const texto = String(valor).trim();
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(texto) ? texto : `https://${texto}`;
}
function sitioValido(valor) {
  if (valor.length > reglas.sitioWeb.max || /\s/.test(valor)) return false;
  try {
    const url = new URL(valor);
    return ['http:', 'https:'].includes(url.protocol) && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

// Redes: se acepta «@usuario», «usuario» o el enlace del perfil, y se guarda solo el usuario (como Instagram).
const sinEnlace = (dominio) => (valor) => String(valor).trim()
  .replace(new RegExp(`^(https?:\\/\\/)?((www|m|web)\\.)?${dominio}\\/`, 'i'), '')
  .replace(/^@/, '').replace(/[/?#].*$/, '');

// Horario: los siete días, cada uno cerrado (null), abierto todo el día ({ todoElDia: true }) o con apertura y cierre.
// Si cierra antes de abrir, cierra al día siguiente (06:00 a 01:00). Se vuelve a armar en el orden de la semana.
function validarHorario(horario) {
  if (typeof horario !== 'object' || horario === null || Array.isArray(horario)) throw new Error('El horario no es válido');
  const claves = Object.keys(horario);
  if (claves.length !== DIAS.length || DIAS.some(({ valor }) => !claves.includes(valor))) throw new Error('Indica el horario de los siete días');
  for (const { valor, etiqueta } of DIAS) {
    const dia = horario[valor];
    if (dia === null) continue;
    const campos = dia && typeof dia === 'object' ? Object.keys(dia).sort().join(',') : '';
    if (campos === 'todoElDia' && dia.todoElDia === true) continue;
    if (campos !== 'abre,cierra' || !HORA.test(dia.abre) || !HORA.test(dia.cierra)) throw new Error(`Revisa el horario del ${etiqueta.toLowerCase()}`);
    if (dia.abre === dia.cierra) throw new Error(`El ${etiqueta.toLowerCase()} abre y cierra a la misma hora: si atiende todo el día, márcalo como 24 horas`);
  }
  if (DIAS.every(({ valor }) => horario[valor] === null)) throw new Error('Marca al menos un día abierto, o deja el horario sin informar');
  return true;
}
const ordenarHorario = (horario) => Object.fromEntries(DIAS.map(({ valor }) => {
  const dia = horario[valor];
  if (!dia) return [valor, null];
  return [valor, dia.todoElDia ? { todoElDia: true } : { abre: dia.abre, cierra: dia.cierra }];
}));

// Planes: hasta 6, cada uno con nombre, precio en pesos (entero) y un detalle opcional.
function validarPlanes(planes) {
  if (!Array.isArray(planes)) throw new Error('Los planes no son válidos');
  if (planes.length > reglas.planes.max) throw new Error(`Agrega hasta ${reglas.planes.max} planes`);
  planes.forEach((plan, indice) => {
    const numero = `plan ${indice + 1}`;
    if (!plan || typeof plan !== 'object') throw new Error(`Revisa el ${numero}`);
    const nombre = typeof plan.nombre === 'string' ? limpio(plan.nombre) : '';
    if (!nombre || nombre.length > reglas.planes.nombre.max) throw new Error(`Ponle al ${numero} un nombre de hasta ${reglas.planes.nombre.max} caracteres`);
    if (!Number.isInteger(plan.precio) || plan.precio < 0 || plan.precio > reglas.planes.precioMax) {
      throw new Error(`Escribe el precio del ${numero} en pesos, sin puntos ni decimales (hasta ${reglas.planes.precioMax.toLocaleString('es-CL')})`);
    }
    if (plan.detalle != null && (typeof plan.detalle !== 'string' || limpio(plan.detalle).length > reglas.planes.detalle.max)) {
      throw new Error(`El detalle del ${numero} admite hasta ${reglas.planes.detalle.max} caracteres`);
    }
  });
  return true;
}
const limpiarPlanes = (planes) => planes.map(({ nombre, precio, detalle }) => ({
  nombre: limpio(nombre), precio, detalle: detalle && limpio(detalle) ? limpio(detalle) : null,
}));

const camposGimnasio = [
  opcional('descripcion').isString().withMessage('Escribe la descripción').bail().trim()
    .isLength({ max: reglas.descripcion.max }).withMessage(`La descripción admite hasta ${reglas.descripcion.max} caracteres`),
  telefono('telefono', 'teléfono'),
  telefono('whatsapp', 'número de WhatsApp'),
  opcional('sitioWeb').isString().withMessage('Escribe la dirección web').bail().customSanitizer(normalizarSitio)
    .custom(sitioValido).withMessage('Escribe una dirección web válida, por ejemplo www.migimnasio.cl'),
  opcional('facebook').isString().withMessage('Escribe el usuario de Facebook').bail().customSanitizer(sinEnlace('facebook\\.com'))
    .matches(new RegExp(`^[A-Za-z0-9.]{2,${reglas.facebook.max}}$`))
    .withMessage('Escribe el usuario de la página de Facebook (lo que va después de facebook.com/)'),
  opcional('tiktok').isString().withMessage('Escribe el usuario de TikTok').bail().customSanitizer(sinEnlace('tiktok\\.com'))
    .matches(new RegExp(`^[A-Za-z0-9._]{2,${reglas.tiktok.max}}$`))
    .withMessage(`Escribe un usuario de TikTok válido: letras, números, puntos o guiones bajos (hasta ${reglas.tiktok.max})`),
  body('horario').optional({ values: 'null' }).custom(validarHorario).customSanitizer(ordenarHorario),
  opcional('horarioNota').isString().withMessage('Escribe la nota del horario').bail().trim()
    .isLength({ max: reglas.horarioNota.max }).withMessage(`La nota del horario admite hasta ${reglas.horarioNota.max} caracteres`),
  body('servicios').optional({ values: 'null' }).isArray().withMessage('Elige los servicios de la lista').bail()
    .custom((lista) => lista.every((valor) => SERVICIOS.includes(valor))).withMessage('Elige los servicios de la lista')
    // Sin repetidos y en el orden de la lista, para que la ficha siempre los muestre igual.
    .customSanitizer((lista) => SERVICIOS.filter((valor) => lista.includes(valor))),
  body('planes').optional({ values: 'null' }).custom(validarPlanes).customSanitizer(limpiarPlanes),
];

module.exports = { camposGimnasio, normalizarTelefono, SERVICIOS };
