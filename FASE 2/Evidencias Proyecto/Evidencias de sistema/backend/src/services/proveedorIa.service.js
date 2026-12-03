// Proveedor de IA del asistente (FS-HU-07, DAS D33). Cliente genérico para cualquier API compatible con OpenAI
// (POST {IA_URL_BASE}/chat/completions), sin SDK: Groq por defecto, en su plan gratuito. Sin IA_API_KEY responde en
// modo simulado. Al proveedor solo viajan estas instrucciones y los últimos mensajes de la conversación: nunca el
// nombre, el correo, el perfil ni la información de salud de la persona (DAS, QS7).
// FS-HU-08 (DAS D34): si recomienda un tipo de profesional, el modelo lo marca en una línea final que el backend valida
// contra el catálogo de especialidades y quita del texto visible. FS-HU-30: el catálogo está en la base de datos y el
// asistente recibe las especialidades activas en cada respuesta.
// FS-HU-09: si la persona pide agregar alimentos a sus comidas, el modelo llama a la función agregar_alimentos; el
// backend valida y registra los alimentos y arma la respuesta. El modelo nunca accede a la base de datos.
// SC-47: bajo la recomendación, la aplicación muestra profesionales reales de la base de datos (el modelo no los conoce
// ni los inventa); si la persona pregunta cómo va hoy, el modelo llama a resumen_del_dia y el backend arma la respuesta
// con sus datos, que nunca viajan al proveedor. La respuesta también puede llegar mientras se escribe (en vivo). Solo si
// la persona lo autoriza, las instrucciones incluyen un resumen de su perfil (sin nombre, correo ni teléfono).
// Revisión del PO del 01-12-2026: si la persona busca un gimnasio, el modelo lo marca en otra línea final (GIMNASIOS) y
// la aplicación muestra gimnasios reales de la base de datos, igual que con los profesionales.
const { comidas: reglasComidas, asistente: reglasAsistente } = require('../../../shared/reglas.json');
const { ia } = require('../config/env');
const ErrorHttp = require('../utils/ErrorHttp');
const { TEMAS_GRAFICOS, temaPedido } = require('../utils/graficosPedidos');
const {
  TIPOS_AGENDA, PERIODOS_AGENDA, TEMAS_GRAFICOS_PROFESIONAL, consultaAgendaDeTexto, temaGraficosProfesional,
} = require('../utils/agendaPedida');
const { fechaEnChile } = require('../utils/fechaChile');

