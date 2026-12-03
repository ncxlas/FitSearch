import { Link } from 'react-router-dom';
import { etiquetaModalidad, formatearKm } from '../../services/formato.js';
import { Calificacion } from '../Calificacion.jsx';
import Icono from '../Icono.jsx';
import BotonFavorito from './BotonFavorito.jsx';
import { diaCorto } from '../agenda/semana.js';
import { precioCLP } from '../profesional/experiencia.js';
import './TarjetaProfesional.css';
import Avatar from '../Avatar.jsx';

// Ficha resumida de un profesional. "destacado" es la versión compacta del Inicio; "completa", la de favoritos; "fila",
// la del buscador junto al mapa (SC-27): horizontal, con «Ver en el mapa» y resaltada cuando su marcador lo está.
// Con la foto de perfil del profesional, o sus iniciales si no tiene (15-11-2026).

// Una agenda por lugar (SC-49, revisión del 28-11-2026): si el profesional atiende en varios lugares, la tarjeta muestra
// cada dirección con sus próximas horas. Cada hora abre la ficha con esa hora y ese lugar elegidos.
const nombreAgenda = (a) => (a.id ? [a.nombre, a.direccion].filter(Boolean).join(' · ') : a.direccion || 'Lugar principal');
function AgendasPorLugar({ profesional, desde }) {
  const { id, nombre, agendas } = profesional;
  const estado = desde ? { desde } : undefined;
  return (
    <div className="tarjeta-profesional__agendas">
      <p className="tarjeta-profesional__proxima"><Icono nombre="calendario" tamano={15} /> Atiende en {agendas.length} lugares, cada uno con su agenda</p>
      {agendas.map((a) => {
        const lugar = `${nombreAgenda(a)}${a.comuna ? `, ${a.comuna}` : ''}`;
        return (
          <div key={a.id ?? 'principal'} className="tarjeta-profesional__agenda">
            <p className="tarjeta-profesional__agenda-lugar"><Icono nombre="pin" tamano={14} /> <strong>{nombreAgenda(a)}</strong>{a.comuna && <span>{a.comuna}</span>}</p>
            {a.horas.length ? (
              <ul className="tarjeta-profesional__horarios" aria-label={`Horas disponibles con ${nombre} en ${lugar}`}>
                {a.horas.map((h) => (
                  <li key={h.id}>
                    <Link to={`/profesionales/${id}?hora=${h.id}&lugar=${a.id ?? 'principal'}`} state={estado} className="hora-rapida"
                      aria-label={`Reservar con ${nombre} en ${lugar} el ${diaCorto(h.fecha)} a las ${h.horaInicio}`}>
                      <span>{diaCorto(h.fecha).split(' ').slice(0, 2).join(' ')}</span><strong>{h.horaInicio}</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="tarjeta-profesional__sin-horas">Sin horas próximas en este lugar</p>}
          </div>
        );
      })}
    </div>
  );
}

// Próximas horas libres (09-11-2026): cada una abre la ficha con esa hora elegida.
function HorasDisponibles({ profesional, desde }) {
  const { id, nombre, proximaHora, proximasHoras = [] } = profesional;
  if (profesional.agendas?.length > 1) return <AgendasPorLugar profesional={profesional} desde={desde} />;
  if (!proximaHora) return <p className="tarjeta-profesional__sin-horas">Sin horas disponibles por ahora</p>;
  const estado = desde ? { desde } : undefined;
  return (
    <div className="tarjeta-profesional__horas">
      <p className="tarjeta-profesional__proxima"><Icono nombre="calendario" tamano={15} /> Próxima hora: <strong>{diaCorto(proximaHora.fecha)}, {proximaHora.horaInicio}</strong></p>
      {proximasHoras.length > 0 && (
        <ul className="tarjeta-profesional__horarios" aria-label={`Horas disponibles con ${nombre}`}>
          {proximasHoras.map((h) => (
            <li key={h.id}>
              <Link to={`/profesionales/${id}?hora=${h.id}`} state={estado} className="hora-rapida" aria-label={`Reservar con ${nombre} el ${diaCorto(h.fecha)} a las ${h.horaInicio}`}>
                <span>{diaCorto(h.fecha).split(' ').slice(0, 2).join(' ')}</span><strong>{h.horaInicio}</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
export default function TarjetaProfesional({
  profesional, variante = 'completa', nivelTitulo = 3, desde, onCambioFavorito, id: idElemento,
  seleccionado = false, resaltado = false, onResaltar, onVerEnMapa,
}) {
  // La presentación llega resumida desde la API (16-11-2026); completa, solo en la ficha del profesional.
  const { id, nombre, especialidad, presentacion, comuna, modalidad, establecimiento, calificacion, distanciaKm, verificado } = profesional;
  const Titulo = `h${nivelTitulo}`;
  const lugar = modalidad === 'online' ? 'Atención online' : [comuna || establecimiento?.direccion || 'Ubicación por confirmar', distanciaKm != null && formatearKm(distanciaKm)]
    .filter(Boolean).join(' · ');
  const enlace = <Link to={`/profesionales/${id}`} state={desde ? { desde } : undefined}>{nombre}</Link>;
  const insignia = verificado && (
    <span className="tarjeta-profesional__verificado"><Icono nombre="escudo" tamano={16} /> Verificado</span>
  );

  if (variante === 'fila') {
    const idTitulo = idElemento ? `${idElemento}-nombre` : undefined;
    const clases = ['tarjeta-profesional', 'tarjeta-profesional--fila',
      seleccionado && 'tarjeta-profesional--seleccionada', resaltado && 'tarjeta-profesional--resaltada'].filter(Boolean).join(' ');
    // El mouse o el foco sobre la tarjeta resaltan su marcador en el mapa.
    const resaltar = onResaltar && { onMouseEnter: () => onResaltar(id), onMouseLeave: () => onResaltar(null),
      onFocus: () => onResaltar(id), onBlur: () => onResaltar(null) };
    // Revisión del 28-11-2026: si atiende presencial, tocar la tarjeta lo abre en el mapa (con todos sus lugares) en vez de
    // ir directo a su perfil; «Ver perfil» queda como enlace propio.
    const abreMapa = Boolean(onVerEnMapa);
    const nombreTarjeta = abreMapa ? (
      <button type="button" className="tarjeta-profesional__abrir-mapa" aria-pressed={seleccionado} onClick={onVerEnMapa}
        aria-describedby={`ver-mapa-${id}`}>
        {nombre}
      </button>
    ) : enlace;
    return (
      <article id={idElemento} tabIndex={idElemento ? -1 : undefined} aria-labelledby={idTitulo}
        className={`${clases}${abreMapa ? ' tarjeta-profesional--abre-mapa' : ''}`} {...resaltar}>
        <Avatar className="tarjeta-profesional__iniciales" nombre={nombre} fotoUrl={profesional.fotoUrl} />
        <div className="tarjeta-profesional__cuerpo">
          <Titulo id={idTitulo} className="tarjeta-profesional__nombre">{nombreTarjeta}</Titulo>
          <p className="tarjeta-profesional__linea">
            <span className="tarjeta-profesional__especialidad">{especialidad}</span>
            <span className="tarjeta-profesional__modalidad">{etiquetaModalidad(modalidad)}</span>
            {insignia}
          </p>
          <p className="tarjeta-profesional__linea">
            <Calificacion promedio={calificacion.promedio} total={calificacion.total} />
            <span className="tarjeta-profesional__lugar"><Icono nombre="pin" tamano={15} /> {lugar}</span>
          </p>
          {profesional.precioDesde || profesional.aniosExperiencia ? (
            <p className="tarjeta-profesional__linea tarjeta-profesional__extra">
              {profesional.precioDesde ? <span>Consulta desde <strong>{precioCLP(profesional.precioDesde)}</strong></span> : null}
              {profesional.aniosExperiencia ? <span>{profesional.aniosExperiencia} {profesional.aniosExperiencia === 1 ? 'año' : 'años'} de experiencia</span> : null}
            </p>
          ) : null}
          <p className="tarjeta-profesional__descripcion">{presentacion || 'Este profesional todavía no ha escrito su presentación.'}</p>
          {'proximaHora' in profesional && <HorasDisponibles profesional={profesional} desde={desde} />}
          <div className="tarjeta-profesional__acciones">
            {abreMapa && (
              <span id={`ver-mapa-${id}`} className="tarjeta-profesional__ver-mapa" aria-hidden="true">
                <Icono nombre="pin" tamano={16} /> {seleccionado ? 'Viendo en el mapa' : profesional.lugares?.length ? `Ver sus ${profesional.lugares.length + 1} lugares en el mapa` : 'Ver en el mapa'}
              </span>
            )}
            {abreMapa
              ? <Link to={`/profesionales/${id}`} state={desde ? { desde } : undefined} className="tarjeta-profesional__ver tarjeta-profesional__ver--enlace" aria-label={`Ver perfil de ${nombre}`}>Ver perfil</Link>
              : <span className="tarjeta-profesional__ver" aria-hidden="true">Ver perfil</span>}
          </div>
        </div>
        <BotonFavorito profesional={profesional} onCambio={onCambioFavorito} className="tarjeta-profesional__favorito" />
      </article>
    );
  }

  return (
    <article className={`tarjeta-profesional tarjeta-profesional--${variante}`}>
      <div className="tarjeta-profesional__portada">
        <Avatar className="tarjeta-profesional__iniciales" nombre={nombre} fotoUrl={profesional.fotoUrl} />
        <BotonFavorito profesional={profesional} onCambio={onCambioFavorito} className="tarjeta-profesional__favorito" />
      </div>
      <div className="tarjeta-profesional__cuerpo">
        <span className="tarjeta-profesional__especialidad">{especialidad}</span>
        <Titulo className="tarjeta-profesional__nombre">{enlace}</Titulo>
        {insignia}
        <Calificacion promedio={calificacion.promedio} total={calificacion.total} />
        <p className="tarjeta-profesional__lugar"><Icono nombre="pin" tamano={15} /> {lugar}</p>
        {variante === 'completa' && (
          <>
            <span className="tarjeta-profesional__modalidad">{etiquetaModalidad(modalidad)}</span>
            <p className="tarjeta-profesional__descripcion">{presentacion || 'Este profesional todavía no ha escrito su presentación.'}</p>
            <span className="tarjeta-profesional__ver" aria-hidden="true">Ver perfil y reseñas</span>
          </>
        )}
      </div>
    </article>
  );
}
