// Buscador general del Inicio (FS-HU-21, SC-23): convierte lo que la persona escribe en sugerencias para recorrer la
// aplicación.
// SC-49 (feedback de usuaria, 27-11-2026): «se confunde con el asistente; yo buscaría en toda la aplicación». Ahora busca en
// todo FitSearch, en este orden: tus datos (próxima cita, cuánto peso has bajado, calorías y agua de hoy), acciones
// concretas (registrar una comida, tu meta de peso, confirmar o anular una hora, tus documentos…), las secciones, las
// especialidades del directorio y, al final, siempre, buscar el texto en profesionales y preguntarle al asistente IA, que
// queda como una opción aparte y con su nombre.

// Minúsculas y sin tildes: "Clínica" y "clinica" son lo mismo.
export const normalizar = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

// Palabras relacionadas con cada sección del usuario, además de su nombre (components/diseno/secciones.js).
export const PALABRAS_SECCIONES = {
  inicio: ['inicio', 'portada', 'resumen'],
  profesionales: ['profesionales', 'especialistas', 'directorio', 'mapa', 'buscar profesional'],
  gimnasios: ['gimnasio', 'gym', 'entrenar', 'deporte', 'centro deportivo', 'piscina', 'clases', 'horario gimnasio'],
  asistente: ['asistente', 'chat', 'ia', 'inteligencia artificial', 'pregunta', 'consulta', 'recomendacion', 'conversacion'],
  comidas: ['comidas', 'comida', 'dieta', 'calorias', 'alimentacion', 'macros', 'almuerzo', 'desayuno', 'cena'],
  perfil: ['perfil', 'mis datos', 'cuenta', 'peso', 'estatura', 'altura', 'salud', 'objetivo', 'alergias', 'medicamentos', 'edad'],
  favoritos: ['favoritos', 'guardados', 'me gusta', 'corazon'],
  citas: ['citas', 'reservas', 'reserva', 'hora', 'horas', 'agenda', 'cancelar cita'],
};