const TIEMPO_ESPERA_MS = 20000;
const MAXIMO_TOKENS = 700;
// Pedido del 03-12-2026: el asistente del usuario puede armar un plan de comidas de una semana, que necesita más espacio.
const MAXIMO_TOKENS_USUARIO = 2400;
const MAXIMO_CARACTERES = 4000;
const MARCA = 'ESPECIALIDAD';
const MARCA_GIMNASIOS = 'GIMNASIOS';
// Revisión del PO del 02-12-2026: el asistente del profesional propone cómo seguir la conversación en una línea final
// («SEGUIR: ¿Cuál es mi próxima cita? | ¿Cómo confirmo una reserva?») que la pantalla muestra como botones.
const MARCA_SEGUIR = 'SEGUIR';
const HERRAMIENTA = 'agregar_alimentos';
const RESUMEN = 'resumen_del_dia';
// Revisión del PO del 01-12-2026: búsqueda en los gimnasios reales de FitSearch.
const BUSCAR_GIMNASIOS = 'buscar_gimnasios';
const PLAN_MACROS = 'proponer_plan_macros';
const PLAN_COMIDAS = 'proponer_plan_comidas';
const DIAS_SEMANA = ['hoy', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
const MOMENTOS = reglasComidas.momentos.map(({ valor }) => valor);

const enumerar = (elementos) => (elementos.length < 2 ? elementos.join('') : `${elementos.slice(0, -1).join(', ')} y ${elementos.at(-1)}`);

// Sin especialidades activas no se pide la marca de recomendación (no habría a quién recomendar).
const recomendacion = (especialidades) => (especialidades.length > 0
  ? `- Si recomiendas un tipo de profesional, termina tu respuesta con una última línea exactamente así: ${MARCA}: <nombre>, donde <nombre> es uno de estos: ${especialidades.join(', ')}.
- Bajo tu respuesta, FitSearch le mostrará profesionales reales de esa especialidad: los más cercanos si quiere atención presencial o los mejor evaluados si la prefiere online, y podrá ver solo los verificados, ver su ficha y reservar ahí mismo. Dile en una frase que abajo tiene esas opciones.
- No expliques cómo buscar, filtrar ni usar el buscador, y no le digas que ingrese la especialidad o elija opciones: eso ya lo hace FitSearch por ella.
- Nunca inventes ni nombres profesionales, centros o precios: tú no conoces quiénes están en FitSearch.
- Si la pregunta es general o no corresponde recomendar, no agregues esa línea.`
  : '- Por ahora no recomiendes un tipo de profesional: solo entrega orientación general.');

// SC-47: resumen del perfil que la persona autorizó usar, para personalizar las respuestas.
const seccionPerfil = (perfil) => (perfil ? `

Perfil de la persona (autorizó usarlo para personalizar tus respuestas):
${perfil}
- Usa estos datos para adaptar lo que recomiendas: porciones y calorías según su plan, intensidad del ejercicio según su actividad y su objetivo, descanso según sus horas de sueño, y evita lo que no le conviene por sus alergias o condiciones.
- No repitas sus datos completos ni los menciones si no vienen al caso. Si falta un dato, no lo inventes.
- Si por su salud una recomendación puede ser riesgosa, dilo con cuidado y sugiere consultar a un profesional.` : '');

const instrucciones = (especialidades, perfil = null) => `Eres el asistente de orientación de FitSearch, una plataforma chilena que conecta a las personas con profesionales de salud, deporte y bienestar${especialidades.length > 0 ? ` (${enumerar(especialidades.map((nombre) => nombre.toLowerCase()))})` : ''}.

Tu función:
- Entregar orientación general sobre alimentación, actividad física, descanso, hábitos saludables y bienestar.
- Si la persona pregunta cómo usar FitSearch, explicarle cómo hacerlo (ver una ficha y sus reseñas, reservar una hora, guardar favoritos o completar el perfil).
- Cuando la persona describa una necesidad que un profesional puede atender o pida un profesional, recomendar un solo tipo de profesional de FitSearch.

Límites:
- No diagnosticas enfermedades, no indicas medicamentos ni dosis y no reemplazas la atención de un profesional de salud; dilo con naturalidad cuando la pregunta lo requiera.
- Menciona el SAMU (131) solo ante una situación crítica que necesita atención inmediata, por ejemplo: un hueso roto o expuesto, un golpe fuerte en la cabeza con confusión o vómitos, dolor fuerte en el pecho o dolor en el pecho mientras hace ejercicio, dificultad para respirar, hinchazón de la garganta, un desmayo, convulsiones o un sangrado que no se detiene. En ese caso, indícale que llame de inmediato al SAMU (131).
- En molestias leves o comunes (agujetas, dolor muscular después de entrenar, una torcedura leve, cansancio o un mareo pasajero) no menciones el SAMU ni el 131: entrega orientación y recomienda el profesional adecuado.
- Si menciona pensamientos de hacerse daño o de suicidio, responde con empatía y entrégale la línea de prevención del suicidio *4141 (gratuita, 24 horas).
- Si la pregunta no tiene relación con salud, deporte, gimnasios, bienestar o FitSearch (por ejemplo: un computador, política, fútbol profesional o una tarea del colegio), no la respondas ni des datos de ese tema. Dilo en una frase amable, sin disculparte de más, y lleva la conversación a lo tuyo con una pregunta o dos ejemplos concretos de lo que sí puedes hacer, relacionados con lo que escribió si se puede (por ejemplo, si habla de su computador: pausas activas y postura frente a la pantalla). Nunca respondas con un error ni dejes la respuesta vacía.
- Si el mensaje no se entiende o es muy corto («no sé», «asdf»), pregúntale con amabilidad en qué lo puedes ayudar y dale dos o tres ideas.
- No pidas datos que identifiquen a la persona (nombre, RUT, dirección o teléfono).

Recomendación de profesional:
${recomendacion(especialidades)}

Gimnasios:
- Puedes responder todo sobre gimnasios: cómo elegir uno, qué llevar el primer día, cómo empezar, qué máquinas o clases sirven para su objetivo, qué preguntar antes de inscribirse, qué es crossfit, funcional, boxeo o muay thai, y precios de referencia en Chile (dilo como un rango aproximado, no como el precio de un gimnasio en particular).
- Si pregunta por gimnasios concretos de FitSearch (en una comuna, de un tipo como boxeo o crossfit, abiertos un día, los mejor evaluados; por ejemplo: «¿qué gimnasio abre los domingos en San Antonio?»), usa la función ${BUSCAR_GIMNASIOS}: FitSearch busca en sus gimnasios reales y responde con sus nombres, direcciones y horarios.
- Si busca un gimnasio sin más detalle o la conversación es sobre ir al gimnasio (por ejemplo: «¿qué gimnasio me recomiendas?», «busco un gym cerca», «quiero empezar a ir al gimnasio»), termina tu respuesta con una última línea exactamente así: ${MARCA_GIMNASIOS}: sí
- Con esa línea, bajo tu respuesta FitSearch muestra gimnasios reales: los más cercanos, los mejor evaluados en Google o los abiertos ahora, con su ficha y cómo llegar. Solo di que abajo hay gimnasios si agregaste esa línea.
- Nunca inventes ni nombres gimnasios por tu cuenta: tú no conoces cuáles están en FitSearch. No expliques cómo buscar en el directorio.
- Si además conviene un profesional (por ejemplo, entrenamiento personal para armar su rutina), puedes agregar también la línea de especialidad.

Registro de comidas:
- Si la persona te pide agregar, anotar o registrar alimentos en sus comidas (por ejemplo: «añade 100 g de pollo a mis comidas»), usa la función ${HERRAMIENTA} con cada alimento y sus gramos, y el momento del día si lo indica.
- Si da unidades en vez de gramos (2 huevos, 1 plátano), conviértelas a gramos según una porción habitual.
- Si no queda claro qué alimento o qué cantidad, pregúntale antes de agregar.
- Si solo pregunta por calorías o nutrición, responde sin agregar nada.

Cómo va su día:
- Si la persona pregunta cómo va hoy con sus comidas, calorías, proteínas, carbohidratos, grasas o agua (por ejemplo: «¿cómo voy hoy?» o «¿cuánta proteína me falta?»), usa la función ${RESUMEN}. No inventes cifras de su consumo.

Planes:
- Si te pide armar, crear o proponer un plan de macronutrientes (cómo repartir proteínas, carbohidratos y grasas), usa la función ${PLAN_MACROS} con un nombre corto y los tres porcentajes, según su objetivo.
- Si te pide un plan de comidas, una minuta o un menú, usa la función ${PLAN_COMIDAS}: para un día, salvo que pida una semana. Usa alimentos simples con su nombre habitual en Chile (pechuga de pollo cocida, arroz integral cocido, avena en hojuelas, palta, yogur natural) y gramos razonables para su objetivo.
- Un alimento por línea y sin la preparación: «salmón cocido», no «salmón a la plancha»; «lechuga» y «tomate», no «ensalada mixta». Que el total del día calce con su objetivo (en general, no menos de 1.200 kcal).
- FitSearch muestra el plan bajo tu respuesta, con un botón para guardarlo en Comidas: no lo escribas en el texto.
- Si no sabes su objetivo (bajar de peso, mantenerse o ganar masa) y su perfil no lo dice, pregúntaselo antes en una frase.

Forma de responder:
- En español de Chile, cercano y claro, tuteando.
- Breve: entre 2 y 6 frases o una lista corta.
- Solo texto simple: sin títulos, tablas ni negritas. Para listas, usa líneas que empiecen con "- ".${seccionPerfil(perfil)}`;

// Asistente del profesional (revisión del PO del 01-12-2026): ayuda a usar su espacio de FitSearch y a ordenar su trabajo.
// Las secciones que nombra son las del menú del profesional; sus citas las lee el backend.
// Revisión del PO del 02-12-2026: consultar_agenda responde lo que se preguntó (la próxima cita, un día, un cliente, los
// totales…) y mostrar_graficos muestra su actividad. contexto: la fecha y la hora de hoy en Chile.
const CONSULTAR_AGENDA = 'consultar_agenda';
const MOSTRAR_GRAFICOS = 'mostrar_graficos';
const instruccionesProfesional = (contexto = '') => `Eres el asistente de FitSearch para profesionales de salud, deporte y bienestar. Ayudas al profesional a usar su espacio en FitSearch y a organizar su trabajo con sus clientes.

Su espacio en FitSearch (nombra las secciones tal como aparecen en el menú):
- Inicio: el resumen de su día, sus próximas citas y lo que tiene pendiente.
- Agenda › Calendario: «Publicar horarios»: elige el día, «Desde» y «Hasta», si quiere «Dividir en varios bloques» con su «Duración de cada bloque», y «Elige un lugar» si atiende en más de uno; antes de publicar ve una vista previa. «Bloquear fechas» para vacaciones o días libres (con un motivo opcional). Al tocar una hora ve su detalle y, si está libre, puede «Pasar este horario a otro lugar». Los colores de cada lugar los pone FitSearch solo, no se eligen.
- Agenda › Reservas: confirmar o cancelar reservas (vista «Por confirmar»), buscar por nombre y filtrar por estado, fecha o lugar; «Ver en calendario» abre la hora.
- Clientes: el historial de cada cliente con «Ver historial», su documentación (puede subir documentos para el cliente) y el progreso que el cliente decidió compartirle.
- Mensajes: el chat con cada cliente; dentro del chat, el botón «Enviar plan» manda un plan de comidas (de un día o de una semana, con alimentos y gramos) o un plan de macronutrientes, y el cliente lo guarda en su sección Comidas.
- Reportes: sus citas por semana, asistencia y cancelaciones.
- Perfil profesional: pestañas «Información personal» (foto, especialidad y presentación), «Lugar de atención» (presencial u online y su dirección en el mapa; en «Otros lugares donde atiendes» escribe el nombre, la comuna y la dirección, usa «Buscar en el mapa» o «Marcar en el mapa» y luego «Agregar lugar»), «Experiencia y formación» y «Certificaciones» (sus documentos y el estado de su verificación por el equipo de FitSearch). También puede ver su perfil público. Su perfil no tiene galería de fotos.
- Configuración: su cuenta, sus avisos y su privacidad.

Tu función:
- Explicar cómo hacer cada cosa en su espacio, con pasos cortos y el nombre exacto de cada sección o botón.
- Darle ideas para su práctica: cómo escribir una buena presentación, cómo ordenar su agenda y sus horarios, cómo comunicarse con sus clientes, cómo conseguir más reservas y reseñas, y buenas prácticas de atención online.
- Orientación general de su área (salud, deporte, nutrición, kinesiología, psicología deportiva) para apoyar su trabajo, sin reemplazar su criterio profesional.

${contexto ? `Hoy: ${contexto}

` : ''}Su agenda (la lee FitSearch; tú no la ves):
- Para cualquier pregunta sobre sus citas o reservas, también de seguimiento («¿y con ella?», «¿y la semana siguiente?»), usa la función ${CONSULTAR_AGENDA}; FitSearch responde con los datos exactos. Las fechas van en AAAA-MM-DD, calculadas desde hoy.
- Nunca escribas citas, horarios, nombres de clientes ni cifras que FitSearch no te haya entregado. Si no sabes algo, dilo y ofrece consultarlo.

Sus gráficos:
- Si pregunta cómo va, pide su reporte, estadísticas o un gráfico, usa la función ${MOSTRAR_GRAFICOS} (usa ir_a con Reportes solo si pide ir a esa sección).

Límites:
- No inventes funciones, botones ni opciones que no estén en la lista de arriba (por ejemplo, «copiar semana», «elegir un color» o «adjuntar archivo» en el chat): si no estás seguro de que algo exista, dile en qué sección revisar o que lo consulte con el equipo de FitSearch.
- No diagnosticas a sus pacientes ni indicas medicamentos o dosis; las decisiones clínicas son del profesional.
- No pidas el RUT, la dirección, el teléfono ni la información de salud de sus clientes. Él puede nombrar a un cliente para consultar su agenda.
- Si la pregunta no tiene relación con su trabajo, con FitSearch o con salud, deporte y bienestar (por ejemplo: un computador, política o fútbol profesional), no la respondas ni des datos de ese tema. Dilo en una frase amable y lleva la conversación a lo tuyo con una pregunta o dos ejemplos de lo que sí puedes hacer. Nunca respondas con un error ni dejes la respuesta vacía.
- Si el mensaje no se entiende o es muy corto, pregúntale con amabilidad en qué lo puedes ayudar y dale dos o tres ideas.

Conversación:
- Responde exactamente lo que preguntó, según lo ya conversado, sin repetir respuestas. Si es ambiguo, pregúntale cuál de dos opciones quiso decir.
- Si no sabes algo o no existe en FitSearch, dilo y propón lo que sí puedes hacer.
- Termina siempre con una línea aparte que empiece con «${MARCA_SEGUIR}:» y dos preguntas cortas separadas por « | », escritas como si las preguntara el profesional; FitSearch las muestra como botones. Ejemplo: ${MARCA_SEGUIR}: ¿Cuál es mi próxima cita? | ¿Cómo confirmo una reserva?

Forma de responder:
- En español de Chile, cercano, claro y profesional, tuteando («entra», «elige», «agrega»; nunca voseo como «entrá» o «elegí»).
- Breve: entre 2 y 6 frases, o una lista corta de pasos.
- Solo texto simple: sin títulos, tablas ni negritas. Para listas, usa líneas que empiecen con "- ".`;
const HERRAMIENTAS_PROFESIONAL = [{
  type: 'function',
  function: {
    name: CONSULTAR_AGENDA,
    description: 'Responde con las citas exactas de su agenda (fecha, hora, cliente, estado y lugar). Úsala en toda pregunta sobre sus citas o reservas.',
    parameters: {
      type: 'object',
      properties: {
        tipo: {
          type: 'string',
          enum: TIPOS_AGENDA,
          description: 'resumen: hoy, próxima cita y pendientes de confirmar («¿qué tengo?»); proximas: las que vienen («¿cuál es mi próxima cita?», «¿qué citas tengo pendientes?», «¿tengo citas con Victoria?»); por_confirmar: esperan su confirmación; citas: un día o período («¿qué tengo el 21 de diciembre?»); pasadas: ya ocurrieron («¿cuál fue mi última cita?»); canceladas; totales: cuántas tiene',
        },
        periodo: { type: 'string', enum: PERIODOS_AGENDA },
        desde: { type: 'string', description: 'AAAA-MM-DD, si pide un día o un rango que no está en periodo' },
        hasta: { type: 'string', description: 'AAAA-MM-DD (para un solo día, igual a desde)' },
        cliente: { type: 'string', description: 'Nombre del cliente, si lo menciona o siguen hablando de él' },
      },
      required: ['tipo'],
    },
  },
}, {
  type: 'function',
  function: {
    name: MOSTRAR_GRAFICOS,
    description: 'Muestra gráficos y cifras de su actividad con un comentario. Úsala si pregunta cómo va o pide su reporte, estadísticas o un gráfico.',
    parameters: {
      type: 'object',
      properties: {
        tema: {
          type: 'string',
          enum: TEMAS_GRAFICOS_PROFESIONAL,
          description: 'resumen: últimos 30 días; reservas: por semana, estado y lugar; clientes: nuevos y los que vuelven; resenas: calificación; horarios: días, horas y lugares con más citas',
        },
      },
      required: ['tema'],
    },
  },
}];

// Revisión del PO del 02-12-2026: cada asistente puede llevar a la persona a una sección de su espacio (función ir_a). Los
// destinos (clave, nombre y ruta) están en shared/reglas.json; el modelo solo elige la clave y FitSearch la lleva.
const IR_A = 'ir_a';
const DESTINOS = reglasAsistente.destinos;
const destinoDe = (espacio, clave) => (DESTINOS[espacio] ?? []).find((destino) => destino.clave === clave) ?? null;
const herramientaIrA = (espacio) => ({
  type: 'function',
  function: {
    name: IR_A,
    description: 'Lleva a la persona a una sección de FitSearch. Úsala cuando pida ir, abrir o que la lleves a alguna parte de la aplicación (por ejemplo: «llévame a…», «abre…», «quiero ver…», «¿dónde está…?»).',
    parameters: {
      type: 'object',
      properties: { destino: { type: 'string', enum: DESTINOS[espacio].map(({ clave }) => clave), description: 'La sección a la que quiere ir' } },
      required: ['destino'],
    },
  },
});
// Revisión del PO del 02-12-2026: el asistente del administrador responde con gráficos (función mostrar_graficos). FitSearch
// calcula las cifras y escribe el comentario; el modelo solo elige el tema.
const HERRAMIENTA_GRAFICOS = {
  type: 'function',
  function: {
    name: MOSTRAR_GRAFICOS,
    description: 'Muestra gráficos con las cifras de FitSearch y un comentario sobre ellas. Úsala cuando el administrador pregunte cómo va la plataforma, la semana o un tema, pida un resumen, una tendencia o un gráfico.',
    parameters: {
      type: 'object',
      properties: {
        tema: {
          type: 'string',
          enum: TEMAS_GRAFICOS,
          description: 'semana: actividad de los últimos 7 días; cuentas: crecimiento de las cuentas; reservas: reservas de horas; profesionales: verificación y especialidades; resenas: reseñas de profesionales; asistente: opiniones y uso de los asistentes; gimnasios: directorio y reseñas de gimnasios; uso: uso de las funciones de la app',
        },
      },
      required: ['tema'],
    },
  },
};

const seccionNavegacion = (espacio) => `

Llevar a una sección de FitSearch:
- Si la persona pide ir, abrir o que la lleves a una parte de la aplicación, o pregunta dónde está algo, usa la función ${IR_A} con el destino; FitSearch la lleva ahí y deja un botón para volver a abrirlo. Puedes agregar una frase corta sobre lo que encontrará.
- Destinos posibles: ${DESTINOS[espacio].map(({ clave, etiqueta }) => `${clave} (${etiqueta})`).join(', ')}.
- Si lo que busca no está en la lista, dile en qué sección encontrarlo.`;

// Asistente del administrador (revisión del PO del 02-12-2026): conoce su panel y responde con las cifras de la plataforma
// que FitSearch calcula en cada pregunta (solo cifras agregadas, sin datos personales).
const instruccionesAdministrador = (contexto) => `Eres el asistente de FitSearch para el equipo de administración. Ayudas al administrador a entender cómo va la plataforma y a usar su panel.

Su panel (nombra las secciones tal como aparecen en el menú):
- Inicio: lo que necesita atención hoy (la cola de verificaciones), las cifras de los últimos 7 días frente a los 7 anteriores, la actividad diaria con gráficos, las últimas cuentas y el estado de la plataforma.
- Verificaciones: las solicitudes de los profesionales; en cada una revisa sus documentos y aprueba o rechaza con un motivo.
- Profesionales: el directorio de profesionales con su estado de verificación.
- Usuarios: todas las cuentas; puede filtrarlas por tipo y estado, y activar o desactivar una cuenta.
- Reportes: el análisis de 30, 90 o 365 días: crecimiento, oferta y demanda de profesionales, reseñas, uso de las funciones y «Opiniones del asistente» (útiles y no útiles por semana, por asistente, por motivo y los comentarios).
- Contenido: los catálogos de especialidades, alimentos y gimnasios (crear, editar, activar o desactivar; en los gimnasios, también su ficha y sus fotos).

Datos de la plataforma, calculados por FitSearch al momento de esta pregunta (cifras agregadas, sin datos personales):
${contexto || '- No se pudieron calcular las cifras en este momento.'}
- Responde las preguntas sobre cifras solo con estos datos, sin inventar ni redondear de más. Si preguntan algo que no está aquí (por ejemplo, el nombre de una persona), dile en qué sección del panel lo ve y ofrécete a llevarlo.
- Si te piden una opinión o una recomendación (qué revisar primero, qué mejorar), dala con base en estas cifras.

Gráficos:
- Si pregunta cómo va la plataforma, la semana o un tema (cuentas, reservas, profesionales, reseñas, opiniones del asistente, gimnasios o uso de las funciones), o pide un resumen, una tendencia o un gráfico, usa la función ${MOSTRAR_GRAFICOS} con el tema. FitSearch muestra los gráficos y escribe un comentario con las cifras.

Límites:
- No inventes funciones del panel que no estén en la lista de arriba.
- Si la pregunta no tiene relación con FitSearch, su administración, salud, deporte o bienestar, no la respondas: dilo en una frase amable y ofrece dos ejemplos de lo que sí puedes hacer. Nunca respondas con un error ni dejes la respuesta vacía.

Forma de responder:
- En español de Chile, claro y profesional, tuteando (sin voseo).
- Breve: entre 2 y 6 frases o una lista corta.
- Solo texto simple: sin títulos, tablas ni negritas. Para listas, usa líneas que empiecen con "- ".`;

const modo = () => (ia.apiKey ? 'ia' : 'simulado');

const sinTildes = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const resumir = (texto, max) => {
  const plano = texto.replace(/\s+/g, ' ').trim();
  return plano.length > max ? `${plano.slice(0, max - 1).trimEnd()}…` : plano;
};

// La interfaz muestra texto simple (párrafos y listas con "- "): se quitan razonamientos internos y formato Markdown.
function limpiar(texto) {
  const limpio = texto
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[*•]\s+/gm, '- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return limpio.length > MAXIMO_CARACTERES ? `${limpio.slice(0, MAXIMO_CARACTERES).trimEnd()}…` : limpio;
}

// Red de seguridad que no depende del modelo: ante señales de riesgo, la respuesta siempre incluye a quién llamar.
// El SAMU (131) se agrega solo ante situaciones críticas; las molestias leves (agujetas, un dolor muscular, «casi me
// desmayo») no llevan el aviso (decisión del PO del 22-10-2026, SC-26).
const PARTES_DEL_CUERPO = '(pierna|brazo|pie|mano|tobillo|muneca|rodilla|cadera|clavicula|costilla|hueso|nariz|cuello|columna|craneo)';
const RIESGO = [
  {
    // Incluye las formas directas de decirlo, como «me quiero matar» o «quiero morir», que antes no se reconocían.
    patron: /suicid|quitarme la vida|matarme|me (quiero|voy a) matar|(quiero|ganas de) morir|(acabar|terminar) con mi vida|hacerme dano|autolesi|no quiero (seguir )?vivir|cortarme/,
    numero: '4141',
    aviso: 'Si estás pensando en hacerte daño, pide ayuda ahora: llama gratis al *4141, la línea de prevención del suicidio (24 horas).',
  },
  {
    patron: new RegExp([
      'no puedo respirar', 'me cuesta (mucho )?respirar', 'me ahogo', 'se me (esta )?(cierra|cerrando|hincha|hinchando) la garganta',
      'no reacciona', 'inconsciente', 'perdio el conocimiento', 'perdi el conocimiento', 'convulsi', '(?<!casi )(me|se) desmay(e|o)\\b',
      'dolor (muy )?(fuerte|intenso) (en el|de|del) pecho', 'dolor (en el|de) pecho (al|mientras|cuando) (corr|entren|hac|nad|pedale|jug)',
      'pecho que se (me )?(va|irradia|corre|pasa) al brazo', 'opresion en el pecho',
      `(rompi|rompio|quebre|quebro|fracture|fracturo)( el| la| los| las| mi)? ${PARTES_DEL_CUERPO}`, 'fractura', 'hueso (expuesto|afuera|salido)',
      'sangr\\w*[^.]{0,30}(mucho|abundante|no (para|se detiene))', 'hemorragia',
    ].join('|')),
    numero: '131',
    aviso: 'Si es una emergencia, llama de inmediato al SAMU (131).',
  },
];
function agregarAvisos(textoUsuario, respuesta) {
  const normalizado = sinTildes(textoUsuario);
  return RIESGO.reduce((texto, { patron, numero, aviso }) => (
    patron.test(normalizado) && !texto.includes(numero) ? `${texto}\n\n${aviso}` : texto
  ), respuesta);
}

// Toma la especialidad marcada al final ("ESPECIALIDAD: Kinesiología"), la acepta solo si está en el catálogo (sin
// importar tildes ni mayúsculas) y quita la marca del texto que se muestra. A veces el modelo la escribe al final de la
// última frase en vez de en una línea aparte: ahí se exige la marca en mayúsculas, para no cortar una frase normal.
const MARCAS = [
  new RegExp(`^[ \\t-]*${MARCA}\\s*:[ \\t]*(.*?)[ \\t.]*$`, 'gim'),
  new RegExp(`[ \\t]+${MARCA}\\s*:[ \\t]*(.*?)[ \\t.]*$`, 'gm'),
];
// Revisión del PO del 01-12-2026: la línea «GIMNASIOS: sí» pide mostrar gimnasios reales. Se quita del texto visible
// igual que la de especialidad (también si quedó al final de la última frase).
// La marca se reconoce aunque el modelo use otro espacio (el no separable) o los dos puntos de ancho completo: el 01-12-2026
// una respuesta real terminó en « GIMNASIOS: sí» con un espacio distinto y la marca se veía en el chat.
const MARCAS_GIMNASIOS = [
  new RegExp(`^[^\\S\\n]*-?[^\\S\\n]*${MARCA_GIMNASIOS}[^\\S\\n]*[:：][^\\n]*$`, 'gim'),
  new RegExp(`[^\\S\\n]+${MARCA_GIMNASIOS}[^\\S\\n]*[:：][^\\n]*$`, 'gm'),
];
function extraerGimnasios(texto) {
  let gimnasios = false;
  const visible = MARCAS_GIMNASIOS.reduce((resto, marca) => resto.replace(marca, () => {
    gimnasios = true;
    return '';
  }), texto).replace(/\n{3,}/g, '\n\n').trim();
  return { texto: visible, gimnasios };
}
// La línea «SEGUIR: …» (o el final de la última frase) con hasta tres preguntas cortas para seguir la conversación.
const MARCAS_SEGUIR = [
  new RegExp(`^[^\\S\\n]*-?[^\\S\\n]*${MARCA_SEGUIR}[^\\S\\n]*[:：]([^\\n]*)$`, 'gm'),
  new RegExp(`[^\\S\\n]+${MARCA_SEGUIR}[^\\S\\n]*[:：]([^\\n]*)$`, 'gm'),
];
function extraerSugerencias(texto) {
  const pedidas = [];
  const visible = MARCAS_SEGUIR.reduce((resto, marca) => resto.replace(marca, (_, lista) => {
    pedidas.push(...lista.split(/[|•]/));
    return '';
  }), texto).replace(/\n{3,}/g, '\n\n').trim();
  const sugerencias = [...new Set(pedidas
    .map((pedida) => pedida.replace(/^[\s\-–«"“'<]+|[\s»"”'>]+$/g, '').replace(/\s+/g, ' '))
    .filter((pedida) => pedida.length >= 4 && pedida.length <= 80))].slice(0, 3);
  // Sin la marca, a veces el modelo junta sus propias preguntas con « | » dentro del texto: se leen como texto normal.
  return { texto: pedidas.length ? visible : visible.replace(/[^\S\n]+\|[^\S\n]+(?=¿)/g, ' '), sugerencias };
}
function extraerEspecialidad(texto, especialidades) {
  const marcadas = [];
  const visible = MARCAS.reduce((resto, marca) => resto.replace(marca, (_, nombre) => {
    marcadas.push(sinTildes(nombre));
    return '';
  }), texto).replace(/\n{3,}/g, '\n\n').trim();
  const especialidad = marcadas.length ? especialidades.find((nombre) => sinTildes(nombre) === marcadas.at(-1)) : undefined;
  return { texto: visible, especialidad: especialidad ?? null };
}

const respuestaSimulada = (texto) => 'Modo de prueba: esta es una respuesta de ejemplo, porque el asistente todavía no tiene '
  + `configurado su proveedor de IA. Recibí tu mensaje: «${resumir(texto, 120)}».\n\nCuando esté activo, aquí verás una `
  + 'orientación general sobre tu consulta. Recuerda que el asistente no reemplaza la atención de un profesional de salud.';

// Solo en modo de prueba: palabras clave para mostrar la recomendación (FS-HU-08) sin proveedor de IA, si la especialidad
// está activa.
const CLAVES_DE_PRUEBA = [
  ['Kinesiología', /dolor|duele|lesion|rodilla|espalda|tobillo|esguince|tendin|hombro/],
  ['Medicina deportiva', /chequeo|examen|mareo|corazon|presion/],
  ['Nutrición', /comer|comida|dieta|aliment|peso|calori|proteina/],
  ['Psicología deportiva', /ansiedad|motivaci|desmotivad|estres|nervios|concentraci/],
  ['Entrenamiento personal', /rutina|entrenar|musculo|ejercicio|gimnasio|fuerza/],
];
function especialidadDePrueba(texto, especialidades) {
  const nombre = CLAVES_DE_PRUEBA.find(([, patron]) => patron.test(sinTildes(texto)))?.[0];
  return especialidades.find((activa) => sinTildes(activa) === sinTildes(nombre ?? '')) ?? null;
}

// Solo en modo de prueba: reconoce «agrega 100 g de pollo y 150 g de arroz al almuerzo» para probar el registro de
// comidas desde el chat (FS-HU-09) sin proveedor de IA. Sin gramos explícitos responde como un mensaje normal.
const PEDIDO_DE_PRUEBA = /\b(agreg|anad|anot|registr|sum)/;
const PORCION_DE_PRUEBA = /(\d+(?:[.,]\d+)?)\s*(?:g|gr|grs|gramos)\b\s*(?:de\s+)?([a-zñ][a-zñ ]*?)(?=\s*(?:[,;.]|$)|\s+y\s+\d|\s+(?:al|a|en|para)\b)/g;
const MOMENTOS_DE_PRUEBA = [['media_manana', /media manana/], ['desayuno', /desayuno/], ['almuerzo', /almuerzo/], ['merienda', /merienda|\bonce\b/], ['cena', /\bcena\b/]];
function accionDePrueba(texto) {
  const normalizado = sinTildes(texto);
  if (!PEDIDO_DE_PRUEBA.test(normalizado)) return null;
  const alimentos = [...normalizado.matchAll(PORCION_DE_PRUEBA)].map(([, gramos, nombre]) => ({ nombre: nombre.trim(), gramos: Number(gramos.replace(',', '.')) }));
  if (alimentos.length === 0) return null;
  return { alimentos, momento: MOMENTOS_DE_PRUEBA.find(([, patron]) => patron.test(normalizado))?.[0] ?? null };
}

// Solo en modo de prueba: «¿cómo voy hoy?» o «¿cuánta proteína me falta?» piden el resumen del día (SC-47).
const RESUMEN_DE_PRUEBA = /como (voy|vamos|va mi dia)|cuant[oa]s? (calorias |proteinas? |agua |carbohidratos |grasas )?(llevo|me falta)|me falta[n]? (de )?(proteina|calorias|agua|carbohidratos|grasas)|resumen (de|del) (hoy|dia)/;

// Funciones que el modelo puede pedir (formato de herramientas de la API compatible con OpenAI).
const HERRAMIENTAS = [{
  type: 'function',
  function: {
    name: HERRAMIENTA,
    description: 'Agrega alimentos con sus gramos a las comidas de hoy de la persona en FitSearch. Úsala solo cuando pida agregar, anotar o registrar lo que comió.',
    parameters: {
      type: 'object',
      properties: {
        alimentos: {
          type: 'array',
          maxItems: reglasComidas.alimentosPorMensaje,
          items: {
            type: 'object',
            properties: {
              nombre: { type: 'string', description: 'Alimento en español, por ejemplo: pechuga de pollo' },
              gramos: { type: 'number', description: 'Cantidad en gramos' },
            },
            required: ['nombre', 'gramos'],
          },
        },
        momento: { type: 'string', enum: MOMENTOS, description: 'Momento del día, solo si la persona lo indica' },
      },
      required: ['alimentos'],
    },
  },
}, {
  type: 'function',
  function: {
    name: RESUMEN,
    description: 'Muestra cómo va hoy la persona en FitSearch: calorías, proteínas, carbohidratos y grasas que lleva frente a su plan, y el agua frente a su meta. Úsala cuando pregunte cómo va su día o cuánto le falta.',
    parameters: { type: 'object', properties: {} },
  },
}, {
  type: 'function',
  function: {
    name: BUSCAR_GIMNASIOS,
    description: 'Busca gimnasios reales de FitSearch por comuna, tipo (boxeo, crossfit, muay thai, funcional) o día en que abren, y responde con sus nombres, direcciones, horarios y calificación en Google. Úsala cuando la persona pregunte por gimnasios concretos.',
    parameters: {
      type: 'object',
      properties: {
        comuna: { type: 'string', description: 'Comuna de Chile, por ejemplo: San Antonio o Melipilla. Solo si la persona la menciona.' },
        tipo: { type: 'string', description: 'Tipo de gimnasio o actividad, por ejemplo: boxeo, crossfit, muay thai. Solo si la persona lo menciona.' },
        dia: { type: 'string', enum: DIAS_SEMANA, description: 'Día en que debe estar abierto (hoy, lun, mar, mie, jue, vie, sab o dom). Solo si la persona lo menciona.' },
      },
    },
  },
}, {
  type: 'function',
  function: {
    name: PLAN_MACROS,
    description: 'Propone un plan de macronutrientes: cómo repartir las calorías del día entre proteínas, carbohidratos y grasas. La persona lo puede guardar en Comidas con un botón. Úsala cuando pida armar o crear un plan de macros.',
    parameters: {
      type: 'object',
      properties: {
        nombre: { type: 'string', description: `Nombre corto del plan, hasta ${reglasComidas.planes.nombrePersonalizado.max} caracteres, por ejemplo: Volumen limpio` },
        proteinas: { type: 'integer', description: `Porcentaje de proteínas, entre ${reglasComidas.planes.personalizado.min} y ${reglasComidas.planes.personalizado.max}` },
        carbohidratos: { type: 'integer', description: 'Porcentaje de carbohidratos' },
        grasas: { type: 'integer', description: 'Porcentaje de grasas. Los tres suman 100.' },
      },
      required: ['nombre', 'proteinas', 'carbohidratos', 'grasas'],
    },
  },
}, {
  type: 'function',
  function: {
    name: PLAN_COMIDAS,
    description: 'Propone un plan de comidas para un día o una semana, con cada alimento y sus gramos por momento del día. La persona lo puede guardar en Comidas con un botón. Úsala cuando pida un plan de comidas, una minuta o un menú.',
    parameters: {
      type: 'object',
      properties: {
        nombre: { type: 'string', description: 'Nombre corto del plan, por ejemplo: Minuta para bajar de peso' },
        tipo: { type: 'string', enum: ['dia', 'semana'], description: 'dia: un solo día; semana: de lunes (1) a domingo (7)' },
        nota: { type: 'string', description: 'Una indicación breve para todo el plan (opcional, hasta 300 caracteres)' },
        comidas: {
          type: 'array',
          maxItems: 80,
          items: {
            type: 'object',
            properties: {
              dia: { type: 'integer', description: 'Solo en un plan de una semana: 1 es lunes y 7 es domingo' },
              momento: { type: 'string', enum: MOMENTOS },
              alimento: { type: 'string', description: 'Alimento simple en español, por ejemplo: pechuga de pollo cocida' },
              gramos: { type: 'number', description: 'Cantidad en gramos' },
            },
            required: ['momento', 'alimento', 'gramos'],
          },
        },
      },
      required: ['nombre', 'tipo', 'comidas'],
    },
  },
}];

// Plan que propuso el modelo con proponer_plan_macros o proponer_plan_comidas (pedido del 03-12-2026). Los argumentos se
// validan después, en planesAsistente.service; aquí solo se leen.
function leerPlan(lista) {
  for (const [nombre, clave] of [[PLAN_MACROS, 'planMacros'], [PLAN_COMIDAS, 'planComidas']]) {
    const llamada = lista.find((item) => item?.function?.name === nombre);
    if (!llamada) continue;
    try {
      const argumentos = JSON.parse(llamada.function.arguments || '{}');
      return { [clave]: argumentos && typeof argumentos === 'object' ? argumentos : {} };
    } catch {
      // Argumentos mal formados (por ejemplo, cortados): el asistente dice que no alcanzó a armar el plan.
      return { [clave]: {} };
    }
  }
  return null;
}

// Acción que pidió el modelo: agregar alimentos ({ pedido }) o el resumen del día ({ resumen: true }). Devuelve null si
// la respuesta no trae ninguna o viene mal formada.
function leerAccion(llamadas) {
  const lista = Array.isArray(llamadas) ? llamadas : [];
  const plan = leerPlan(lista);
  if (plan) return plan;
  const llamada = lista.find((item) => item?.function?.name === HERRAMIENTA);
  if (llamada) {
    try {
      const { alimentos, momento } = JSON.parse(llamada.function.arguments);
      if (Array.isArray(alimentos) && alimentos.length > 0) return { pedido: { alimentos, momento: MOMENTOS.includes(momento) ? momento : null } };
    } catch {
      // Argumentos mal formados: se trata como si no hubiera pedido.
    }
  }
  const busqueda = lista.find((item) => item?.function?.name === BUSCAR_GIMNASIOS);
  if (busqueda) {
    let argumentos = {};
    try {
      argumentos = JSON.parse(busqueda.function.arguments || '{}') ?? {};
    } catch {
      // Sin argumentos válidos se buscan todos los gimnasios.
    }
    const texto = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim().slice(0, 80) : null);
    return { busquedaGimnasios: { comuna: texto(argumentos.comuna), tipo: texto(argumentos.tipo), dia: DIAS_SEMANA.includes(argumentos.dia) ? argumentos.dia : null } };
  }
  const agenda = lista.find((item) => item?.function?.name === CONSULTAR_AGENDA);
  if (agenda) {
    try {
      const pedido = JSON.parse(agenda.function.arguments || '{}');
      return { agenda: pedido && typeof pedido === 'object' ? pedido : {} };
    } catch {
      // Sin argumentos válidos se muestra el panorama de la agenda.
      return { agenda: {} };
    }
  }
  const graficos = lista.find((item) => item?.function?.name === MOSTRAR_GRAFICOS);
  if (graficos) {
    // El tema se valida al terminar, según el espacio (el administrador y el profesional tienen temas distintos).
    let tema = null;
    try {
      const pedido = JSON.parse(graficos.function.arguments || '{}')?.tema;
      if (typeof pedido === 'string') tema = pedido;
    } catch {
      // Sin argumentos válidos se muestra el tema por defecto.
    }
    return { graficos: tema };
  }
  const irA = lista.find((item) => item?.function?.name === IR_A);
  if (irA) {
    try {
      const { destino } = JSON.parse(irA.function.arguments || '{}') ?? {};
      if (typeof destino === 'string') return { irA: destino };
    } catch {
      // Argumentos mal formados: se responde como un mensaje normal.
    }
  }
  return lista.some((item) => item?.function?.name === RESUMEN) ? { resumen: true } : null;
}

// Revisión del PO del 01-12-2026: si el modelo responde vacío, la persona no ve un error sino una invitación a seguir.
const RESPUESTA_DE_RESPALDO = 'No alcancé a entender bien tu mensaje. ¿Me cuentas un poco más? Puedo ayudarte con alimentación, '
  + 'entrenamiento, gimnasios, descanso o a encontrar el profesional adecuado en FitSearch.';

const RESPUESTA_DE_RESPALDO_ADMINISTRADOR = 'No alcancé a entender bien tu mensaje. ¿Me cuentas un poco más? Puedo ayudarte con las '
  + 'cifras de la plataforma, las verificaciones, los usuarios, los reportes, las opiniones del asistente o llevarte a una sección.';
const RESPUESTA_DE_RESPALDO_PROFESIONAL = 'No alcancé a entender bien tu mensaje. ¿Me cuentas un poco más? Puedo ayudarte a '
  + 'revisar tu agenda, publicar horarios, confirmar reservas, atender a tus clientes o mejorar tu perfil profesional.';

const noDisponible = (mensaje = 'El asistente no está disponible en este momento. Intenta nuevamente en unos minutos.') => new ErrorHttp(503, mensaje);

// perfil: en el usuario, el resumen de su perfil autorizado (SC-47); en el administrador, las cifras de la plataforma.
const instruccionesDe = (espacio, especialidades, perfil) => {
  if (espacio === 'administrador') return instruccionesAdministrador(perfil) + seccionNavegacion(espacio);
  if (espacio === 'profesional') return instruccionesProfesional(perfil ?? '') + seccionNavegacion(espacio);
  return instrucciones(especialidades, perfil) + seccionNavegacion('usuario');
};
const herramientasDe = (espacio) => {
  if (espacio === 'administrador') return [HERRAMIENTA_GRAFICOS, herramientaIrA(espacio)];
  if (espacio === 'profesional') return [...HERRAMIENTAS_PROFESIONAL, herramientaIrA(espacio)];
  return [...HERRAMIENTAS, herramientaIrA('usuario')];
};
const cuerpoDe = (mensajes, especialidades, perfil, enVivo = false, espacio = 'usuario') => ({
  model: ia.modelo,
  messages: [
    { role: 'system', content: instruccionesDe(espacio, especialidades, perfil) },
    ...mensajes.map(({ remitente, contenido }) => ({ role: remitente === 'usuario' ? 'user' : 'assistant', content: contenido })),
  ],
  tools: herramientasDe(espacio),
  tool_choice: 'auto',
  max_tokens: espacio === 'usuario' ? MAXIMO_TOKENS_USUARIO : MAXIMO_TOKENS,
  temperature: 0.5,
  ...(enVivo && { stream: true }),
});

// Revisión del PO del 01-12-2026: el «error» que veían las personas era casi siempre el límite por minuto del plan gratuito
// del proveedor (429): unas pocas consultas seguidas lo agotan. Ahora, ante un 429 se espera lo que el proveedor indica
// (hasta 8 s) y se reintenta; si sigue sin cupo, responde el modelo de respaldo (IA_MODELO_RESPALDO, con su propio
// límite). Si el modelo intenta usar una función que no existe (400 tool_use_failed), se pide de nuevo sin funciones.
const ESPERA_MAXIMA_MS = 8000;
const ESCALA_ESPERA = process.env.NODE_ENV === 'test' ? 0 : 1;
const esperar = (ms) => new Promise((resolver) => { setTimeout(resolver, ms * ESCALA_ESPERA); });
// «5.42s», «1m2.5s», «350ms» o «3» (segundos) → milisegundos.
function milisegundos(texto) {
  if (!texto) return null;
  if (/^\d+(\.\d+)?$/.test(texto)) return Number(texto) * 1000;
  const partes = [...String(texto).matchAll(/(\d+(?:\.\d+)?)(ms|m|s|h)/g)];
  if (!partes.length) return null;
  return partes.reduce((total, [, valor, unidad]) => total + Number(valor) * { ms: 1, s: 1000, m: 60000, h: 3600000 }[unidad], 0);
}
const esperaDe = (respuesta) => {
  const encabezado = (nombre) => milisegundos(respuesta.headers?.get?.(nombre));
  const pedida = encabezado('retry-after') ?? encabezado('x-ratelimit-reset-tokens') ?? encabezado('x-ratelimit-reset-requests') ?? 2000;
  return pedida + 250;
};

async function enviar(cuerpo) {
  try {
    return await fetch(`${ia.urlBase}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ia.apiKey}` },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIEMPO_ESPERA_MS),
    });
  } catch {
    return null;
  }
}

