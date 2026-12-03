import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Alerta from '../../components/Alerta.jsx';
import Icono from '../../components/Icono.jsx';
import { Barras, Cifra, ColumnasApiladas, Linea } from '../../components/graficos/Graficos.jsx';
import { formatearNumero } from '../../services/formato.js';
import { useDatosAdmin } from './useDatosAdmin.js';
import './PanelesAdministrador.css';

const PERIODOS = [[30, '30 días'], [90, '90 días'], [365, '12 meses']];
// Mismos colores que en los reportes del profesional para las reservas (la misma cosa, el mismo color). Las cuentas
// usan el azul y el naranjo de la paleta validada. Desde el 02-12-2026 los colores son tokens (--serie-*) con su versión
// para el tema oscuro, validada contra esa superficie.
const SERIES_CUENTAS = [
  { clave: 'usuario', nombre: 'Usuarios', color: 'var(--serie-azul)' },
  { clave: 'profesional', nombre: 'Profesionales', color: 'var(--serie-naranjo)' },
];
const SERIES_RESERVAS = [
  { clave: 'confirmada', nombre: 'Confirmadas', color: 'var(--serie-verde)' },
  { clave: 'pendiente', nombre: 'Por confirmar', color: 'var(--serie-naranjo)' },
  { clave: 'cancelada', nombre: 'Canceladas', color: 'var(--serie-rosa)' },
];
// Opiniones del asistente (revisión del PO del 02-12-2026): útil y no útil; las preguntas, por asistente.
const SERIES_OPINIONES = [
  { clave: 'utiles', nombre: 'Útiles', color: 'var(--serie-azul)' },
  { clave: 'noUtiles', nombre: 'No útiles', color: 'var(--serie-naranjo)' },
];
const SERIES_ASISTENTES = [
  { clave: 'usuario', nombre: 'Usuario', color: 'var(--serie-azul)' },
  { clave: 'profesional', nombre: 'Profesional', color: 'var(--serie-naranjo)' },
  { clave: 'administrador', nombre: 'Administrador', color: 'var(--serie-violeta)' },
];
const ESTRELLAS = [5, 4, 3, 2, 1];
const FUNCIONES = [
  ['asistente', 'Asistente IA'], ['comidas', 'Registro de comidas'], ['reservas', 'Reservas de horas'], ['agua', 'Registro de agua'],
  ['favoritos', 'Favoritos'], ['planes', 'Planes personalizados'],
];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const corta = (fecha) => `${Number(fecha.slice(8))} ${MESES[Number(fecha.slice(5, 7)) - 1]}`;
const larga = (fecha) => `${Number(fecha.slice(8))} de ${MESES_LARGOS[Number(fecha.slice(5, 7)) - 1]} de ${fecha.slice(0, 4)}`;
const porcentaje = (parte, total) => (total ? `${Math.round((parte / total) * 100)} %` : '—');
const decimal = (valor) => valor.toLocaleString('es-CL', { maximumFractionDigits: 1 });
// Días para verificar: bajo un día se dice así, en vez de «0 días».
const textoDias = (valor) => (valor < 1 ? 'menos de un día' : `${decimal(valor)} ${valor === 1 ? 'día' : 'días'}`);

// Cómo se nombra cada grupo del gráfico: semanas (por su lunes) o meses.
function nombresDeGrupo(agrupacion) {
  if (agrupacion === 'mes') {
    const mes = (grupo) => `${MESES[Number(grupo.clave.slice(5)) - 1]} ${grupo.clave.slice(2, 4)}`;
    return { etiqueta: mes, titulo: (grupo) => `${MESES_LARGOS[Number(grupo.clave.slice(5)) - 1]} de ${grupo.clave.slice(0, 4)}`, encabezado: 'Mes' };
  }
  return { etiqueta: (grupo) => corta(grupo.desde), titulo: (grupo) => `Semana del ${corta(grupo.desde)}`, encabezado: 'Semana' };
}