// SC-49: acciones concretas de la aplicación, con las palabras con que una persona las buscaría.
export const ACCIONES = [
  { id: 'registrar-comida', titulo: 'Registrar lo que comí', detalle: 'Comidas', ruta: '/comidas?seccion=comidas', icono: 'comida',
    palabras: ['registrar comida', 'anotar comida', 'comi', 'gramos', 'gramaje', 'calcular gramos', 'porcion', 'plato', 'taza', 'cucharada', 'calorias de un alimento'] },
  { id: 'meta-peso', titulo: 'Bajar de peso: mi meta de peso', detalle: 'Comidas › Plan', ruta: '/comidas?seccion=plan', icono: 'balanza',
    palabras: ['bajar de peso', 'adelgazar', 'perder peso', 'meta de peso', 'peso objetivo', 'subir de peso', 'ganar masa', 'kilos'] },
  { id: 'anotar-peso', titulo: 'Anotar mi peso de hoy', detalle: 'Comidas › Plan', ruta: '/comidas?seccion=plan', icono: 'balanza',
    palabras: ['anotar peso', 'pesarme', 'mi peso', 'balanza', 'historial de peso'] },
  { id: 'plan-comidas', titulo: 'Armar mi plan de comidas', detalle: 'Comidas', ruta: '/comidas?seccion=planes-comida', icono: 'calendario',
    palabras: ['plan de comidas', 'menu', 'que comer', 'dieta semanal', 'minuta'] },
  { id: 'macros', titulo: 'Mi plan de macronutrientes', detalle: 'Comidas', ruta: '/comidas?seccion=plan', icono: 'grafico',
    palabras: ['macronutrientes', 'macros', 'proteinas', 'carbohidratos', 'grasas', 'calorias diarias'] },
  { id: 'estadisticas', titulo: 'Ver mis estadísticas de comidas', detalle: 'Comidas', ruta: '/comidas?seccion=estadisticas', icono: 'grafico',
    palabras: ['estadisticas', 'progreso', 'promedio', 'semana', 'mes'] },
  { id: 'agua', titulo: 'Registrar agua', detalle: 'Comidas', ruta: '/comidas', icono: 'gota', palabras: ['agua', 'hidratacion', 'vaso de agua', 'tomar agua'] },
  { id: 'reservar', titulo: 'Reservar una hora con un profesional', detalle: 'Profesionales', ruta: '/profesionales', icono: 'calendario',
    palabras: ['reservar', 'agendar', 'pedir hora', 'sacar hora', 'tomar hora', 'cita nueva'] },
  { id: 'consultar-hora', titulo: 'Consultar mis horas', detalle: 'Mis citas', ruta: '/citas', icono: 'calendarioBuscar',
    palabras: ['consultar hora', 'mis horas', 'mis citas', 'proxima cita', 'cuando es mi cita'] },
  { id: 'confirmar-hora', titulo: 'Confirmar mi asistencia a una cita', detalle: 'Mis citas', ruta: '/citas?grupo=confirmar', icono: 'calendarioCheck',
    palabras: ['confirmar hora', 'confirmar cita', 'confirmar asistencia', 'voy a ir'] },
  { id: 'anular-hora', titulo: 'Anular una hora', detalle: 'Mis citas', ruta: '/citas?grupo=proximas&accion=anular', icono: 'calendarioX',
    palabras: ['anular', 'cancelar hora', 'cancelar cita', 'no puedo ir'] },
  { id: 'mensajes', titulo: 'Escribirle a mi profesional', detalle: 'Mensajes', ruta: '/mensajes', icono: 'chat',
    palabras: ['mensajes', 'escribir', 'hablar con mi profesional', 'chat con profesional'] },
  { id: 'documentos', titulo: 'Mis documentos médicos', detalle: 'Mis citas › Historial', ruta: '/citas?grupo=historial', icono: 'documento',
    palabras: ['documentos', 'receta', 'licencia', 'licencia medica', 'examen', 'examenes', 'certificado', 'orden medica', 'informe'] },
  { id: 'salud', titulo: 'Mi información de salud', detalle: 'Mi perfil', ruta: '/perfil', icono: 'corazon',
    palabras: ['informacion de salud', 'alergias', 'medicamentos', 'enfermedad', 'condicion medica'] },
  { id: 'rut', titulo: 'Mis datos personales y RUT', detalle: 'Mi perfil', ruta: '/perfil', icono: 'usuario', palabras: ['rut', 'telefono', 'datos personales', 'nombre'] },
  { id: 'configuracion', titulo: 'Configuración de mi cuenta', detalle: 'Configuración', ruta: '/configuracion', icono: 'ajustes',
    palabras: ['configuracion', 'contrasena', 'clave', 'correo', 'avisos', 'notificaciones', 'recordatorios', 'privacidad', 'eliminar cuenta', 'descargar mis datos', 'modo oscuro', 'aspecto', 'tema'] },
  { id: 'cambiar-cuenta', titulo: 'Cambiar de cuenta', detalle: 'Menú «Más»', ruta: '#cambiar-cuenta', icono: 'grupo',
    palabras: ['cambiar de cuenta', 'otra cuenta', 'cambiar usuario', 'cuenta de mi mama', 'cuenta profesional'] },
];

// Ideas que se ofrecen con el campo vacío, para mostrar que se puede buscar de todo.
export const IDEAS = ['mi próxima cita', 'cuánto peso he bajado', 'calcular gramos', 'receta', 'anular hora'];

// Palabras de relleno que no cuentan al comparar ("dolor de rodilla" no debe llevar a "gimnasios" por el «de»).
const RELLENO = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'a', 'al', 'mi', 'mis', 'con', 'para', 'por', 'un', 'una', 'que', 'como', 'cuanto', 'cuando', 'he', 'me', 'quiero', 'ver']);
const palabras = (texto) => texto.split(/\s+/).filter((p) => p && !RELLENO.has(p));