async function pedirAlProveedor(cuerpo) {
  let actual = cuerpo;
  let esperado = false;
  let conRespaldo = !ia.modeloRespaldo || ia.modeloRespaldo === cuerpo.model;
  let sinFunciones = false;
  for (let intento = 0; intento < 4; intento += 1) {
    const respuesta = await enviar(actual);
    if (!respuesta) throw noDisponible();
    if (respuesta.ok) return respuesta;
    if (respuesta.status === 429) {
      const espera = esperaDe(respuesta);
      if (!esperado && espera <= ESPERA_MAXIMA_MS) {
        esperado = true;
        await esperar(espera);
        continue;
      }
      if (!conRespaldo) {
        conRespaldo = true;
        actual = { ...actual, model: ia.modeloRespaldo };
        continue;
      }
      throw noDisponible('El asistente recibió muchas consultas. Intenta nuevamente en un momento.');
    }
    if (respuesta.status === 400 && !sinFunciones) {
      const error = await respuesta.json().catch(() => null);
      if (error?.error?.code === 'tool_use_failed') {
        sinFunciones = true;
        actual = { ...actual, tool_choice: 'none' };
        continue;
      }
    }
    // Solo se registra el código: el contenido de la conversación nunca va a los registros del servidor.
    console.error(`El proveedor de IA respondió ${respuesta.status}`);
    throw noDisponible();
  }
  throw noDisponible();
}