// CSV del reporte para abrir en una planilla (separado por punto y coma, como lo espera Excel en español).
function descargarCsv(datos) {
  const filas = [['Sección', 'Indicador', 'Valor']];
  const agregar = (seccion, indicador, valor) => filas.push([seccion, indicador, valor ?? '']);
  const { crecimiento, oferta, demanda, calidad, uso, periodo } = datos;
  agregar('Período', 'Desde', periodo.desde);
  agregar('Período', 'Hasta', periodo.hasta);
  agregar('Crecimiento', 'Cuentas nuevas', crecimiento.nuevas);
  agregar('Crecimiento', 'Cuentas nuevas del período anterior', crecimiento.nuevasAnterior);
  agregar('Crecimiento', 'Profesionales nuevos', crecimiento.profesionalesNuevos);
  for (const grupo of crecimiento.grupos) agregar('Crecimiento', `Cuentas desde el ${grupo.desde} (usuarios / profesionales)`, `${grupo.usuario} / ${grupo.profesional}`);
  agregar('Demanda', 'Reservas', demanda.reservas);
  agregar('Demanda', 'Reservas del período anterior', demanda.reservasAnterior);
  agregar('Demanda', 'Tasa de cancelación (%)', demanda.tasaCancelacion);
  agregar('Demanda', 'Profesionales verificados con reservas', `${demanda.profesionalesConReservas} de ${demanda.verificados}`);
  for (const fila of demanda.porEspecialidad) agregar('Demanda', `Reservas de ${fila.etiqueta}`, fila.valor);
  for (const [clave, nombre] of [['sinSolicitud', 'Sin solicitud'], ['pendiente', 'Pendientes'], ['verificado', 'Verificados'], ['rechazado', 'Rechazados']]) {
    agregar('Oferta', `Profesionales: ${nombre}`, oferta.embudo[clave]);
  }
  for (const fila of oferta.porEspecialidad) agregar('Oferta', `Verificados en ${fila.etiqueta}`, fila.valor);
  for (const fila of oferta.porComuna) agregar('Oferta', `Verificados en la comuna ${fila.etiqueta}`, fila.valor);
  agregar('Oferta', 'Días para verificar (promedio)', oferta.verificacion.promedio);
  agregar('Calidad', 'Reseñas', calidad.resenas);
  agregar('Calidad', 'Calificación promedio', calidad.promedio);
  for (const puntaje of [5, 4, 3, 2, 1]) agregar('Calidad', `Reseñas de ${puntaje} estrellas`, calidad.distribucion[puntaje]);
  for (const [clave, nombre] of FUNCIONES) agregar('Uso', `Personas que usaron ${nombre}`, uso[clave]);
  if (datos.gimnasios) {
    agregar('Gimnasios', 'Gimnasios activos', datos.gimnasios.activos);
    agregar('Gimnasios', 'Calificación promedio en Google', datos.gimnasios.promedioGoogle);
    agregar('Gimnasios', 'Reseñas en FitSearch', datos.gimnasios.resenas);
    for (const fila of datos.gimnasios.porComuna) agregar('Gimnasios', `Gimnasios en ${fila.etiqueta}`, fila.valor);
  }
  const texto = filas.map((fila) => fila.map((valor) => `"${String(valor).replaceAll('"', '""')}"`).join(';')).join('\r\n');
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([`\uFEFF${texto}`], { type: 'text/csv;charset=utf-8' }));
  enlace.download = `reporte-fitsearch-${periodo.desde}-al-${periodo.hasta}.csv`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

