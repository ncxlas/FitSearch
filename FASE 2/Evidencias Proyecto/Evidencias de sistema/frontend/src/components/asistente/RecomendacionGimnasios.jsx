import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import reglas from '@shared/reglas.json';
import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { GIMNASIO, direccionCompleta } from '../establecimientos/gimnasio.js';
import { estadoHorario, useAhora } from '../establecimientos/horario.js';
import { CalificacionGoogle, EstadoHorario } from '../establecimientos/PiezasGimnasio.jsx';
import { solicitar } from '../../services/api.js';
import { formatearKm } from '../../services/formato.js';
import { obtenerUbicacion, ubicacionSiHayPermiso } from '../../services/ubicacion.js';
import './MejorasAsistente.css';

// Gimnasios reales que recomienda el asistente (revisión del PO del 01-12-2026), igual que los profesionales (SC-47):
// los más cercanos a la persona, los mejor evaluados en Google o los abiertos ahora. Salen de la base de datos
// (GET /api/establecimientos): la IA no los conoce ni los inventa. La ubicación se pide solo para «Más cerca» y no se
// guarda; si ya dio permiso antes, se usa sin volver a preguntar y la tarjeta parte por los más cercanos.
const { cantidad: CANTIDAD, distanciaCercaKm: CERCA_KM } = reglas.asistente.recomendacion;
// «Abiertos ahora» revisa los primeros de la lista (los más cercanos o los mejor evaluados) y muestra los que están
// abiertos en este momento, con la hora de Chile.
const REVISAR_ABIERTOS = reglas.profesionales.porPagina;
const CRITERIOS = [
  { valor: 'cercania', etiqueta: 'Más cerca' },
  { valor: 'calificacion', etiqueta: 'Mejor evaluados' },
  { valor: 'abiertos', etiqueta: 'Abiertos ahora' },
];

function GimnasioRecomendado({ gimnasio, destacado, ahora }) {
  const { id, nombre, tipo, distanciaKm, horario, calificacionGoogle, resenasGoogle } = gimnasio;
  const lugar = [direccionCompleta(gimnasio), distanciaKm != null && `a ${formatearKm(distanciaKm)}`].filter(Boolean).join(' · ');
  return (
    <li className={`profesional-ia gimnasio-ia${destacado ? ' profesional-ia--destacado' : ''}`}>
      <div className="profesional-ia__fila">
        <span className="profesional-ia__foto gimnasio-ia__icono" aria-hidden="true"><Icono nombre={GIMNASIO.icono} tamano={20} /></span>
        <div className="profesional-ia__datos">
          {destacado && <span className="profesional-ia__etiqueta">Mi primera opción</span>}
          <p className="profesional-ia__nombre"><Link to={`${GIMNASIO.ruta}/${id}`}>{nombre}</Link></p>
          <p className="profesional-ia__linea">
            <CalificacionGoogle calificacion={calificacionGoogle} resenas={resenasGoogle} />
            {tipo && <span className="gimnasio-ia__tipo">· {tipo}</span>}
          </p>
          <p className="profesional-ia__linea"><Icono nombre="pin" tamano={14} /> {lugar}</p>
          {horario
            ? <p className="profesional-ia__linea"><EstadoHorario horario={horario} ahora={ahora} /></p>
            : <p className="profesional-ia__linea"><Icono nombre="reloj" tamano={14} /> Horario sin informar</p>}
        </div>
      </div>
      <div className="profesional-ia__acciones">
        <Link to={`${GIMNASIO.ruta}/${id}`} className="boton boton--secundario boton--compacto">Ver ficha</Link>
        {/* «Cómo llegar» dentro de FitSearch: abre la ficha con la ruta trazada en su mapa (revisión del PO del 01-12-2026). */}
        <Link to={`${GIMNASIO.ruta}/${id}?ruta=1`} className="boton boton--principal boton--compacto">
          <Icono nombre="pin" tamano={16} /> Cómo llegar
        </Link>
      </div>
    </li>
  );
}