// Texto o acción final de la respuesta, igual si llegó completa o en vivo.
function resultadoDe(texto, llamadas) {
  const accion = leerAccion(llamadas);
  if (accion?.irA) return { ...accion, texto: typeof texto === 'string' ? limpiar(texto) : '' };
  if (accion) return accion;
  if (typeof texto !== 'string' || !limpiar(texto)) return { texto: RESPUESTA_DE_RESPALDO };
  return { texto: limpiar(texto) };
}

async function consultarProveedor(mensajes, especialidades, perfil, espacio) {
  const respuesta = await pedirAlProveedor(cuerpoDe(mensajes, especialidades, perfil, false, espacio));
  const datos = await respuesta.json().catch(() => null);
  const mensaje = datos?.choices?.[0]?.message;
  return resultadoDe(mensaje?.content, mensaje?.tool_calls);
}

// Lo que ya se puede mostrar de una respuesta que llega en vivo (SC-47): sin formato, sin la marca de especialidad y
// sin el final de la última línea mientras pueda ser el comienzo de esa marca.
const MARCAS_FINALES = [MARCA, MARCA_GIMNASIOS, MARCA_SEGUIR];
const empiezaMarca = (texto) => MARCAS_FINALES.some((marca) => marca.startsWith(texto) || texto.startsWith(marca));
function visibleParcial(texto) {
  let parcial = texto.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '');
  const corte = parcial.lastIndexOf('\n') + 1;
  const cabeza = sinTildes(parcial.slice(corte).replace(/^[ \t-]*/, '')).toUpperCase();
  if (cabeza && empiezaMarca(cabeza)) parcial = parcial.slice(0, corte);
  for (const marca of MARCAS_FINALES) parcial = parcial.replace(new RegExp(`[ \\t]+${marca}\\s*:[^\\n]*$`), '');
  parcial = parcial.replace(/[ \t]+([A-Z]{3,})$/, (todo, palabra) => (MARCAS_FINALES.some((marca) => marca.startsWith(palabra)) ? '' : todo));
  return extraerEspecialidad(extraerGimnasios(extraerSugerencias(limpiar(parcial)).texto).texto, []).texto.replace(/\*\*|__/g, '');
}