// Reportes del administrador (11-11-2026): análisis de un período frente al anterior, por áreas (crecimiento, demanda,
// oferta, calidad y uso). Lo del día a día está en el Dashboard; aquí no se repite.
export default function ReportesAdministrador() {
  const [dias, setDias] = useState(30);
  const { datos, error, actualizando, reintentar } = useDatosAdmin(`/administrador/reportes?dias=${dias}`);
  const nombres = datos && nombresDeGrupo(datos.periodo.agrupacion);
  const deltaDe = (actual, anterior) => actual - anterior;

  return (
    <div className="admin-pantalla">
      <header className="admin-pantalla__cabecera">
        <div>
          <h1>Reportes</h1>
          <p>{datos
            ? `Del ${larga(datos.periodo.desde)} al ${larga(datos.periodo.hasta)}, comparado con los ${datos.periodo.dias === 365 ? '12 meses' : `${datos.periodo.dias} días`} anteriores.`
            : 'Cómo crece y se usa FitSearch en el período que elijas.'}</p>
        </div>
        <div className="admin-pantalla__herramientas">
          <div className="segmentos" role="group" aria-label="Período del reporte">
            {PERIODOS.map(([valor, nombre]) => (
              <button key={valor} type="button" className="segmentos__opcion" aria-pressed={dias === valor} onClick={() => setDias(valor)}>{nombre}</button>
            ))}
          </div>
          <button type="button" className="boton boton--secundario boton--compacto" disabled={!datos} onClick={() => descargarCsv(datos)}>
            <Icono nombre="descargar" tamano={18} /> Descargar CSV
          </button>
        </div>
      </header>

      {error && !datos ? (
        <div className="admin-pantalla__estado">
          <Alerta>{error}</Alerta>
          <button type="button" className="boton boton--secundario boton--compacto" onClick={reintentar}>Reintentar</button>
        </div>
      ) : !datos ? (
        <p className="texto-secundario" role="status">Cargando reportes…</p>
      ) : (
        <div className={`admin-reportes${actualizando ? ' admin-reportes--actualizando' : ''}`} aria-busy={actualizando}>
          {error && <Alerta>{error}</Alerta>}

          <section className="admin-panel" aria-labelledby="titulo-crecimiento">
            <h2 id="titulo-crecimiento">Crecimiento</h2>
            <dl className="cifras">
              <Cifra etiqueta="Cuentas nuevas" valor={formatearNumero(datos.crecimiento.nuevas)} delta={deltaDe(datos.crecimiento.nuevas, datos.crecimiento.nuevasAnterior)} />
              <Cifra etiqueta="Profesionales nuevos" valor={formatearNumero(datos.crecimiento.profesionalesNuevos)}
                detalle={`${porcentaje(datos.crecimiento.profesionalesNuevos, datos.crecimiento.nuevas)} de las cuentas nuevas`} />
              <Cifra etiqueta="Usuarios activos" valor={formatearNumero(datos.crecimiento.usuariosActivos)} detalle="Total actual" />
              <Cifra etiqueta="Cuentas desactivadas" valor={formatearNumero(datos.crecimiento.inactivas)} detalle="Total actual" />
            </dl>
            <div className="admin-reportes__grilla">
              <div>
                <h3 className="admin-panel__subtitulo">Cuentas nuevas por {datos.periodo.agrupacion === 'mes' ? 'mes' : 'semana'} y tipo</h3>
                <ColumnasApiladas grupos={datos.crecimiento.grupos} series={SERIES_CUENTAS} unidad={['cuenta nueva', 'cuentas nuevas']}
                  etiqueta={nombres.etiqueta} titulo={nombres.titulo} tituloTabla="Cuentas nuevas por período y tipo de cuenta"
                  filaTabla={{ encabezado: nombres.encabezado, texto: (grupo) => `Del ${corta(grupo.desde)} al ${corta(grupo.hasta)}` }} />
              </div>
              {/* Revisión del PO del 02-12-2026: cuántas cuentas suma la plataforma al cerrar cada semana o mes. */}
              {datos.crecimiento.acumulado && (
                <div>
                  <h3 className="admin-panel__subtitulo">Total de cuentas de usuario y profesional</h3>
                  <Linea nombre="Cuentas" unidad={['cuenta', 'cuentas']} tituloTabla="Total de cuentas al cierre de cada período" encabezado={nombres.encabezado}
                    puntos={datos.crecimiento.acumulado.map((grupo) => ({ clave: grupo.clave, etiqueta: nombres.etiqueta(grupo), titulo: nombres.titulo(grupo), actual: grupo.actual, valor: grupo.total }))} />
                </div>
              )}
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="titulo-demanda">
            <h2 id="titulo-demanda">Demanda: reservas de horas</h2>
            <dl className="cifras">
              <Cifra etiqueta="Reservas" valor={formatearNumero(datos.demanda.reservas)} delta={deltaDe(datos.demanda.reservas, datos.demanda.reservasAnterior)} />
              <Cifra etiqueta="Cancelación" valor={datos.demanda.tasaCancelacion === null ? '—' : `${datos.demanda.tasaCancelacion} %`}
                detalle={`${datos.demanda.canceladas} de ${datos.demanda.reservas} reservas`} />
              <Cifra etiqueta="Profesionales con reservas" valor={porcentaje(datos.demanda.profesionalesConReservas, datos.demanda.verificados)}
                detalle={`${datos.demanda.profesionalesConReservas} de ${datos.demanda.verificados} verificados`} />
              <Cifra etiqueta="Reservas por profesional" valor={datos.demanda.verificados ? decimal(datos.demanda.reservas / datos.demanda.verificados) : '—'}
                detalle="Promedio entre los verificados" />
            </dl>
            <div className="admin-reportes__grilla">
              <div>
                <h3 className="admin-panel__subtitulo">Reservas por {datos.periodo.agrupacion === 'mes' ? 'mes' : 'semana'} y estado</h3>
                {datos.demanda.reservas ? (
                  <ColumnasApiladas grupos={datos.demanda.grupos} series={SERIES_RESERVAS} unidad={['reserva', 'reservas']}
                    etiqueta={nombres.etiqueta} titulo={nombres.titulo} tituloTabla="Reservas por período y estado"
                    filaTabla={{ encabezado: nombres.encabezado, texto: (grupo) => `Del ${corta(grupo.desde)} al ${corta(grupo.hasta)}` }} />
                ) : <p className="texto-secundario">No hubo reservas en este período.</p>}
              </div>
              <div>
                <h3 className="admin-panel__subtitulo">Especialidades más reservadas</h3>
                {datos.demanda.porEspecialidad.length
                  ? <Barras etiquetaLector="Reservas por especialidad" filas={datos.demanda.porEspecialidad} />
                  : <p className="texto-secundario">Sin reservas en el período.</p>}
              </div>
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="titulo-oferta">
            <h2 id="titulo-oferta">Oferta: profesionales</h2>
            <div className="admin-reportes__grilla admin-reportes__grilla--tres">
              <div>
                <h3 className="admin-panel__subtitulo">Estado de verificación</h3>
                <Barras etiquetaLector="Profesionales según su estado de verificación" filas={[
                  { etiqueta: 'Verificados', valor: datos.oferta.embudo.verificado },
                  { etiqueta: 'Pendientes', valor: datos.oferta.embudo.pendiente },
                  { etiqueta: 'Sin solicitud', valor: datos.oferta.embudo.sinSolicitud },
                  { etiqueta: 'Rechazados', valor: datos.oferta.embudo.rechazado },
                ]} />
                <p className="admin-panel__nota">
                  {datos.oferta.verificacion.aprobadas
                    ? `Verificar tomó ${textoDias(datos.oferta.verificacion.promedio)} en promedio (mediana: ${textoDias(datos.oferta.verificacion.mediana)}) en ${datos.oferta.verificacion.aprobadas} ${datos.oferta.verificacion.aprobadas === 1 ? 'aprobación' : 'aprobaciones'} del período.`
                    : 'No hubo aprobaciones en el período.'}
                </p>
              </div>
              <div>
                <h3 className="admin-panel__subtitulo">Verificados por especialidad</h3>
                {datos.oferta.porEspecialidad.length
                  ? <Barras etiquetaLector="Profesionales verificados por especialidad" filas={datos.oferta.porEspecialidad} />
                  : <p className="texto-secundario">Aún no hay profesionales verificados.</p>}
              </div>
              <div>
                <h3 className="admin-panel__subtitulo">Verificados por comuna</h3>
                {datos.oferta.porComuna.length
                  ? <Barras etiquetaLector="Profesionales verificados por comuna" filas={datos.oferta.porComuna} />
                  : <p className="texto-secundario">Aún no hay profesionales verificados.</p>}
              </div>
            </div>
          </section>

          <div className="admin-reportes__grilla">
            <section className="admin-panel" aria-labelledby="titulo-calidad">
              <h2 id="titulo-calidad">Calidad: reseñas</h2>
              <p className="admin-calidad">
                <strong className="cifra">{datos.calidad.promedio === null ? '—' : decimal(datos.calidad.promedio)}</strong>
                <span>
                  de 5 estrellas en promedio
                  <small>{datos.calidad.resenas} {datos.calidad.resenas === 1 ? 'reseña' : 'reseñas'} · {porcentaje(datos.calidad.conCita, datos.calidad.resenas)} con cita verificada</small>
                </span>
              </p>
              <Barras etiquetaLector="Reseñas por cantidad de estrellas"
                filas={ESTRELLAS.map((p) => ({ etiqueta: `${p} ${p === 1 ? 'estrella' : 'estrellas'}`, valor: datos.calidad.distribucion[p] }))} />
            </section>
            <section className="admin-panel" aria-labelledby="titulo-uso">
              <h2 id="titulo-uso">Uso de las funciones</h2>
              <p className="admin-panel__nota">Personas que usaron cada función en el período, sobre {formatearNumero(datos.uso.usuariosActivos)} usuarios activos.</p>
              <Barras etiquetaLector="Personas que usaron cada función" formato={(valor) => formatearNumero(valor)}
                filas={FUNCIONES.map(([clave, nombre]) => ({ etiqueta: nombre, valor: datos.uso[clave], detalle: `(${porcentaje(datos.uso[clave], datos.uso.usuariosActivos)})` }))} />
            </section>
          </div>

          {datos.gimnasios && <Gimnasios gimnasios={datos.gimnasios} />}
          <OpinionesAsistente dias={dias} />
        </div>
      )}
    </div>
  );
}

