import { Link } from 'react-router-dom';
import { Calificacion } from '../Calificacion.jsx';
import Icono from '../Icono.jsx';
import useAgenda from '../reservas/useAgenda.js';
import { fechaLarga } from '../../services/agenda.js';
import { direccionDe, etiquetaModalidad, formatearKm } from '../../services/formato.js';
import Avatar from '../Avatar.jsx';
import { PanelRuta } from '../mapa/ComoLlegar.jsx';

// Detalle del profesional elegido en el mapa o con «Ver en el mapa» (FS-HU-06). Desde la SC-27 va bajo el mapa, junto
// a la lista, en vez de una ventana sobre el marcador (SC-22): qué tipo de profesional es, si está verificado, dónde
// atiende, su próxima hora libre y su descripción. La dirección es la que indica en su ficha (SC-24) o la de su
// establecimiento; sin ninguna se muestra la comuna. "Cómo llegar" traza la ruta en el mapa de esta misma página hasta el
// punto exacto que el profesional marcó (revisión del PO del 01-12-2026; antes abría Google Maps). comoLlegar: lo que
// entrega useComoLlegar en la página; sin él no se muestra el botón.
export default function DetalleEnMapa({ profesional, desde, onCerrar, onVerEnLista, comoLlegar = null }) {
  const {
    id, nombre, especialidad, presentacion, modalidad, verificado, comuna, direccion, establecimiento, calificacion, distanciaKm,
    ubicacionLat, ubicacionLng,
  } = profesional;
  let lugar;
  if (direccion) lugar = direccionDe(profesional);
  else if (establecimiento?.direccion) lugar = <><strong>{establecimiento.nombre}</strong> · {establecimiento.direccion}</>;
  else if (modalidad === 'online') lugar = `${comuna ? `${comuna}. ` : ''}Atiende solo online.`;
  else lugar = `${comuna || 'Comuna por confirmar'}. Dirección exacta por confirmar con el profesional.`;
  const { datos, error } = useAgenda(`/profesionales/${id}/disponibilidades`, 0);
  const horas = datos?.horarios || [];
  // SC-49 (feedback de usuaria): con varios lugares, un botón «Ver horas en…» por cada uno (cada lugar tiene su agenda).
  const otros = modalidad === 'online' ? [] : profesional.lugares ?? [];
  const lugares = otros.length ? [
    { id: 'principal', titulo: comuna || 'Lugar principal', direccion: direccion ?? establecimiento?.direccion ?? null, lat: ubicacionLat, lng: ubicacionLng, ubicacionId: null },
    ...otros.map((l) => ({ id: String(l.id), titulo: l.comuna || l.nombre, nombre: l.nombre, direccion: l.direccion, lat: l.ubicacionLat, lng: l.ubicacionLng, ubicacionId: l.id })),
  ] : [];
  const horasEn = (ubicacionId) => horas.filter((h) => (h.ubicacionId ?? null) === ubicacionId).length;
  const proxima = horas[0];
  let disponibilidad;
  if (error) disponibilidad = 'No pudimos revisar sus horas. Revisa su ficha.';
  else if (!datos) disponibilidad = 'Revisando horas disponibles…';
  else if (proxima) {
    disponibilidad = `Próxima hora: ${fechaLarga(proxima.fecha)}, ${proxima.horaInicio}`
      + (horas.length > 1 ? ` (${horas.length} horas disponibles)` : '');
  } else disponibilidad = 'Sin horas disponibles por ahora';
  const conRuta = comoLlegar && modalidad !== 'online';
  const irA = (lat, lng, donde, claveLugar = 'principal') => comoLlegar.trazar({
    lat, lng, nombre: donde ? `${nombre} en ${donde}` : nombre, clave: `profesional-${id}-${claveLugar}`,
  });
  const rutaActiva = (claveLugar) => comoLlegar?.activa && comoLlegar.destino?.clave === `profesional-${id}-${claveLugar}`;
  const verEnLista = onVerEnLista && (
    <button type="button" className="boton boton--secundario boton--compacto detalle-mapa__ver-lista" onClick={onVerEnLista}>Ver en la lista</button>
  );

  return (
    <section className="detalle-mapa" aria-labelledby="detalle-mapa-nombre">
      <h2 className="solo-lector">Profesional seleccionado</h2>
      <div className="detalle-mapa__cabecera">
        <Avatar className="detalle-mapa__avatar" nombre={nombre} fotoUrl={profesional.fotoUrl} />
        <div className="detalle-mapa__identidad">
          <h3 id="detalle-mapa-nombre" className="detalle-mapa__nombre">{nombre}</h3>
          <p className="detalle-mapa__tipo">{especialidad} · {etiquetaModalidad(modalidad)}</p>
          <p className="detalle-mapa__valoracion">
            <Calificacion promedio={calificacion.promedio} total={calificacion.total} />
            {distanciaKm != null && <span>{formatearKm(distanciaKm)}</span>}
          </p>
        </div>
        <button type="button" className="boton-icono detalle-mapa__cerrar" aria-label="Cerrar detalle" onClick={onCerrar}>
          <Icono nombre="cerrar" tamano={20} />
        </button>
      </div>
      <ul className="detalle-mapa__datos">
        <li className={`detalle-mapa__dato ${verificado ? 'detalle-mapa__dato--verificado' : 'detalle-mapa__dato--sin-verificar'}`}>
          <Icono nombre="escudo" tamano={16} /> {verificado ? 'Verificado por FitSearch' : 'Sin verificar'}
        </li>
        {lugares.length ? (
          <li className="detalle-mapa__dato detalle-mapa__dato--lugares">
            <Icono nombre="pin" tamano={16} />
            <span>Atiende en {lugares.length} lugares: {lugares.map((l) => l.titulo).join(', ')}.</span>
          </li>
        ) : (
          <li className="detalle-mapa__dato">
            <Icono nombre="pin" tamano={16} />
            <span>{lugar}</span>
          </li>
        )}
        <li className={`detalle-mapa__dato${proxima ? ' detalle-mapa__dato--disponible' : ''}`} aria-live="polite">
          <Icono nombre="calendario" tamano={16} /> {disponibilidad}
        </li>
      </ul>
      {/* Su presentación, resumida (16-11-2026). */}
      {presentacion && <p className="detalle-mapa__descripcion">{presentacion}</p>}
      {lugares.length > 0 && verEnLista}
      {lugares.length ? (
        <ul className="detalle-mapa__lugares" aria-label="Horas por lugar">
          {lugares.map((l) => (
            <li key={l.id} className="detalle-mapa__lugar">
              <span className="detalle-mapa__lugar-datos">
                <strong>{l.titulo}</strong>
                {l.direccion && <span>{l.direccion}</span>}
                {datos && <small>{horasEn(l.ubicacionId) ? `${horasEn(l.ubicacionId)} ${horasEn(l.ubicacionId) === 1 ? 'hora disponible' : 'horas disponibles'}` : 'Sin horas por ahora'}</small>}
              </span>
              <span className="detalle-mapa__lugar-acciones">
                <Link className="boton boton--principal boton--compacto" to={`/profesionales/${id}?lugar=${l.id}`} state={{ desde }}>Ver horas en {l.titulo}</Link>
                {conRuta && (
                  <button type="button" className="boton-texto" aria-pressed={rutaActiva(l.id)} onClick={() => irA(l.lat, l.lng, l.titulo, l.id)}>
                    Cómo llegar <span className="solo-lector">a {l.titulo}</span>
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="detalle-mapa__acciones">
          <Link className="boton boton--principal boton--compacto" to={`/profesionales/${id}`} state={{ desde }}>Ver ficha y reservar</Link>
          {conRuta && (
            <button type="button" className="boton boton--secundario boton--compacto" aria-pressed={rutaActiva('principal')}
              onClick={() => irA(ubicacionLat, ubicacionLng)}>Cómo llegar</button>
          )}
          {verEnLista}
        </p>
      )}
      {comoLlegar?.destino?.clave?.startsWith(`profesional-${id}-`) && <PanelRuta comoLlegar={comoLlegar} />}
    </section>
  );
}