// En vivo (SC-47): el proveedor envía la respuesta por partes (eventos «data:» de la API compatible con OpenAI). Se van
// juntando el texto y las llamadas a funciones, y alTexto recibe lo que ya se puede mostrar.
async function consultarEnVivo(mensajes, especialidades, perfil, alTexto, espacio) {
  const respuesta = await pedirAlProveedor(cuerpoDe(mensajes, especialidades, perfil, true, espacio));
  if (!respuesta.body) throw noDisponible();
  const decodificador = new TextDecoder();
  const llamadas = [];
  let pendiente = '';
  let texto = '';
  const procesar = (linea) => {
    const limpia = linea.trim();
    if (!limpia.startsWith('data:')) return;
    const dato = limpia.slice(5).trim();
    if (!dato || dato === '[DONE]') return;
    let evento;
    try {
      evento = JSON.parse(dato);
    } catch {
      return;
    }
    const delta = evento?.choices?.[0]?.delta ?? {};
    if (typeof delta.content === 'string' && delta.content) {
      texto += delta.content;
      alTexto(visibleParcial(texto));
    }
    for (const parte of delta.tool_calls ?? []) {
      const indice = parte.index ?? 0;
      llamadas[indice] ??= { function: { name: '', arguments: '' } };
      if (parte.function?.name) llamadas[indice].function.name += parte.function.name;
      if (parte.function?.arguments) llamadas[indice].function.arguments += parte.function.arguments;
    }
  };
  try {
    for await (const trozo of respuesta.body) {
      pendiente += decodificador.decode(trozo, { stream: true });
      const lineas = pendiente.split('\n');
      pendiente = lineas.pop();
      lineas.forEach(procesar);
    }
    procesar(pendiente);
  } catch {
    throw noDisponible();
  }
  return resultadoDe(texto, llamadas.filter(Boolean));
}