// Qué tan bien calza la búsqueda con una palabra clave: 4 igual, 3 la palabra clave empieza con la búsqueda, 2,5 todas las
// palabras buscadas (si son varias) están en la clave (SC-49: «anular hora» → «Anular una hora»), 2 alguna palabra de la
// clave empieza con la búsqueda, 1 alguna palabra buscada (2 letras o más) está en la clave.
function puntaje(busqueda, clave) {
  if (clave === busqueda) return 4;
  if (clave.startsWith(busqueda)) return 3;
  const delaClave = palabras(clave);
  const buscadas = palabras(busqueda).filter((p) => p.length >= 2);
  const calza = (b) => delaClave.some((p) => p === b || (b.length >= 3 && p.startsWith(b)));
  if (buscadas.length > 1 && buscadas.every(calza)) return 2.5;
  if (busqueda.length >= 3 && delaClave.some((p) => p.startsWith(busqueda))) return 2;
  return buscadas.some(calza) ? 1 : 0;
}

// ---------- Tus datos (SC-49) ----------
const TEMAS_DATOS = {
  cita: ['cita', 'citas', 'hora', 'horas', 'reserva', 'turno', 'proxima', 'agenda'],
  peso: ['peso', 'baje', 'bajado', 'bajar', 'kilos', 'kg', 'subi', 'subido', 'adelgace', 'pesaba'],
  calorias: ['calorias', 'caloria', 'kcal', 'comido', 'comi', 'macros'],
  agua: ['agua', 'hidratacion', 'tomado'],
};
const coincideTema = (busqueda, tema) => palabras(busqueda).some((b) => b.length >= 3 && TEMAS_DATOS[tema].some((p) => p.startsWith(b) || b.startsWith(p)));
const numero = (valor, decimales = 1) => Number(valor).toLocaleString('es-CL', { maximumFractionDigits: decimales });
const FORMATO_DIA = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const diaLargo = (fecha) => FORMATO_DIA.format(new Date(`${fecha}T00:00:00Z`)).replace(',', '');

// Respuestas con los datos de la persona. «datos» llega desde la API: { citas, plan, dia, agua } (cada uno puede faltar).
export function sugerenciasDeDatos(busqueda, datos = {}) {
  const resultado = [];
  if (coincideTema(busqueda, 'cita') && datos.citas) {
    const proxima = datos.citas[0];
    resultado.push(proxima
      ? { id: 'dato-cita', tipo: 'dato', titulo: `Tu próxima cita: ${proxima.profesional} · ${diaLargo(proxima.fecha)}, ${proxima.hora}`, detalle: 'Tus datos', ruta: '/citas', icono: 'calendario' }
      : { id: 'dato-cita', tipo: 'dato', titulo: 'No tienes citas próximas', detalle: 'Tus datos', ruta: '/profesionales', icono: 'calendario' });
  }
  if (coincideTema(busqueda, 'peso') && datos.plan) {
    const pesos = datos.plan.historialPeso?.pesos ?? [];
    const primero = pesos[0];
    const ultimo = pesos.at(-1);
    if (primero && ultimo && primero !== ultimo) {
      const cambio = Math.round((ultimo.pesoKg - primero.pesoKg) * 10) / 10;
      const texto = cambio < 0 ? `has bajado ${numero(-cambio)} kg` : cambio > 0 ? `has subido ${numero(cambio)} kg` : 'mantienes tu peso';
      resultado.push({ id: 'dato-peso', tipo: 'dato', titulo: `Desde el ${diaLargo(primero.fecha)} ${texto} (hoy ${numero(ultimo.pesoKg)} kg)`, detalle: 'Tus datos', ruta: '/comidas?seccion=plan', icono: 'balanza' });
    } else if (ultimo) {
      resultado.push({ id: 'dato-peso', tipo: 'dato', titulo: `Tu último peso: ${numero(ultimo.pesoKg)} kg. Anota otro para ver tu avance`, detalle: 'Tus datos', ruta: '/comidas?seccion=plan', icono: 'balanza' });
    } else {
      resultado.push({ id: 'dato-peso', tipo: 'dato', titulo: 'Aún no anotas tu peso: anótalo para ver cuánto has bajado', detalle: 'Tus datos', ruta: '/comidas?seccion=plan', icono: 'balanza' });
    }
  }
  if (coincideTema(busqueda, 'calorias') && datos.dia) {
    const { consumo, objetivo } = datos.dia;
    resultado.push({ id: 'dato-calorias', tipo: 'dato', titulo: `Hoy llevas ${numero(consumo?.calorias ?? 0, 0)}${objetivo?.calorias ? ` de ${numero(objetivo.calorias, 0)}` : ''} kcal`, detalle: 'Tus datos', ruta: '/comidas', icono: 'fuego' });
  }
  if (coincideTema(busqueda, 'agua') && datos.agua) {
    resultado.push({ id: 'dato-agua', tipo: 'dato', titulo: `Hoy llevas ${numero(datos.agua.totalMl ?? 0, 0)} ml de agua${datos.agua.metaMl ? ` de ${numero(datos.agua.metaMl, 0)} ml` : ''}`, detalle: 'Tus datos', ruta: '/comidas', icono: 'gota' });
  }
  return resultado;
}

