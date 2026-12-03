// Datos del dashboard y los reportes del administrador (11-11-2026). Se traen filas mínimas de un rango de fechas y el
// servicio las agrupa por día de Chile (la base guarda las fechas y horas en UTC).
const prisma = require('./prisma');

const rango = (desde, hasta) => ({ gte: desde, lt: hasta });
// Columnas de tipo DATE (el día ya viene cortado): se comparan con fechas 'AAAA-MM-DD'.
const entreDias = (desde, hasta) => ({ gte: new Date(`${desde}T00:00:00Z`), lte: new Date(`${hasta}T00:00:00Z`) });
const profesionalVigente = { usuario: { rol: { nombre: 'profesional' }, eliminadoEn: null } };

const cuentas = (desde, hasta) => prisma.usuario.findMany({
  where: { fechaRegistro: rango(desde, hasta) }, select: { fechaRegistro: true, rol: { select: { nombre: true } } },
});

// La foto de cada cuenta se pide aparte, solo su clave (revisión del PR 62; models/foto.model.js).
const ultimasCuentas = (limite) => prisma.usuario.findMany({
  where: { eliminadoEn: null },
  select: { id: true, nombre: true, activo: true, fechaRegistro: true, rol: { select: { nombre: true } } },
  orderBy: [{ fechaRegistro: 'desc' }, { id: 'desc' }], take: limite,
});

const reservas = (desde, hasta) => prisma.reserva.findMany({
  where: { fechaCreacion: rango(desde, hasta) },
  select: { fechaCreacion: true, estado: true, usuarioId: true, disponibilidad: { select: { profesionalId: true, profesional: { select: { especialidad: true } } } } },
});

const resenas = (desde, hasta) => prisma.resena.findMany({
  where: { fechaCreacion: rango(desde, hasta) }, select: { fechaCreacion: true, puntaje: true, reservaId: true },
});

// Preguntas que las personas le hacen al asistente (no se cuentan las respuestas).
const preguntasAsistente = (desde, hasta) => prisma.mensaje.findMany({
  where: { remitente: 'usuario', fecha: rango(desde, hasta) }, select: { fecha: true, conversacion: { select: { usuarioId: true } } },
});

// Valoraciones de las respuestas del asistente (SC-47), según la fecha de la respuesta: cuántas útiles y cuántas no.
const valoracionesAsistente = (desde, hasta) => prisma.mensaje.groupBy({
  by: ['valoracion'], where: { remitente: 'asistente', valoracion: { not: null }, fecha: rango(desde, hasta) }, _count: { _all: true },
});

// Todas las fichas profesionales vigentes: son pocas y de aquí salen el embudo, la cola y las distribuciones.
const profesionales = () => prisma.profesional.findMany({
  where: profesionalVigente,
  select: {
    id: true, especialidad: true, comuna: true, verificado: true, estadoVerificacion: true, historialVerificacion: true,
    usuario: { select: { id: true, nombre: true, activo: true } }, _count: { select: { documentos: true } },
  },
});

// Personas distintas que usaron cada función en el período.
async function personasPorFuncion(desde, hasta, diaDesde, diaHasta) {
  const distintas = (consulta) => consulta.then((filas) => filas.length);
  const [asistente, comidas, agua, reservasHechas, favoritos, planes] = await Promise.all([
    distintas(prisma.conversacion.findMany({
      where: { mensajes: { some: { remitente: 'usuario', fecha: rango(desde, hasta) } } }, select: { usuarioId: true }, distinct: ['usuarioId'],
    })),
    distintas(prisma.registroComida.groupBy({ by: ['usuarioId'], where: { fecha: entreDias(diaDesde, diaHasta) } })),
    distintas(prisma.registroAgua.groupBy({ by: ['usuarioId'], where: { fecha: entreDias(diaDesde, diaHasta) } })),
    distintas(prisma.reserva.groupBy({ by: ['usuarioId'], where: { fechaCreacion: rango(desde, hasta) } })),
    distintas(prisma.favorito.groupBy({ by: ['usuarioId'], where: { fechaCreacion: rango(desde, hasta) } })),
    distintas(prisma.planPersonalizado.groupBy({ by: ['usuarioId'], where: { fechaCreacion: rango(desde, hasta) } })),
  ]);
  return { asistente, comidas, agua, reservas: reservasHechas, favoritos, planes };
}

async function plataforma() {
  // Desde el 30-11-2026 (SC-50) el directorio es solo de gimnasios: se cuentan los activos.
  const [usuariosActivos, usuariosInactivos, profesionalesActivos, gimnasios] = await Promise.all([
    prisma.usuario.count({ where: { rol: { nombre: 'usuario' }, activo: true } }),
    prisma.usuario.count({ where: { activo: false, eliminadoEn: null } }),
    prisma.usuario.count({ where: { rol: { nombre: 'profesional' }, activo: true } }),
    prisma.establecimiento.count({ where: { activo: true } }),
  ]);
  return { usuariosActivos, usuariosInactivos, profesionalesActivos, gimnasios };
}

// Revisión del PO del 02-12-2026: cuentas de usuario y de profesional registradas antes de una fecha (para el total
// acumulado de los reportes) y los gimnasios con su calificación en Google y sus reseñas de FitSearch del período.
const cuentasAntesDe = (fecha) => prisma.usuario.count({ where: { fechaRegistro: { lt: fecha }, rol: { nombre: { in: ['usuario', 'profesional'] } } } });
async function gimnasios(desde, hasta) {
  const [activos, resenas] = await Promise.all([
    prisma.establecimiento.findMany({ where: { activo: true }, select: { comuna: true, tipo: true, calificacionGoogle: true, resenasGoogle: true } }),
    prisma.resenaGimnasio.findMany({ where: { fechaCreacion: rango(desde, hasta) }, select: { puntaje: true } }),
  ]);
  return { activos, resenas };
}

const verificacionesPendientes = () => prisma.profesional.count({ where: { ...profesionalVigente, estadoVerificacion: 'pendiente' } });

module.exports = {
  cuentas, ultimasCuentas, reservas, resenas, preguntasAsistente, valoracionesAsistente, profesionales, personasPorFuncion, plataforma, verificacionesPendientes,
  cuentasAntesDe, gimnasios,
};
