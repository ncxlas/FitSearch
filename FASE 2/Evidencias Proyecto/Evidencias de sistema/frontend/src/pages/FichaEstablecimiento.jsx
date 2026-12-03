import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import Alerta from '../components/Alerta.jsx';
import Avatar from '../components/Avatar.jsx';
import { Estrellas } from '../components/Calificacion.jsx';
import EstadoVacio from '../components/EstadoVacio.jsx';
import Icono from '../components/Icono.jsx';
import { PanelRuta } from '../components/mapa/ComoLlegar.jsx';
import { useComoLlegar } from '../components/mapa/useComoLlegar.js';
import MapaProfesionales from '../components/profesionales/MapaProfesionales.jsx';
import Resenas from '../components/profesionales/Resenas.jsx';
import {
  GIMNASIO, direccionCompleta, enlaceFacebook, enlaceGoogleMaps, enlaceInstagram, enlaceTelefono, enlaceTiktok,
  enlaceWhatsapp, formatearPrecio, sitioLegible, telefonoLegible,
} from '../components/establecimientos/gimnasio.js';
import { estadoHorario, semanaDe, useAhora } from '../components/establecimientos/horario.js';
import { CalificacionGoogle, EstadoHorario, EtiquetasServicios, GaleriaFotos } from '../components/establecimientos/PiezasGimnasio.jsx';
import {
  eliminarResenaGimnasio, guardarResenaGimnasio, listarResenasGimnasio, obtenerEstablecimiento,
} from '../services/establecimiento.service.js';

const API_RESENAS = { listar: listarResenasGimnasio, guardar: guardarResenaGimnasio, eliminar: eliminarResenaGimnasio };
import { formatearFecha, formatearKm, formatearNumero, textoResenas } from '../services/formato.js';
import { buscarProfesionales } from '../services/profesional.service.js';

import './Profesionales.css';
import './Establecimientos.css';

const NUEVA_PESTANA = <span className="solo-lector"> (se abre en otra pestaña)</span>;
// Profesionales de FitSearch cerca del gimnasio (revisión del PO del 01-12-2026): los más cercanos a menos de 10 km.
const CERCANOS = { cantidad: 4, distanciaKm: '10' };

// Contacto y redes del gimnasio: solo los que informó. Cada uno con su ícono y lo que hace al tocarlo.
function contactosDe({ telefono, whatsapp, sitioWeb, instagram, facebook, tiktok }) {
  return [
    telefono && { clave: 'telefono', icono: 'telefono', etiqueta: 'Teléfono', texto: telefonoLegible(telefono), href: enlaceTelefono(telefono) },
    whatsapp && { clave: 'whatsapp', icono: 'whatsapp', etiqueta: 'WhatsApp', texto: telefonoLegible(whatsapp), href: enlaceWhatsapp(whatsapp), externo: true },
    sitioWeb && { clave: 'web', icono: 'globo', etiqueta: 'Sitio web', texto: sitioLegible(sitioWeb), href: sitioWeb, externo: true },
    instagram && { clave: 'instagram', icono: 'instagram', etiqueta: 'Instagram', texto: `@${instagram}`, href: enlaceInstagram(instagram), externo: true },
    facebook && { clave: 'facebook', icono: 'facebook', etiqueta: 'Facebook', texto: facebook, href: enlaceFacebook(facebook), externo: true },
    tiktok && { clave: 'tiktok', icono: 'tiktok', etiqueta: 'TikTok', texto: `@${tiktok}`, href: enlaceTiktok(tiktok), externo: true },
  ].filter(Boolean);
}

