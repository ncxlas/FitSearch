import reglas from '@shared/reglas.json';

// Contenido y formatos de la pantalla del asistente IA (FS-HU-07), según el mockup del PO del 21-10-2026.

// Tarjetas de acción y categorías: completan el campo con el comienzo de una pregunta, que la persona termina.
export const ACCIONES = [
  { icono: 'profesional', titulo: 'Buscar profesionales adecuados', inicio: '¿Qué tipo de profesional me conviene consultar para ' },
  { icono: 'chat', titulo: 'Resolver dudas de salud y deporte', inicio: 'Tengo una duda sobre ' },
  { icono: 'comida', titulo: 'Planificar tu alimentación y entrenamiento', inicio: 'Ayúdame a organizar mi alimentación y entrenamiento para ' },
  { icono: 'info', titulo: 'Aprender a usar FitSearch', inicio: '¿Cómo puedo ' },
];

export const CATEGORIAS = [
  { icono: 'comida', nombre: 'Nutrición', inicio: 'Tengo una duda de nutrición: ' },
  { icono: 'mancuerna', nombre: 'Entrenamiento', inicio: 'Tengo una duda de entrenamiento: ' },
  { icono: 'corazon', nombre: 'Salud general', inicio: 'Tengo una duda de salud: ' },
  { icono: 'chispa', nombre: 'Bienestar mental', inicio: 'Quiero mejorar mi bienestar: ' },
  { icono: 'actividad', nombre: 'Lesiones y recuperación', inicio: 'Sobre una lesión o mi recuperación: ' },
  { icono: 'pastilla', nombre: 'Suplementos', inicio: 'Tengo una duda sobre suplementos: ' },
];

// FS-HU-08: cómo nombrar en el botón de la recomendación a los profesionales de cada especialidad del catálogo.
const PROFESIONALES_DE = {
  'Entrenamiento personal': 'entrenadores personales',
  Kinesiología: 'kinesiólogos',
  'Medicina deportiva': 'médicos deportivos',
  Nutrición: 'nutricionistas',
  'Psicología deportiva': 'psicólogos deportivos',
};
export const nombreProfesionales = (especialidad) => PROFESIONALES_DE[especialidad] ?? `profesionales de ${especialidad}`;
// El buscador de profesionales (FS-HU-22) con el filtro de la especialidad ya aplicado.
export const enlaceProfesionales = (especialidad) => `/profesionales?${new URLSearchParams({ especialidad })}`;

// Sugerencias rápidas: preguntas completas que se envían al tocarlas.
export const SUGERENCIAS = [
  // SC-47: el resumen del día con los datos de Comidas y Agua.
  '¿Cómo voy hoy?',
  // Pedido del 03-12-2026: el asistente arma planes que se guardan en Comidas con un botón.
  'Arma un plan de comidas para un día',
  'Créame un plan de macros para bajar de peso',
  '¿Cuántas calorías necesito al día?',
  '¿Cómo calculo mi IMC?',
  '¿Qué profesional me ayuda a bajar de peso?',
  '¿Qué comer después de entrenar?',
  'Recomiéndame una rutina para empezar a entrenar',
];

export const CONSEJOS = [
  'Puedes guardar a tus profesionales favoritos con el corazón de su ficha y volver a encontrarlos en Favoritos.',
  'Fija las conversaciones que más usas: quedan arriba en tu historial del asistente.',
  'En Profesionales puedes filtrar por modalidad para encontrar quién atiende online.',
  'La OMS recomienda que las personas adultas hagan al menos 150 minutos de actividad física moderada a la semana.',
];