// Revisión del PO del 02-12-2026: el directorio de gimnasios (comuna, tipo y calificación en Google) y las reseñas que
// las personas les dejaron en FitSearch durante el período.
function Gimnasios({ gimnasios: g }) {
  return (
    <section className="admin-panel" aria-labelledby="titulo-gimnasios">
      <h2 id="titulo-gimnasios">Gimnasios</h2>
      <dl className="cifras">
        <Cifra etiqueta="Gimnasios activos" valor={formatearNumero(g.activos)} detalle="Total actual" />
        <Cifra etiqueta="Promedio en Google" valor={g.promedioGoogle === null ? '—' : `${decimal(g.promedioGoogle)} ★`}
          detalle={`${g.conCalificacion} con calificación · ${formatearNumero(g.resenasGoogle)} reseñas en Google`} />
        <Cifra etiqueta="Reseñas en FitSearch" valor={formatearNumero(g.resenas)} detalle="En el período" />
        <Cifra etiqueta="Promedio en FitSearch" valor={g.promedio === null ? '—' : `${decimal(g.promedio)} ★`} detalle="Reseñas del período" />
      </dl>
      <div className="admin-reportes__grilla admin-reportes__grilla--tres">
        <div>
          <h3 className="admin-panel__subtitulo">Por comuna</h3>
          {g.porComuna.length ? <Barras etiquetaLector="Gimnasios por comuna" filas={g.porComuna} /> : <p className="texto-secundario">Sin gimnasios activos.</p>}
        </div>
        <div>
          <h3 className="admin-panel__subtitulo">Por tipo</h3>
          {g.porTipo.length ? <Barras etiquetaLector="Gimnasios por tipo" filas={g.porTipo} /> : <p className="texto-secundario">Sin gimnasios activos.</p>}
        </div>
        <div>
          <h3 className="admin-panel__subtitulo">Reseñas en FitSearch por estrellas</h3>
          {g.resenas
            ? <Barras etiquetaLector="Reseñas de gimnasios por estrellas" filas={ESTRELLAS.map((p) => ({ etiqueta: `${p} ${p === 1 ? 'estrella' : 'estrellas'}`, valor: g.distribucion[p] }))} />
            : <p className="texto-secundario">No hubo reseñas de gimnasios en el período.</p>}
        </div>
      </div>
    </section>
  );
}