// Resumen arriba de la columna principal (revisión del PO del 01-12-2026): la calificación en Google con sus estrellas y
// el enlace a las reseñas, el tipo de lugar y cómo está hoy (abierto o cerrado y su horario de hoy).
function ResumenGimnasio({ gimnasio, ahora, semana }) {
  const { nombre, tipo, calificacionGoogle, resenasGoogle, googleRevisado, horario } = gimnasio;
  const hoy = semana.find((dia) => dia.hoy);
  const estado = estadoHorario(horario, ahora);
  const conNota = calificacionGoogle != null && resenasGoogle > 0;
  return (
    <section className="panel-tarjeta resumen-gimnasio" aria-labelledby="titulo-resumen-gimnasio">
      <h2 id="titulo-resumen-gimnasio" className="solo-lector">Resumen de {nombre}</h2>
      <div className="resumen-gimnasio__nota">
        {conNota ? (
          <>
            <strong className="resumen-gimnasio__numero cifra">{formatearNumero(calificacionGoogle)}</strong>
            <div>
              <Estrellas valor={calificacionGoogle} tamano={18} />
              <p>{textoResenas(resenasGoogle)} en Google</p>
            </div>
          </>
        ) : (
          <p className="resumen-gimnasio__sin-nota"><Icono nombre="estrella" tamano={18} /> {resenasGoogle === 0 ? 'Todavía no tiene reseñas en Google.' : 'Sin calificación informada.'}</p>
        )}
      </div>
      <dl className="resumen-gimnasio__datos">
        <div><dt>Tipo de lugar</dt><dd>{tipo || GIMNASIO.etiqueta}</dd></div>
        <div>
          <dt>Hoy</dt>
          <dd>{estado ? <>{hoy?.texto ?? 'Cerrado'} · <span className={estado.abierto ? 'resumen-gimnasio__abierto' : 'resumen-gimnasio__cerrado'}>{estado.abierto ? 'abierto ahora' : 'cerrado ahora'}</span></> : 'Horario sin informar'}</dd>
        </div>
      </dl>
      <p className="resumen-gimnasio__enlaces">
        <a className="boton-texto" href={enlaceGoogleMaps(gimnasio)} target="_blank" rel="noopener noreferrer">
          {conNota ? 'Leer sus reseñas en Google Maps' : 'Ver en Google Maps'}{NUEVA_PESTANA}
        </a>
        {googleRevisado && <span className="resumen-gimnasio__fecha">Datos de Google revisados el {formatearFecha(`${googleRevisado}T12:00:00`)}</span>}
      </p>
    </section>
  );
}

// Profesionales de FitSearch más cercanos al gimnasio, para acompañar el entrenamiento (entrenador, nutricionista,
// kinesiólogo…). Se buscan con las coordenadas del gimnasio, no con las de la persona. Sin resultados no se muestra.
function ProfesionalesCerca({ gimnasio, asociados, pathname, volverA }) {
  const { id, nombre, ubicacionLat, ubicacionLng } = gimnasio;
  const [resultado, setResultado] = useState(null);
  useEffect(() => {
    let activo = true;
    buscarProfesionales({ orden: 'cercania', limite: String(CERCANOS.cantidad + asociados.length), distancia: CERCANOS.distanciaKm },
      { lat: ubicacionLat, lng: ubicacionLng })
      .then(({ profesionales }) => activo && setResultado({ id, profesionales }))
      .catch(() => activo && setResultado({ id, profesionales: [] }));
    return () => { activo = false; };
  }, [id, ubicacionLat, ubicacionLng, asociados.length]);
  const yaAsociados = new Set(asociados.map((p) => p.id));
  const lista = resultado?.id === id ? resultado.profesionales.filter((p) => !yaAsociados.has(p.id)).slice(0, CERCANOS.cantidad) : [];
  if (!lista.length) return null;
  return (
    <section className="panel-tarjeta ficha-establecimiento__profesionales" aria-labelledby="titulo-cerca">
      <h2 id="titulo-cerca">Profesionales cerca de este gimnasio</h2>
      <p className="ficha-gimnasio__bajada">Para acompañar tu entrenamiento, a menos de {CERCANOS.distanciaKm} km de {nombre}.</p>
      <ul className="lista-asociados">
        {lista.map((profesional) => (
          <li key={profesional.id}>
            <Link to={`/profesionales/${profesional.id}`} state={{ desde: pathname, origen: nombre, desdeOrigen: volverA }} className="asociado">
              <Avatar className="asociado__avatar" nombre={profesional.nombre} fotoUrl={profesional.fotoUrl} />
              <span className="asociado__texto">
                <span className="asociado__nombre">{profesional.nombre}</span>
                <span className="asociado__especialidad">
                  {profesional.especialidad}{profesional.distanciaKm != null && ` · a ${formatearKm(profesional.distanciaKm)}`}
                </span>
              </span>
              {profesional.verificado && <span className="asociado__verificado"><Icono nombre="escudo" tamano={14} /> Verificado</span>}
            </Link>
          </li>
        ))}
      </ul>
      <Link className="boton-texto" to="/profesionales">Ver todos los profesionales</Link>
    </section>
  );
}