export default function RecomendacionGimnasios() {
  const ahora = useAhora();
  const [criterio, setCriterio] = useState(null);
  const [ubicacion, setUbicacion] = useState({ estado: 'sin', coords: null });
  const [resultado, setResultado] = useState(null);

  // Si la persona ya dio permiso de ubicación, se parte por los más cercanos; si no, por los mejor evaluados.
  useEffect(() => {
    let activo = true;
    ubicacionSiHayPermiso().then((coords) => {
      if (!activo) return;
      if (coords) setUbicacion({ estado: 'lista', coords });
      setCriterio((actual) => actual ?? (coords ? 'cercania' : 'calificacion'));
    }).catch(() => activo && setCriterio((actual) => actual ?? 'calificacion'));
    return () => { activo = false; };
  }, []);

  const coords = ubicacion.coords;
  const necesitaUbicacion = criterio === 'cercania' && !coords;
  let consulta = null;
  if (criterio && !necesitaUbicacion) {
    const porCercania = criterio === 'cercania' || (criterio === 'abiertos' && coords);
    const parametros = new URLSearchParams({
      limite: String(criterio === 'abiertos' ? REVISAR_ABIERTOS : CANTIDAD), orden: porCercania ? 'cercania' : 'calificacion',
    });
    if (coords) {
      parametros.set('lat', String(coords.lat));
      parametros.set('lng', String(coords.lng));
      if (porCercania) parametros.set('distanciaKm', String(CERCA_KM));
    }
    consulta = `/establecimientos?${parametros}`;
  }
  useEffect(() => {
    if (!consulta) return undefined;
    let activo = true;
    solicitar(consulta)
      .then(({ establecimientos }) => activo && setResultado({ consulta, establecimientos }))
      .catch((e) => activo && setResultado({ consulta, error: e.message }));
    return () => { activo = false; };
  }, [consulta]);
  const vigente = resultado?.consulta === consulta ? resultado : null;

  async function pedirUbicacion() {
    setUbicacion({ estado: 'pidiendo', coords: null });
    try {
      setUbicacion({ estado: 'lista', coords: await obtenerUbicacion() });
    } catch (e) {
      setUbicacion({ estado: e.motivo === 'denegada' ? 'denegada' : 'no-disponible', coords: null });
    }
  }
  function elegir(valor) {
    setCriterio(valor);
    if (valor === 'cercania' && !coords) pedirUbicacion();
  }

  const todos = vigente?.establecimientos ?? [];
  const lista = criterio === 'abiertos' ? todos.filter((g) => estadoHorario(g.horario, ahora)?.abierto).slice(0, CANTIDAD) : todos;

  let cuerpo;
  if (!criterio) {
    cuerpo = <p className="recomendacion-ia__estado" role="status">Buscando gimnasios…</p>;
  } else if (necesitaUbicacion) {
    const negada = ubicacion.estado === 'denegada' || ubicacion.estado === 'no-disponible';
    cuerpo = (
      <div className="recomendacion-ia__aviso" aria-live="polite">
        {negada ? (
          <>
            <p>{ubicacion.estado === 'denegada' ? 'Sin permiso para ver tu ubicación' : 'No pudimos obtener tu ubicación'}, no puedo buscar los más cercanos.</p>
            <div className="recomendacion-ia__botones">
              <button type="button" className="boton boton--principal boton--compacto" onClick={() => elegir('calificacion')}>Ver los mejor evaluados</button>
              <Link to={GIMNASIO.ruta} className="boton boton--secundario boton--compacto">Elegir mi comuna en Gimnasios</Link>
            </div>
          </>
        ) : (
          <>
            <p>Para mostrarte los gimnasios más cercanos necesito tu ubicación. Solo se usa para esta búsqueda y no se guarda.</p>
            <button type="button" className="boton boton--principal boton--compacto" disabled={ubicacion.estado === 'pidiendo'} onClick={pedirUbicacion}>
              <Icono nombre="pin" tamano={16} /> {ubicacion.estado === 'pidiendo' ? 'Buscando tu ubicación…' : 'Usar mi ubicación'}
            </button>
          </>
        )}
      </div>
    );
  } else if (!vigente) {
    cuerpo = <p className="recomendacion-ia__estado" role="status">Buscando gimnasios…</p>;
  } else if (vigente.error) {
    cuerpo = <Alerta>{vigente.error}</Alerta>;
  } else if (!lista.length) {
    let texto = 'Por ahora no hay gimnasios en FitSearch.';
    if (criterio === 'cercania') texto = `No encontré gimnasios a menos de ${CERCA_KM} km de ti.`;
    else if (criterio === 'abiertos') texto = coords ? 'Ninguno de los gimnasios cercanos está abierto en este momento.' : 'Ninguno de los gimnasios mejor evaluados está abierto en este momento.';
    cuerpo = (
      <div className="recomendacion-ia__aviso" aria-live="polite">
        <p>{texto} En Gimnasios puedes ver todos, con su horario y su ubicación.</p>
        <div className="recomendacion-ia__botones">
          <Link to={GIMNASIO.ruta} className="boton boton--principal boton--compacto">Ver todos los gimnasios</Link>
          {criterio !== 'calificacion' && (
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => elegir('calificacion')}>Ver los mejor evaluados</button>
          )}
        </div>
      </div>
    );
  } else {
    cuerpo = (
      <ul className="recomendacion-ia__lista" aria-label="Gimnasios recomendados">
        {lista.map((gimnasio, i) => <GimnasioRecomendado key={gimnasio.id} gimnasio={gimnasio} destacado={i === 0} ahora={ahora} />)}
      </ul>
    );
  }

  return (
    <section className="recomendacion-ia recomendacion-ia--gimnasios" aria-label="Recomendación: gimnasios">
      <div className="recomendacion-ia__cabecera">
        <span className="recomendacion-ia__icono" aria-hidden="true"><Icono nombre={GIMNASIO.icono} tamano={20} /></span>
        <p className="recomendacion-ia__texto">Te recomiendo revisar: <strong>Gimnasios cerca de ti</strong></p>
      </div>
      <div className="recomendacion-ia__chips" role="group" aria-label="Qué gimnasios ver primero">
        {CRITERIOS.map((c) => (
          <button key={c.valor} type="button" className="chip-filtro" aria-pressed={criterio === c.valor} onClick={() => elegir(c.valor)}>{c.etiqueta}</button>
        ))}
      </div>
      {cuerpo}
      {/* Con un aviso (sin ubicación o sin resultados), el aviso ya trae su propio enlace a Gimnasios. */}
      {lista.length > 0 && <Link to={GIMNASIO.ruta} className="recomendacion-ia__todos">Ver todos los gimnasios</Link>}
    </section>
  );
}