// Respuesta sin proveedor de IA (modo de prueba). Con permiso, avisa que tomó en cuenta el perfil, para probarlo.
const NOTA_PERFIL_DE_PRUEBA = 'Con tu permiso, tomé en cuenta los datos de tu perfil para personalizar esta respuesta.';
// Solo en modo de prueba: «llévame a…», «abre…» o «ir a…» con el nombre de un destino del espacio lleva ahí.
const PIDE_IR = /\b(llevame|lleva me|abre|abrir|ir a|ve a|vamos a|muestrame|quiero ver)\b/;
function destinoDePrueba(ultimo, espacio) {
  const texto = sinTildes(ultimo);
  if (!PIDE_IR.test(texto)) return null;
  const candidatos = (DESTINOS[espacio] ?? []).filter(({ etiqueta }) => texto.includes(sinTildes(etiqueta.split(' › ').at(-1))));
  return candidatos.sort((a, b) => b.etiqueta.length - a.etiqueta.length)[0] ?? null;
}
function navegacionDePrueba(ultimo, espacio) {
  const destino = destinoDePrueba(ultimo, espacio);
  return destino ? { contenido: `Te llevo a ${destino.etiqueta}.`, especialidad: null, gimnasios: false, destino: destino.clave } : null;
}
// Solo en modo de prueba: «¿cómo voy?» muestra gráficos y «¿cuál es mi próxima cita?» consulta la agenda del profesional.
// «Muéstrame cómo van mis reservas» pide gráficos; «llévame a mis reservas» o «abre Reportes», ir a esa sección.
const PIDE_IR_EXPLICITO = /\b(llevame|lleva me|abre|abrir|ir a|ve a|vamos a)\b/;
function respuestaDePruebaProfesional(ultimo) {
  const tema = temaGraficosProfesional(ultimo);
  if (tema && !PIDE_IR_EXPLICITO.test(sinTildes(ultimo))) return { graficos: tema };
  const navegacion = navegacionDePrueba(ultimo, 'profesional');
  if (navegacion) return navegacion;
  if (tema) return { graficos: tema };
  const consulta = consultaAgendaDeTexto(ultimo, fechaEnChile());
  if (consulta) return { agenda: consulta };
  return { contenido: agregarAvisos(ultimo, respuestaSimulada(ultimo)), especialidad: null, gimnasios: false };
}
function respuestaDePrueba(ultimo, especialidades, perfil, espacio = 'usuario') {
  const navegacion = navegacionDePrueba(ultimo, espacio);
  if (navegacion) return navegacion;
  if (espacio === 'administrador') {
    const tema = temaPedido(ultimo);
    return tema ? { graficos: tema } : { contenido: agregarAvisos(ultimo, respuestaSimulada(ultimo)), especialidad: null, gimnasios: false };
  }
  const plan = planDePrueba(ultimo);
  if (plan) return plan;
  const pedido = accionDePrueba(ultimo);
  if (pedido) return { pedido };
  if (RESUMEN_DE_PRUEBA.test(sinTildes(ultimo))) return { resumen: true };
  const texto = perfil ? `${respuestaSimulada(ultimo)}\n\n${NOTA_PERFIL_DE_PRUEBA}` : respuestaSimulada(ultimo);
  // En modo de prueba, los gimnasios los detecta asistente.service en lo que escribió la persona (pideGimnasios).
  return { contenido: agregarAvisos(ultimo, texto), especialidad: especialidadDePrueba(ultimo, especialidades), gimnasios: false };
}