// Ficha de un gimnasio (FS-HU-25; ficha completa desde el 30-11-2026, SC-50): portada y fotos, si está abierto ahora,
// accesos para llamar, escribir por WhatsApp, visitar su sitio y llegar; descripción, servicios y comodidades, planes
// con su precio de referencia, horario de la semana, contacto y redes, ubicación en el mapa con «Ver en Google Maps»
// (sus reseñas y fotos en Google) y, solo si los hay, los profesionales de FitSearch que atienden ahí. Todo lo carga el
// administrador; lo que falta no se muestra. «Volver» regresa a la misma búsqueda desde la que se abrió.
// Revisión del PO del 01-12-2026: la columna principal ya no queda vacía cuando el gimnasio no informa descripción,
// fotos ni planes: arriba va el resumen con su calificación en Google y cómo está hoy, después el mapa con cómo llegar
// y, al final, los profesionales de FitSearch más cercanos. A la derecha quedan el horario y el contacto.
export default function FichaEstablecimiento() {
  const { id } = useParams();
  const { state, pathname } = useLocation();
  const [parametros] = useSearchParams();
  const ahora = useAhora();
  // «Cómo llegar» dentro de la página (revisión del PO del 01-12-2026): la ruta se dibuja en el mapa de la ficha.
  // ?ruta=1 (desde el asistente o la lista) la traza al abrir la ficha.
  const comoLlegar = useComoLlegar();
  const ubicacion = useRef(null);
  const pidioRuta = parametros.get('ruta') === '1';
  const rutaAutomatica = useRef(false);
  const volverA = typeof state?.desde === 'string' && state.desde.startsWith(GIMNASIO.ruta) ? state.desde : GIMNASIO.ruta;
  const [intento, setIntento] = useState(0);
  const [respuesta, setRespuesta] = useState(null);
  const clave = `${id}-${intento}`;
  const cargando = respuesta?.clave !== clave;

  useEffect(() => {
    let activo = true;
    obtenerEstablecimiento(id)
      .then((datosApi) => activo && setRespuesta({ clave, ...datosApi }))
      .catch((error) => activo && setRespuesta({ clave, error }));
    return () => { activo = false; };
  }, [clave, id]);

  const gimnasioCargado = !cargando && !respuesta?.error ? respuesta.establecimiento : null;
  const { trazar } = comoLlegar;
  useEffect(() => {
    if (!pidioRuta || !gimnasioCargado || rutaAutomatica.current) return;
    rutaAutomatica.current = true;
    trazar({ lat: gimnasioCargado.ubicacionLat, lng: gimnasioCargado.ubicacionLng, nombre: gimnasioCargado.nombre, clave: `gimnasio-${gimnasioCargado.id}` });
    ubicacion.current?.scrollIntoView?.({ block: 'start' });
  }, [pidioRuta, gimnasioCargado, trazar]);

  const volver = (
    <Link className="volver" to={volverA}>
      <Icono nombre="flechaIzquierda" tamano={18} /> Volver a gimnasios
    </Link>
  );
  if (cargando) return <div className="ficha-establecimiento">{volver}<p className="texto-secundario" role="status">Cargando ficha…</p></div>;
  if (respuesta.error) {
    return (
      <div className="ficha-establecimiento">
        {volver}
        {[400, 404].includes(respuesta.error.estado) ? (
          <EstadoVacio nivel={1} icono={GIMNASIO.icono} titulo="No encontramos este gimnasio"
            accion={<Link to={GIMNASIO.ruta} className="boton boton--secundario boton--compacto">Ver gimnasios</Link>}>
            Puede que ya no esté disponible en FitSearch.
          </EstadoVacio>
        ) : (
          <div className="buscador__estado">
            <Alerta>{respuesta.error.message}</Alerta>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
          </div>
        )}
      </div>
    );
  }

  const { establecimiento: gimnasio, resumenResenas, miResena, puedeResenar } = respuesta;
  // Al calificar, el resumen y la reseña propia se actualizan sin volver a pedir la ficha.
  const actualizarResenas = (resumen, resena) => setRespuesta({ ...respuesta, resumenResenas: resumen, miResena: resena });
  const {
    nombre, tipo, descripcion, telefono, whatsapp, sitioWeb, horario, horarioNota, portadaUrl, servicios = [], planes = [], fotos = [], profesionales = [],
    calificacionGoogle, resenasGoogle,
  } = gimnasio;
  const contactos = contactosDe(gimnasio);
  const irComoLlegar = () => {
    comoLlegar.trazar({ lat: gimnasio.ubicacionLat, lng: gimnasio.ubicacionLng, nombre, clave: `gimnasio-${gimnasio.id}` });
    const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ubicacion.current?.scrollIntoView?.({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
  };
  const sinFicha = !descripcion && !servicios.length && !planes.length && !fotos.length;
  const semana = horario ? semanaDe(horario, ahora) : [];

  return (
    <article className="ficha-establecimiento ficha-gimnasio" aria-labelledby="titulo-establecimiento">
      {volver}
      <header className={`ficha-gimnasio__portada${portadaUrl ? ' ficha-gimnasio__portada--foto' : ''}`}>
        {portadaUrl
          ? <img className="ficha-gimnasio__imagen" src={portadaUrl} alt={`Portada de ${nombre}`} />
          : <span className="ficha-establecimiento__icono" aria-hidden="true"><Icono nombre={GIMNASIO.icono} tamano={30} /></span>}
        <div className="ficha-gimnasio__titulo">
          <span className="ficha-establecimiento__categoria">{tipo || GIMNASIO.etiqueta}</span>
          <h1 id="titulo-establecimiento">{nombre}</h1>
          <p className="ficha-establecimiento__direccion"><Icono nombre="pin" tamano={18} /> {direccionCompleta(gimnasio)}</p>
          <p className="ficha-gimnasio__estados">
            <CalificacionGoogle calificacion={calificacionGoogle} resenas={resenasGoogle} className="ficha-gimnasio__estado" />
            <EstadoHorario horario={horario} ahora={ahora} className="ficha-gimnasio__estado" />
          </p>
        </div>
      </header>

      {/* Lo que más se hace con un gimnasio: llamarlo, escribirle, ver su sitio y llegar. */}
      <nav className="ficha-gimnasio__acciones" aria-label={`Contactar a ${nombre}`}>
        {telefono && <a className="boton boton--principal boton--compacto" href={enlaceTelefono(telefono)}><Icono nombre="telefono" tamano={18} /> Llamar</a>}
        {whatsapp && (
          <a className="boton boton--secundario boton--compacto" href={enlaceWhatsapp(whatsapp)} target="_blank" rel="noopener noreferrer">
            <Icono nombre="whatsapp" tamano={18} /> WhatsApp{NUEVA_PESTANA}
          </a>
        )}
        {sitioWeb && (
          <a className="boton boton--secundario boton--compacto" href={sitioWeb} target="_blank" rel="noopener noreferrer">
            <Icono nombre="globo" tamano={18} /> Sitio web{NUEVA_PESTANA}
          </a>
        )}
        {/* Un solo «Cómo llegar»: traza la ruta en el mapa de esta ficha (revisión del PO del 01-12-2026). */}
        <button type="button" className="boton boton--secundario boton--compacto" aria-pressed={comoLlegar.activa} onClick={irComoLlegar}>
          <Icono nombre="pin" tamano={18} /> Cómo llegar
        </button>
      </nav>

      <div className="ficha-gimnasio__cuerpo">
        <div className="ficha-gimnasio__principal">
          <ResumenGimnasio gimnasio={gimnasio} ahora={ahora} semana={semana} />

          {descripcion && (
            <section className="panel-tarjeta" aria-labelledby="titulo-descripcion">
              <h2 id="titulo-descripcion">Sobre el gimnasio</h2>
              <p className="ficha-gimnasio__descripcion">{descripcion}</p>
            </section>
          )}

          {fotos.length > 0 && (
            <section className="panel-tarjeta" aria-labelledby="titulo-fotos">
              <h2 id="titulo-fotos">Fotos</h2>
              <GaleriaFotos fotos={fotos} nombre={nombre} />
            </section>
          )}

          <section ref={ubicacion} className="panel-tarjeta ficha-establecimiento__ubicacion" aria-labelledby="titulo-ubicacion">
            <h2 id="titulo-ubicacion">Ubicación</h2>
            <MapaProfesionales profesionales={[gimnasio]} describir={(e) => `${e.nombre}, ${direccionCompleta(e)}`}
              titulo={`Ubicación de ${nombre} en el mapa`} plural={GIMNASIO.plural} ruta={comoLlegar.lineaEnMapa} />
            <p className="ficha-establecimiento__direccion"><Icono nombre="pin" tamano={18} /> {direccionCompleta(gimnasio)}</p>
            <PanelRuta comoLlegar={comoLlegar} />
          </section>

          {servicios.length > 0 && (
            <section className="panel-tarjeta" aria-labelledby="titulo-servicios">
              <h2 id="titulo-servicios">Servicios y comodidades</h2>
              <EtiquetasServicios servicios={servicios} titulo={`Servicios y comodidades de ${nombre}`} />
            </section>
          )}

          {planes.length > 0 && (
            <section className="panel-tarjeta" aria-labelledby="titulo-planes">
              <h2 id="titulo-planes">Planes y precios</h2>
              <ul className="planes-gimnasio">
                {planes.map((plan) => (
                  <li key={`${plan.nombre}-${plan.precio}`}>
                    <div>
                      <strong>{plan.nombre}</strong>
                      {plan.detalle && <span>{plan.detalle}</span>}
                    </div>
                    <span className="planes-gimnasio__precio cifra">{formatearPrecio(plan.precio)}</span>
                  </li>
                ))}
              </ul>
              <p className="ficha-gimnasio__nota">Precios de referencia informados por el gimnasio. Confírmalos con ellos antes de inscribirte.</p>
            </section>
          )}

          {/* Solo si hay profesionales de FitSearch asociados a este gimnasio (decisión del 30-11-2026). */}
          {profesionales.length > 0 && (
            <section className="panel-tarjeta ficha-establecimiento__profesionales" aria-labelledby="titulo-asociados">
              <h2 id="titulo-asociados">Profesionales que atienden aquí</h2>
              <ul className="lista-asociados">
                {profesionales.map((profesional) => (
                  <li key={profesional.id}>
                    <Link to={`/profesionales/${profesional.id}`} state={{ desde: pathname, origen: nombre, desdeOrigen: volverA }} className="asociado">
                      <Avatar className="asociado__avatar" nombre={profesional.nombre} fotoUrl={profesional.fotoUrl} />
                      <span className="asociado__texto">
                        <span className="asociado__nombre">{profesional.nombre}</span>
                        <span className="asociado__especialidad">{profesional.especialidad}</span>
                      </span>
                      {profesional.verificado && <span className="asociado__verificado"><Icono nombre="escudo" tamano={14} /> Verificado</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Revisión del PO del 01-12-2026: reseñas de las personas de FitSearch, como las de los profesionales, y acceso a
              las de Google. */}
          {resumenResenas && (
            <div className="panel-tarjeta ficha-gimnasio__resenas">
              <Resenas id={gimnasio.id} nombre={nombre} resumen={resumenResenas} miResena={miResena} puedeResenar={puedeResenar}
                onCambio={actualizarResenas} api={API_RESENAS} vacio="Este gimnasio aún no tiene reseñas en FitSearch"
                sinPermiso="Solo las cuentas de usuario pueden calificar gimnasios."
                extra={(
                  <p className="ficha-gimnasio__google">
                    <Icono nombre="globo" tamano={18} />
                    <span>
                      {calificacionGoogle != null && resenasGoogle > 0
                        ? <>En Google tiene <strong>{formatearNumero(calificacionGoogle)} estrellas</strong> con {textoResenas(resenasGoogle)}. </>
                        : 'También puedes ver lo que dicen de este gimnasio en Google. '}
                      <a href={enlaceGoogleMaps(gimnasio)} target="_blank" rel="noopener noreferrer">Ver las reseñas en Google{NUEVA_PESTANA}</a>
                    </span>
                  </p>
                )} />
            </div>
          )}

          <ProfesionalesCerca gimnasio={gimnasio} asociados={profesionales} pathname={pathname} volverA={volverA} />
        </div>

        <aside className="ficha-gimnasio__lateral" aria-label={`Horario y contacto de ${nombre}`}>
          <section className="panel-tarjeta" aria-labelledby="titulo-horario">
            <h2 id="titulo-horario">Horario</h2>
            {horario ? (
              <table className="horario-gimnasio">
                <caption className="solo-lector">Horario de {nombre} por día</caption>
                <tbody>
                  {semana.map((dia) => (
                    <tr key={dia.valor} className={dia.hoy ? 'horario-gimnasio__hoy' : undefined} aria-current={dia.hoy ? 'date' : undefined}>
                      <th scope="row">{dia.etiqueta}{dia.hoy && <span className="horario-gimnasio__marca"> · hoy</span>}</th>
                      <td className={dia.abierto ? 'cifra' : 'horario-gimnasio__cerrado'}>{dia.texto}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="ficha-gimnasio__nota">{nombre} todavía no informa su horario. Te recomendamos llamar o escribirle antes de ir.</p>
            )}
            {horarioNota && <p className="ficha-gimnasio__nota"><Icono nombre="info" tamano={15} /> {horarioNota}</p>}
          </section>

          <section className="panel-tarjeta" aria-labelledby="titulo-contacto">
            <h2 id="titulo-contacto">Contacto y redes</h2>
            {contactos.length > 0 ? (
              <ul className="contacto-gimnasio">
                {contactos.map(({ clave: tipoContacto, icono, etiqueta, texto, href, externo }) => (
                  <li key={tipoContacto}>
                    <Icono nombre={icono} tamano={18} />
                    <span className="contacto-gimnasio__tipo">{etiqueta}</span>
                    <a href={href} {...(externo && { target: '_blank', rel: 'noopener noreferrer' })}>{texto}{externo && NUEVA_PESTANA}</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ficha-gimnasio__nota">Sin teléfono ni redes informados. En Google Maps puedes ver si tiene otros datos de contacto.</p>
            )}
          </section>

          {sinFicha && (
            <p className="ficha-gimnasio__aviso">
              <Icono nombre="info" tamano={16} /> {nombre} todavía no informa sus servicios, planes ni fotos en FitSearch.
            </p>
          )}
        </aside>
      </div>
    </article>
  );
}