const MAX_ACCIONES = 4;
const MAX_SECCIONES = 3;
const MAX_ESPECIALIDADES = 3;

export function sugerencias(texto, { secciones, especialidades = [], datos = {} }) {
  const original = texto.trim();
  const busqueda = normalizar(original);
  if (!busqueda) return [];
  const resultado = [];
  // Con una sola letra calzan casi todas las opciones: solo se ofrece buscar en profesionales y preguntar al asistente.
  if (busqueda.length >= 2) {
    resultado.push(...sugerenciasDeDatos(busqueda, datos));
    // Acciones y secciones compiten por qué tan bien calzan; a igual puntaje va primero la sección.
    const orden = Object.keys(secciones);
    const delasSecciones = orden
      .map((clave, indice) => {
        const claves = [normalizar(secciones[clave].nombre), ...(PALABRAS_SECCIONES[clave] || [])];
        const { nombre, ruta, icono, proximamente } = secciones[clave];
        return { indice, prioridad: 0, valor: Math.max(...claves.map((c) => puntaje(busqueda, c))),
          sugerencia: { id: `seccion-${clave}`, tipo: 'seccion', titulo: nombre, ruta, icono, proximamente: Boolean(proximamente) } };
      })
      .filter(({ valor }) => valor > 0)
      .sort((a, b) => b.valor - a.valor || a.indice - b.indice)
      .slice(0, MAX_SECCIONES);
    const delasAcciones = ACCIONES
      .map((accion, indice) => ({ indice, prioridad: 1, valor: Math.max(puntaje(busqueda, normalizar(accion.titulo)), ...accion.palabras.map((p) => puntaje(busqueda, p))),
        sugerencia: { id: `accion-${accion.id}`, tipo: 'accion', titulo: accion.titulo, detalle: accion.detalle, ruta: accion.ruta, icono: accion.icono } }))
      .filter(({ valor }) => valor > 0)
      .sort((a, b) => b.valor - a.valor || a.indice - b.indice)
      .slice(0, MAX_ACCIONES);
    resultado.push(...[...delasSecciones, ...delasAcciones]
      .sort((a, b) => b.valor - a.valor || a.prioridad - b.prioridad || a.indice - b.indice)
      .map(({ sugerencia }) => sugerencia));
    resultado.push(...especialidades
      .filter((especialidad) => puntaje(busqueda, normalizar(especialidad)) > 0)
      .slice(0, MAX_ESPECIALIDADES)
      .map((especialidad) => ({
        id: `especialidad-${normalizar(especialidad).replace(/\s+/g, '-')}`, tipo: 'especialidad',
        titulo: `Ver profesionales de ${especialidad}`, ruta: `/profesionales?especialidad=${encodeURIComponent(especialidad)}`, icono: 'profesional',
      })));
  }
  resultado.push({
    id: 'buscar-profesionales', tipo: 'busqueda', titulo: `Buscar «${original}» en profesionales`,
    ruta: `/profesionales?q=${encodeURIComponent(original)}`, icono: 'buscar',
  });
  // El asistente queda al final, separado y con su nombre: no es lo mismo que buscar.
  resultado.push({
    id: 'preguntar-asistente', tipo: 'asistente', titulo: `Preguntarle al asistente IA: «${original}»`,
    ruta: `/asistente/nuevo?pregunta=${encodeURIComponent(original)}`, icono: 'chispa',
  });
  return resultado;
}
