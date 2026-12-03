import { Link } from 'react-router-dom';
import { Barras, Cifra, ColumnasApiladas, Linea } from '../graficos/Graficos.jsx';
import { formatearNumero } from '../../services/formato.js';
import './GraficosRespuesta.css';

// Gráficos del asistente del administrador (revisión del PO del 02-12-2026): bajo el comentario, las cifras y los
// gráficos que FitSearch calculó al responder (una foto de ese momento). Cada entidad lleva siempre el mismo color, el
// de los Reportes; los colores vienen de los tokens --serie-*, con su versión para el tema oscuro.
// El mismo día, también el asistente del profesional: su actividad (citas por estado, clientes nuevos, reseñas, días y
// horas), con enlaces a su propio espacio.
const COLORES = {
  cuentas: 'var(--serie-azul)', reservas: 'var(--serie-naranjo)', resenas: 'var(--serie-verde)',
  usuario: 'var(--serie-azul)', profesional: 'var(--serie-naranjo)', administrador: 'var(--serie-violeta)',
  confirmada: 'var(--serie-verde)', pendiente: 'var(--serie-naranjo)', cancelada: 'var(--serie-rosa)',
  utiles: 'var(--serie-azul)', noUtiles: 'var(--serie-naranjo)',
  realizadas: 'var(--serie-verde)', confirmadas: 'var(--serie-azul)', pendientes: 'var(--serie-naranjo)', sinConfirmar: 'var(--serie-violeta)',
  canceladas: 'var(--serie-rosa)', nuevos: 'var(--serie-azul)',
};
const ENLACES = {
  administrador: {
    asistente: ['/admin/reportes#opiniones-asistente', 'Ver opiniones del asistente'],
    profesionales: ['/admin/verificaciones', 'Ir a Verificaciones'],
    gimnasios: ['/admin/contenido?catalogo=establecimientos', 'Ir a los gimnasios'],
    semana: ['/admin/dashboard', 'Ir a Inicio'],
    otro: ['/admin/reportes', 'Ver todos los reportes'],
  },
  profesional: {
    reservas: ['/profesional/agenda?vista=reservas', 'Ir a mis reservas'],
    clientes: ['/profesional/clientes', 'Ir a Clientes'],
    horarios: ['/profesional/agenda', 'Ir a mi agenda'],
    otro: ['/profesional/reportes', 'Ver mis reportes'],
  },
};
const etiquetaDe = (grupo) => grupo.etiqueta;
const tituloDe = (grupo) => grupo.titulo;

function Grafico({ grafico }) {
  if (grafico.tipo === 'columnas') {
    return (
      <ColumnasApiladas grupos={grafico.grupos} series={grafico.series.map((s) => ({ ...s, color: COLORES[s.clave] ?? 'var(--serie-azul)' }))}
        unidad={grafico.unidad} etiqueta={etiquetaDe} titulo={tituloDe} tituloTabla={grafico.titulo} filaTabla={{ encabezado: 'Período', texto: tituloDe }} />
    );
  }
  if (grafico.tipo === 'linea') {
    return <Linea puntos={grafico.puntos} nombre={grafico.nombre} unidad={grafico.unidad} tituloTabla={grafico.titulo} encabezado="Período" />;
  }
  if (grafico.tipo === 'barras') return <Barras etiquetaLector={grafico.titulo} filas={grafico.filas} />;
  return null;
}

export default function GraficosRespuesta({ graficos, espacio = 'administrador' }) {
  if (!graficos || !Array.isArray(graficos.graficos)) return null;
  const { tema, titulo, periodo, cifras = [] } = graficos;
  const referencia = tema === 'semana' && espacio === 'administrador' ? 'los 7 días anteriores' : 'los 30 días anteriores';
  const enlaces = ENLACES[espacio] ?? ENLACES.administrador;
  const [ruta, texto] = enlaces[tema] ?? enlaces.otro;
  return (
    <section className="graficos-ia" aria-label={titulo}>
      <header className="graficos-ia__cabecera">
        <h3>{titulo}</h3>
        {periodo && <p>{periodo}</p>}
      </header>
      {cifras.length > 0 && (
        <dl className="cifras graficos-ia__cifras">
          {cifras.map((c) => (
            <Cifra key={c.etiqueta} etiqueta={c.etiqueta} valor={typeof c.valor === 'number' ? formatearNumero(c.valor) : c.valor} detalle={c.detalle}
              delta={c.delta} subirEsBueno={c.subirEsBueno ?? true} comparacion={`vs. ${referencia}`} igual={`Igual que ${referencia}`} />
          ))}
        </dl>
      )}
      {graficos.graficos.map((grafico) => (
        <div key={grafico.titulo} className="graficos-ia__grafico">
          <h4>{grafico.titulo}</h4>
          <Grafico grafico={grafico} />
        </div>
      ))}
      <Link to={ruta} className="boton-texto graficos-ia__enlace">{texto}</Link>
    </section>
  );
}