// Hora del mensaje y fecha del historial, como en el mockup: «10:24», «Ayer», «Lun» o «12-08».
const HORA = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Santiago' });
const DIA = new Intl.DateTimeFormat('es-CL', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Santiago' });
const SEMANA = new Intl.DateTimeFormat('es-CL', { weekday: 'short', timeZone: 'America/Santiago' });
// Año, mes y día en Chile, armados por partes (el separador de Intl cambia entre navegadores).
const partesDia = (fecha) => Object.fromEntries(DIA.formatToParts(fecha).map(({ type, value }) => [type, value]));
const claveDia = (fecha) => { const p = partesDia(fecha); return `${p.year}-${p.month}-${p.day}`; };

export const horaDe = (iso) => HORA.format(new Date(iso));

export function fechaCorta(iso, ahora = new Date()) {
  const fecha = new Date(iso);
  const dias = Math.round((Date.parse(claveDia(ahora)) - Date.parse(claveDia(fecha))) / 86400000);
  if (dias <= 0) return HORA.format(fecha);
  if (dias === 1) return 'Ayer';
  if (dias < 7) {
    const dia = SEMANA.format(fecha).replace('.', '');
    return dia.charAt(0).toUpperCase() + dia.slice(1);
  }
  const p = partesDia(fecha);
  return `${p.day}-${p.month}`;
}

// El asistente responde en texto simple: párrafos separados por una línea en blanco y listas con «- ».
// Se convierte en bloques para dibujarlos sin insertar HTML (el texto nunca se interpreta como código).
export function bloquesDe(texto) {
  return texto.split(/\n{2,}/).map((parrafo) => parrafo.split('\n').filter((linea) => linea.trim()))
    .filter((lineas) => lineas.length)
    .flatMap((lineas) => {
      const bloques = [];
      for (const linea of lineas) {
        const item = linea.match(/^\s*-\s+(.*)$/);
        const ultimo = bloques.at(-1);
        if (item) {
          if (ultimo?.tipo === 'lista') ultimo.items.push(item[1]);
          else bloques.push({ tipo: 'lista', items: [item[1]] });
        } else if (ultimo?.tipo === 'parrafo') ultimo.lineas.push(linea);
        else bloques.push({ tipo: 'parrafo', lineas: [linea] });
      }
      return bloques;
    });
}

// SC-47: estado del permiso para usar el perfil, en una línea bajo el campo del mensaje.
export const textoPermiso = (valor) => ({
  perfil: 'Personalizo mis respuestas con tu perfil.',
  perfil_salud: 'Personalizo mis respuestas con tu perfil y tu salud.',
  no: 'No uso los datos de tu perfil.',
}[valor] ?? 'Aún no decides si uso los datos de tu perfil.');

// SC-47: sugerencias de seguimiento bajo la última respuesta, según lo que respondió el asistente. Con una
// recomendación no hacen falta: la tarjeta ya permite cambiar el orden, la modalidad y ver los que tienen hora hoy.
export function seguimientoDe(mensaje) {
  if (!mensaje || mensaje.remitente !== 'asistente' || mensaje.especialidad) return [];
  if (mensaje.resumenDia) return ['¿Qué puedo comer para completar el día?'];
  if (mensaje.planPropuesto?.tipo === 'plan_comidas') return ['Arma también un plan de macros para este objetivo'];
  if (mensaje.planPropuesto?.tipo === 'plan_macros') return ['Arma un plan de comidas para un día con este reparto'];
  if (mensaje.comidasAgregadas?.length) return ['¿Cómo voy hoy?'];
  return ['¿Cómo voy hoy?', '¿Qué profesional me puede ayudar con esto?'];
}

// Asistente del profesional (revisión del PO del 01-12-2026): la misma pantalla en su espacio, con sus propias tarjetas,
// sugerencias y consejos. «¿Qué tengo hoy?» responde con su agenda real.
export const ACCIONES_PROFESIONAL = [
  { icono: 'calendario', titulo: 'Revisar mi agenda', inicio: '¿Qué tengo ' },
  { icono: 'ajustes', titulo: 'Aprender a usar mi espacio', inicio: '¿Cómo puedo ' },
  { icono: 'grafico', titulo: 'Ver cómo voy', inicio: 'Muéstrame cómo van mis ' },
  { icono: 'medico', titulo: 'Mejorar mi perfil profesional', inicio: 'Ayúdame a mejorar mi presentación: ' },
];
export const SUGERENCIAS_PROFESIONAL = [
  '¿Qué tengo hoy?',
  '¿Cuál es mi próxima cita?',
  'Muéstrame cómo voy este mes',
  '¿Tengo reservas por confirmar?',
  '¿Cómo publico mis horarios?',
  '¿Cómo le envío un plan de comidas a un cliente?',
  'Dame ideas para conseguir más reservas',
];
export const CONSEJOS_PROFESIONAL = [
  'Confirma pronto las reservas pendientes: así la persona sabe que su hora está asegurada.',
  'Si atiendes en varios lugares, cada uno tiene su color en el calendario y en tus reservas.',
  'Un perfil verificado y con una presentación completa da más confianza a quien te busca.',
  'Con el permiso de tu cliente, puedes ver su progreso en Clientes › Ver historial.',
];
// Revisión del PO del 02-12-2026: bajo cada respuesta, las preguntas que el asistente propuso para seguir (según lo que
// respondió); si no propuso ninguna, dos por defecto.
export function seguimientoProfesionalDe(mensaje) {
  if (!mensaje || mensaje.remitente !== 'asistente') return [];
  if (mensaje.sugerencias?.length) return mensaje.sugerencias.slice(0, 3);
  return ['¿Cuál es mi próxima cita?', 'Muéstrame cómo voy este mes'];
}

// Asistente del administrador (revisión del PO del 02-12-2026).
export const ACCIONES_ADMINISTRADOR = [
  { icono: 'grafico', titulo: 'Cómo va la plataforma', inicio: '¿Cómo va ' },
  { icono: 'escudo', titulo: 'Verificaciones pendientes', inicio: '¿Cuántas verificaciones ' },
  { icono: 'chispa', titulo: 'Opiniones del asistente', inicio: '¿Qué dicen las opiniones del asistente sobre ' },
  { icono: 'capas', titulo: 'Ir a una sección del panel', inicio: 'Llévame a ' },
];
export const SUGERENCIAS_ADMINISTRADOR = [
  '¿Cómo va la plataforma esta semana?',
  '¿Cuántas verificaciones hay pendientes?',
  '¿Qué especialidades se piden más?',
  '¿Está mejorando el asistente?',
  'Llévame a las opiniones del asistente',
  '¿Qué debería revisar primero hoy?',
];
export const CONSEJOS_ADMINISTRADOR = [
  'En Reportes › Opiniones del asistente ves qué respuestas no sirvieron y por qué.',
  'Las verificaciones que más esperan aparecen primero en tu Inicio.',
  'En Contenido puedes desactivar un gimnasio o una especialidad sin borrarlos.',
  'Pídele al asistente que te lleve a cualquier sección: «llévame a usuarios».',
];
export function seguimientoAdministradorDe(mensaje) {
  if (!mensaje || mensaje.remitente !== 'asistente') return [];
  return ['¿Qué debería revisar primero hoy?', '¿Está mejorando el asistente?'];
}

// Textos y contenido de cada espacio: el usuario (FS-HU-07), el profesional y el administrador.
export const ESPACIOS_ASISTENTE = {
  usuario: {
    ruta: '/asistente', acciones: ACCIONES, sugerencias: SUGERENCIAS, consejos: CONSEJOS, seguimiento: seguimientoDe,
    presentacion: 'Soy tu asistente de FitSearch y estoy aquí para ayudarte con tu salud, el deporte y tu bienestar.',
    lema: 'Tu bienestar, nuestra prioridad.',
  },
  profesional: {
    ruta: '/profesional/asistente', acciones: ACCIONES_PROFESIONAL, sugerencias: SUGERENCIAS_PROFESIONAL, consejos: CONSEJOS_PROFESIONAL,
    seguimiento: seguimientoProfesionalDe,
    presentacion: 'Soy tu asistente de FitSearch: te ayudo con tu agenda, tus reservas, tus clientes y tu perfil profesional.',
    lema: 'Tu consulta, más simple.',
  },
  // Revisión del PO del 02-12-2026: asistente del administrador, con las cifras de la plataforma y su panel.
  administrador: {
    ruta: '/admin/asistente', acciones: ACCIONES_ADMINISTRADOR, sugerencias: SUGERENCIAS_ADMINISTRADOR, consejos: CONSEJOS_ADMINISTRADOR,
    seguimiento: seguimientoAdministradorDe,
    presentacion: 'Soy tu asistente de FitSearch: te cuento cómo va la plataforma con sus cifras de hoy y te llevo a cualquier sección del panel.',
    lema: 'La plataforma, de un vistazo.',
  },
};

// Revisión del PO del 02-12-2026: a qué sección de la app llevó una respuesta (clave de reglas.asistente.destinos).
export const destinoDe = (espacio, clave) => (clave ? (reglas.asistente.destinos[espacio] ?? []).find((destino) => destino.clave === clave) ?? null : null);