const ESPACIOS = { usuario: 'Asistente del usuario', profesional: 'Asistente del profesional', administrador: 'Asistente del administrador' };
const fechaHora = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Santiago' });
const porcentajeTexto = (valor) => (valor === null || valor === undefined ? '—' : `${valor} %`);

// Revisión del PO del 02-12-2026: todo lo que las personas dijeron con «¿Te sirvió?» en los tres asistentes, para saber si
// el asistente mejora: el porcentaje útil por semana, por asistente, por tipo de respuesta y por motivo, y las últimas
// respuestas que no sirvieron con su pregunta, sin el nombre de quien la hizo. El asistente lleva aquí con
// «llévame a las opiniones del asistente» (#opiniones-asistente).
function OpinionesAsistente({ dias }) {
  const { datos, error, reintentar } = useDatosAdmin(`/administrador/asistente?dias=${dias}`);
  const { hash } = useLocation();
  const listo = Boolean(datos);
  useEffect(() => {
    if (hash === '#opiniones-asistente' && listo) document.getElementById('opiniones-asistente')?.scrollIntoView?.({ block: 'start' });
  }, [hash, listo]);
  const nombres = datos && nombresDeGrupo(datos.periodo.agrupacion);
  const conActual = (grupos) => grupos.map((grupo) => ({ ...grupo, actual: grupo.hasta >= datos.periodo.hasta }));
  const tipos = new Map((datos?.porTipo ?? []).map(({ tipo, etiqueta }) => [tipo, etiqueta]));
  const filaTabla = nombres && { encabezado: nombres.encabezado, texto: (grupo) => `Del ${corta(grupo.desde)} al ${corta(grupo.hasta)}` };
  return (
    <section id="opiniones-asistente" className="admin-panel admin-opiniones" aria-labelledby="titulo-opiniones">
      <div>
        <h2 id="titulo-opiniones">Opiniones del asistente</h2>
        <p className="admin-panel__nota">Lo que las personas marcaron con «¿Te sirvió?» en los asistentes del usuario, del profesional y del administrador.
          Las respuestas que no sirvieron se muestran sin el nombre de quien preguntó ni sus datos personales (edad, peso, estatura o contacto).</p>
      </div>
      {error && !datos ? (
        <div className="admin-pantalla__estado">
          <Alerta>{error}</Alerta>
          <button type="button" className="boton boton--secundario boton--compacto" onClick={reintentar}>Reintentar</button>
        </div>
      ) : !datos ? (
        <p className="texto-secundario" role="status">Cargando opiniones…</p>
      ) : (
        <>
          <dl className="cifras">
            <Cifra etiqueta="Respuestas útiles" valor={porcentajeTexto(datos.resumen.porcentajeUtil)}
              detalle={`${formatearNumero(datos.resumen.utiles)} de ${formatearNumero(datos.resumen.valoradas)} valoradas`} />
            <Cifra etiqueta="No útiles" valor={formatearNumero(datos.resumen.noUtiles)} detalle="En el período" />
            <Cifra etiqueta="Respuestas valoradas" valor={porcentajeTexto(datos.resumen.tasaValoracion)} detalle={`de ${formatearNumero(datos.resumen.respuestas)} respuestas`} />
            <Cifra etiqueta="Preguntas a los asistentes" valor={formatearNumero(datos.usoPorGrupo.reduce((suma, g) => suma + g.usuario + g.profesional + g.administrador, 0))} detalle="En el período" />
          </dl>
          <div className="admin-reportes__grilla">
            <div>
              <h3 className="admin-panel__subtitulo">Valoraciones por {datos.periodo.agrupacion === 'mes' ? 'mes' : 'semana'}</h3>
              {datos.resumen.valoradas
                ? <ColumnasApiladas grupos={conActual(datos.porGrupo)} series={SERIES_OPINIONES} unidad={['valoración', 'valoraciones']} mostrarTotal
                  etiqueta={nombres.etiqueta} titulo={nombres.titulo} tituloTabla="Respuestas útiles y no útiles por período" filaTabla={filaTabla} />
                : <p className="texto-secundario">Nadie valoró respuestas en este período.</p>}
            </div>
            <div>
              <h3 className="admin-panel__subtitulo">Preguntas a cada asistente</h3>
              <ColumnasApiladas grupos={conActual(datos.usoPorGrupo)} series={SERIES_ASISTENTES} unidad={['pregunta', 'preguntas']} mostrarTotal
                etiqueta={nombres.etiqueta} titulo={nombres.titulo} tituloTabla="Preguntas a cada asistente por período" filaTabla={filaTabla} />
            </div>
          </div>
          <div className="admin-reportes__grilla admin-reportes__grilla--tres">
            <div>
              <h3 className="admin-panel__subtitulo">Útiles por asistente</h3>
              {/* Solo los asistentes con valoraciones: sin ellas no hay porcentaje que mostrar. */}
              {datos.porEspacio.some((e) => e.valoradas > 0)
                ? <Barras etiquetaLector="Porcentaje de respuestas útiles por asistente" formato={porcentajeTexto}
                  filas={datos.porEspacio.filter((e) => e.valoradas > 0).map((e) => ({ etiqueta: e.etiqueta.replace('Asistente del ', 'Del '), valor: e.porcentajeUtil, detalle: `(${e.valoradas})` }))} />
                : <p className="texto-secundario">Sin valoraciones en el período.</p>}
            </div>
            <div>
              <h3 className="admin-panel__subtitulo">Útiles por tipo de respuesta</h3>
              {datos.porTipo.length
                ? <Barras etiquetaLector="Porcentaje de respuestas útiles por tipo" formato={porcentajeTexto}
                  filas={datos.porTipo.map((t) => ({ etiqueta: t.etiqueta, valor: t.porcentajeUtil ?? 0, detalle: `(${t.valoradas})` }))} />
                : <p className="texto-secundario">Sin valoraciones en el período.</p>}
            </div>
            <div>
              <h3 className="admin-panel__subtitulo">Por qué no sirvieron</h3>
              {datos.porMotivo.length
                ? <Barras etiquetaLector="Motivos de las respuestas no útiles" filas={datos.porMotivo.map((m) => ({ etiqueta: m.etiqueta, valor: m.cantidad }))} />
                : <p className="texto-secundario">Ninguna respuesta se marcó como no útil.</p>}
            </div>
          </div>
          <div className="admin-opiniones__lista">
            <h3 className="admin-panel__subtitulo">Últimas respuestas que no sirvieron</h3>
            {datos.noUtiles.length ? (
              <ul>
                {datos.noUtiles.map((m) => (
                  <li key={m.id} className="admin-opinion">
                    <p className="admin-opinion__cabecera">
                      <span>{ESPACIOS[m.espacio] ?? 'Asistente'}</span>
                      <span>{tipos.get(m.tipo) ?? 'Conversación general'}</span>
                      <time dateTime={m.fecha}>{fechaHora.format(new Date(m.fecha))}</time>
                    </p>
                    <dl>
                      {m.pregunta && <><dt>Pregunta</dt><dd>{m.pregunta}</dd></>}
                      <dt>Respuesta</dt><dd>{m.respuesta}</dd>
                      <dt>Motivo</dt><dd>{m.motivo ?? 'No indicó un motivo'}</dd>
                      {m.comentario && <><dt>Comentario</dt><dd>«{m.comentario}»</dd></>}
                    </dl>
                  </li>
                ))}
              </ul>
            ) : <p className="texto-secundario">No hay respuestas marcadas como no útiles en este período.</p>}
          </div>
        </>
      )}
    </section>
  );
}