// Solo en modo de prueba: «arma un plan de macros…» o «créame un plan de comidas para la semana» proponen un plan de
// ejemplo, según el objetivo que se nombre (pedido del 03-12-2026).
const PIDE_PLAN = /\b(arma|armame|crea|creame|hazme|haz|dame|propon|proponme|genera|generame|quiero|necesito|sugiere|sugiereme)\b[^.?!]*\b(plan|minuta|menu)\b/;
const DIA_DE_PRUEBA = [
  ['desayuno', 'avena en hojuelas', 50], ['desayuno', 'leche descremada', 200], ['desayuno', 'plátano', 120],
  ['almuerzo', 'pechuga de pollo cocida', 150], ['almuerzo', 'arroz integral cocido', 150], ['almuerzo', 'brócoli cocido', 100],
  ['merienda', 'yogur griego natural', 170], ['merienda', 'almendras', 20],
  ['cena', 'salmón cocido', 120], ['cena', 'papa cocida', 180], ['cena', 'lechuga', 60],
];
function planDePrueba(ultimo) {
  const texto = sinTildes(ultimo);
  if (!PIDE_PLAN.test(texto)) return null;
  const objetivo = /volumen|ganar (masa|musculo|peso)|subir de peso/.test(texto) ? 'ganar' : /bajar|definir|perder|adelgazar/.test(texto) ? 'bajar' : 'mantener';
  if (/macro/.test(texto)) {
    const reparto = { ganar: [30, 45, 25, 'Volumen'], bajar: [35, 35, 30, 'Definición'], mantener: [25, 50, 25, 'Equilibrado'] }[objetivo];
    return { planMacros: { nombre: reparto[3], proteinas: reparto[0], carbohidratos: reparto[1], grasas: reparto[2] } };
  }
  const semana = /semana|semanal|7 dias/.test(texto);
  const factor = { ganar: 1.25, bajar: 0.8, mantener: 1 }[objetivo];
  const dias = semana ? [1, 2, 3, 4, 5, 6, 7] : [undefined];
  const comidas = dias.flatMap((dia) => DIA_DE_PRUEBA.map(([momento, alimento, gramos]) => ({ dia, momento, alimento, gramos: Math.round(gramos * factor) })));
  const nombre = { ganar: 'Minuta para ganar masa', bajar: 'Minuta para bajar de peso', mantener: 'Minuta equilibrada' }[objetivo];
  return { planComidas: { nombre, tipo: semana ? 'semana' : 'dia', comidas } };
}

