import reglas from '@shared/reglas.json';

// Ficha completa del gimnasio en Contenido (SC-50, 30-11-2026): del gimnasio guardado al formulario y del formulario a
// lo que recibe la API. El horario, los servicios y los planes van aparte de los campos de texto del catálogo.
const { dias, fotos: reglasFotos } = reglas.contenido.establecimiento;

// Un horario típico para partir cuando el administrador decide informarlo; lo revisa antes de guardar.
const HORARIO_INICIAL = Object.fromEntries(dias.map(({ valor }) => {
  if (valor === 'dom') return [valor, { modo: 'cerrado', abre: '09:00', cierra: '14:00' }];
  if (valor === 'sab') return [valor, { modo: 'abierto', abre: '09:00', cierra: '14:00' }];
  return [valor, { modo: 'abierto', abre: '07:00', cierra: '22:00' }];
}));

function diaDelFormulario(dia, inicial) {
  if (!dia) return { ...inicial, modo: 'cerrado' };
  if (dia.todoElDia) return { ...inicial, modo: '24h' };
  return { modo: 'abierto', abre: dia.abre, cierra: dia.cierra };
}

export function extraDe(elemento) {
  const horario = elemento?.horario ?? null;
  return {
    informarHorario: Boolean(horario),
    dias: Object.fromEntries(dias.map(({ valor }) => [valor, horario ? diaDelFormulario(horario[valor], HORARIO_INICIAL[valor]) : HORARIO_INICIAL[valor]])),
    horarioNota: elemento?.horarioNota ?? '',
    servicios: elemento?.servicios ?? [],
    // El precio se escribe como texto («25.000»); la API recibe un entero.
    planes: (elemento?.planes ?? []).map(({ nombre, precio, detalle }) => ({ nombre, precio: String(precio), detalle: detalle ?? '' })),
  };
}

// «25.000», «$25000» o «25 000» son 25000; vacío o con letras queda null y la API lo pide.
export const leerPrecio = (texto) => {
  const limpio = String(texto).replace(/[$.\s]/g, '');
  return /^\d+$/.test(limpio) ? Number(limpio) : null;
};

export function cuerpoExtra(extra) {
  const horario = extra.informarHorario
    ? Object.fromEntries(dias.map(({ valor }) => {
      const dia = extra.dias[valor];
      if (dia.modo === 'cerrado') return [valor, null];
      if (dia.modo === '24h') return [valor, { todoElDia: true }];
      return [valor, { abre: dia.abre, cierra: dia.cierra }];
    }))
    : null;
  return {
    horario,
    horarioNota: extra.informarHorario ? extra.horarioNota : '',
    servicios: extra.servicios,
    planes: extra.planes.map(({ nombre, precio, detalle }) => ({ nombre, precio: leerPrecio(precio), detalle: detalle.trim() || null })),
  };
}

// Achica la foto en el navegador antes de subirla: el lado mayor queda en 1600 px como máximo y se guarda como JPG,
// bajando la calidad hasta que pese menos que el máximo de la API. El original del dispositivo no se modifica.
export async function prepararFotoGimnasio(archivo) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) throw new Error(`Selecciona una foto ${reglasFotos.formatos}.`);
  if (archivo.size > 15 * 1024 * 1024) throw new Error('La foto original debe pesar como máximo 15 MB.');
  const url = URL.createObjectURL(archivo);
  try {
    const imagen = new Image();
    await new Promise((resolver, rechazar) => {
      imagen.onload = resolver; imagen.onerror = () => rechazar(new Error('No pudimos abrir esa imagen. Prueba con otra foto.')); imagen.src = url;
    });
    const escala = Math.min(1, 1600 / Math.max(imagen.naturalWidth, imagen.naturalHeight));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.naturalWidth * escala);
    lienzo.height = Math.round(imagen.naturalHeight * escala);
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const limite = reglasFotos.maxKb * 1024;
    for (const calidad of [0.85, 0.75, 0.65, 0.5, 0.4]) {
      const blob = await new Promise((resolver) => lienzo.toBlob(resolver, 'image/jpeg', calidad));
      if (blob && blob.size <= limite) return blob;
    }
    throw new Error('No pudimos ajustar el tamaño de la foto. Prueba con una más pequeña.');
  } finally { URL.revokeObjectURL(url); }
}
