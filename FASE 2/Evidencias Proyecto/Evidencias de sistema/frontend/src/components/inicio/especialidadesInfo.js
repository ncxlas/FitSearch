import nutricion from '../../assets/inicio/nutricion.webp';
import kinesiologia from '../../assets/inicio/kinesiologia.webp';
import entrenamiento from '../../assets/inicio/bienestar-parque.webp';
import medicina from '../../assets/inicio/centro-bienestar.webp';
import psicologia from '../../assets/inicio/bienestar-inicio.webp';

// Qué hace cada especialidad del catálogo (SC-49, feedback de usuaria del 27-11-2026): al presionar su tarjeta del Inicio,
// se muestra esta explicación dentro de la tarjeta. Son textos orientativos.
// Si el administrador agrega una especialidad nueva, hay que sumar aquí su texto (mientras tanto no aparece en el Inicio).
export const ESPECIALIDADES_INFO = [
  {
    nombre: 'Nutrición',
    imagen: nutricion,
    resumen: 'Mejora tu alimentación con apoyo profesional.',
    queHace: 'El nutricionista evalúa tu alimentación, tus medidas y tus hábitos, y arma contigo un plan que se ajuste a tus objetivos y a tu salud.',
    ayudaSi: [
      'Quieres bajar o subir de peso de forma segura.',
      'Tienes diabetes, colesterol alto u otra condición que se cuida con la alimentación.',
      'Entrenas y quieres comer mejor para rendir más.',
    ],
    queEsperar: 'Una primera consulta con medidas y preguntas sobre tu día a día, y controles para ajustar el plan.',
  },
  {
    nombre: 'Kinesiología',
    imagen: kinesiologia,
    resumen: 'Encuentra apoyo para tu movimiento y recuperación.',
    queHace: 'El kinesiólogo evalúa cómo te mueves y trata lesiones, dolores y limitaciones con ejercicio terapéutico, terapia manual y otras técnicas.',
    ayudaSi: [
      'Tienes una lesión deportiva o un dolor muscular o articular.',
      'Te estás recuperando de una cirugía o de una fractura.',
      'Quieres prevenir lesiones o mejorar tu postura.',
    ],
    queEsperar: 'Una evaluación de tu movimiento y un plan de sesiones, con ejercicios para hacer en casa.',
  },
  {
    nombre: 'Entrenamiento personal',
    imagen: entrenamiento,
    resumen: 'Avanza a tu ritmo y con acompañamiento.',
    queHace: 'El entrenador personal diseña rutinas según tu nivel y tus metas, corrige tu técnica y te acompaña para que avances con seguridad.',
    ayudaSi: [
      'Quieres empezar a hacer ejercicio y no sabes por dónde partir.',
      'Buscas ganar fuerza, masa muscular o resistencia.',
      'Te cuesta ser constante y necesitas motivación.',
    ],
    queEsperar: 'Una evaluación física inicial, metas que puedas medir y rutinas que cambian según tu avance.',
  },
  {
    nombre: 'Medicina deportiva',
    imagen: medicina,
    resumen: 'Haz deporte con una evaluación médica a tu medida.',
    queHace: 'El médico del deporte evalúa tu salud para la actividad física, diagnostica y trata lesiones, y te orienta para hacer deporte de forma segura.',
    ayudaSi: [
      'Vas a empezar un deporte o una competencia y quieres una evaluación.',
      'Tienes una lesión que necesita diagnóstico o exámenes.',
      'Tienes una condición de salud y quieres saber qué actividad te conviene.',
    ],
    queEsperar: 'Una consulta médica con examen físico y, si hace falta, exámenes u órdenes de tratamiento.',
  },
  {
    nombre: 'Psicología deportiva',
    imagen: psicologia,
    resumen: 'Entrena también tu mente y tu motivación.',
    queHace: 'El psicólogo deportivo trabaja la parte mental del rendimiento y del bienestar: motivación, manejo de la ansiedad, concentración y hábitos.',
    ayudaSi: [
      'Te pones muy nervioso antes de competir o te cuesta concentrarte.',
      'Te cuesta mantener la constancia con tu actividad física.',
      'Una lesión o un mal resultado te está afectando el ánimo.',
    ],
    queEsperar: 'Conversaciones guiadas, técnicas prácticas y metas para trabajar entre sesiones.',
  },
];