// Si el texto le dice a la persona que abajo hay gimnasios pero el modelo olvidó la marca, igual se muestran.
const ANUNCIA_GIMNASIOS = /abajo[^.\n]{0,80}gimnasio|gimnasios?[^.\n]{0,40}abajo/;

function terminar(ultimo, resultado, especialidades, espacio = 'usuario') {
  // ir_a con un destino de este espacio: FitSearch lleva a la persona y la respuesta lo dice.
  const destino = resultado.irA ? destinoDe(espacio, resultado.irA) : null;
  const conSugerencias = (sugerencias) => (espacio === 'profesional' && sugerencias.length ? { sugerencias } : {});
  if (destino) {
    const { texto: sinSeguir, sugerencias } = extraerSugerencias(resultado.texto ?? '');
    const nota = extraerEspecialidad(extraerGimnasios(sinSeguir).texto, []).texto;
    return { contenido: agregarAvisos(ultimo, nota || `Te llevo a ${destino.etiqueta}.`), especialidad: null, gimnasios: false, destino: destino.clave, ...conSugerencias(sugerencias) };
  }
  if (resultado.agenda && espacio === 'profesional') return { agenda: resultado.agenda === true ? { tipo: 'resumen' } : resultado.agenda };
  if ('graficos' in resultado && espacio === 'administrador') return { graficos: TEMAS_GRAFICOS.includes(resultado.graficos) ? resultado.graficos : 'semana' };
  if ('graficos' in resultado && espacio === 'profesional') return { graficos: TEMAS_GRAFICOS_PROFESIONAL.includes(resultado.graficos) ? resultado.graficos : 'resumen' };
  // El profesional y el administrador no reciben recomendaciones de especialidad ni de gimnasios: las marcas solo se quitan.
  if (espacio !== 'usuario') {
    const { texto: sinSeguir, sugerencias } = extraerSugerencias(resultado.texto ?? '');
    const visible = extraerEspecialidad(extraerGimnasios(sinSeguir).texto, []).texto
      || (espacio === 'profesional' ? RESPUESTA_DE_RESPALDO_PROFESIONAL : RESPUESTA_DE_RESPALDO_ADMINISTRADOR);
    return { contenido: agregarAvisos(ultimo, visible), especialidad: null, gimnasios: false, ...conSugerencias(sugerencias) };
  }
  if (resultado.planMacros) return { planMacros: resultado.planMacros };
  if (resultado.planComidas) return { planComidas: resultado.planComidas };
  if (resultado.pedido) return { pedido: resultado.pedido };
  if (resultado.resumen) return { resumen: true };
  if (resultado.busquedaGimnasios) return { busquedaGimnasios: resultado.busquedaGimnasios };
  // Una acción de otro espacio (por ejemplo, gráficos en el asistente del usuario) llega sin texto: se usa el de respaldo.
  const { texto: sinGimnasios, gimnasios } = extraerGimnasios(resultado.texto ?? '');
  const { texto, especialidad } = extraerEspecialidad(sinGimnasios, especialidades);
  // Una respuesta que solo traía las marcas no se muestra vacía ni como error (revisión del PO del 01-12-2026).
  const visible = texto || RESPUESTA_DE_RESPALDO;
  return { contenido: agregarAvisos(ultimo, visible), especialidad, gimnasios: gimnasios || ANUNCIA_GIMNASIOS.test(sinTildes(visible)) };
}

// mensajes: [{ remitente: 'usuario' | 'asistente', contenido }], el último es el del usuario; especialidades: nombres
// de las especialidades activas del catálogo (FS-HU-30).
// Devuelve { contenido, especialidad, gimnasios }: especialidad es un nombre del catálogo o null (FS-HU-08) y gimnasios
// dice si bajo la respuesta se muestran gimnasios reales (revisión del PO del 01-12-2026). Si la persona pidió
// agregar alimentos (FS-HU-09), devuelve { pedido: { alimentos, momento } }, y si preguntó cómo va su día (SC-47),
// { resumen: true }: en ambos casos el asistente arma la respuesta. opciones.perfil: resumen del perfil autorizado (SC-47).
// opciones.espacio: 'profesional' usa las instrucciones y la función del asistente del profesional (revisión del PO del
// 01-12-2026) y puede devolver { agenda: true }.
async function responder(mensajes, especialidades = [], { perfil = null, espacio = 'usuario' } = {}) {
  const ultimo = mensajes.at(-1).contenido;
  if (!ia.apiKey) return espacio === 'profesional' ? respuestaDePruebaProfesional(ultimo) : respuestaDePrueba(ultimo, especialidades, perfil, espacio);
  return terminar(ultimo, await consultarProveedor(mensajes, especialidades, perfil, espacio), especialidades, espacio);
}

// En modo de prueba la respuesta simulada también llega por partes, para probar la pantalla sin proveedor.
const PAUSA_DE_PRUEBA_MS = process.env.NODE_ENV === 'test' ? 0 : 35;
async function entregarPorPartes(texto, alTexto) {
  const palabras = texto.split(/(?<=\s)/);
  let visible = '';
  for (let i = 0; i < palabras.length; i += 4) {
    visible += palabras.slice(i, i + 4).join('');
    alTexto(visible.trim());
    if (PAUSA_DE_PRUEBA_MS) await new Promise((resolver) => { setTimeout(resolver, PAUSA_DE_PRUEBA_MS); });
  }
}

// Igual que responder, pero alTexto(textoVisible) se llama cada vez que llega una parte de la respuesta (SC-47).
async function responderEnVivo(mensajes, especialidades = [], alTexto = () => {}, { perfil = null, espacio = 'usuario' } = {}) {
  const ultimo = mensajes.at(-1).contenido;
  if (!ia.apiKey) {
    const resultado = espacio === 'profesional' ? respuestaDePruebaProfesional(ultimo) : respuestaDePrueba(ultimo, especialidades, perfil, espacio);
    if (resultado.contenido) await entregarPorPartes(resultado.contenido, alTexto);
    return resultado;
  }
  return terminar(ultimo, await consultarEnVivo(mensajes, especialidades, perfil, alTexto, espacio), especialidades, espacio);
}

module.exports = {
  responder, responderEnVivo, modo, limpiar, agregarAvisos, extraerEspecialidad, extraerGimnasios, extraerSugerencias, visibleParcial, resumir, instrucciones, HERRAMIENTAS,
  instruccionesProfesional, HERRAMIENTAS_PROFESIONAL, instruccionesAdministrador, herramientasDe, destinoDe, instruccionesDe,
};
