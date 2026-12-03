import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import reglas from '@shared/reglas.json';
import Alerta from '../components/Alerta.jsx';
import EstadoVacio from '../components/EstadoVacio.jsx';
import Icono from '../components/Icono.jsx';
import MapaProfesionales from '../components/profesionales/MapaProfesionales.jsx';
import PanelFiltros from '../components/profesionales/PanelFiltros.jsx';
import { PanelRuta } from '../components/mapa/ComoLlegar.jsx';
import { useComoLlegar } from '../components/mapa/useComoLlegar.js';
import { enMapa } from '../components/profesionales/ubicacionMapa.js';
import {
  GIMNASIO, SERVICIOS, direccionCompleta, enlaceInstagram, enlaceTelefono, enlaceWhatsapp, telefonoLegible,
} from '../components/establecimientos/gimnasio.js';
import { useAhora } from '../components/establecimientos/horario.js';
import {
  CalificacionFitSearch, CalificacionGoogle, EstadoHorario, EtiquetasServicios, PrecioDesde,
} from '../components/establecimientos/PiezasGimnasio.jsx';
import { buscarEstablecimientos, buscarEstablecimientosMapa, obtenerComunasEstablecimientos } from '../services/establecimiento.service.js';
import { formatearKm } from '../services/formato.js';
import { obtenerUbicacion, ubicacionSiHayPermiso } from '../services/ubicacion.js';
import '../components/profesionales/TarjetaProfesional.css';
import './Profesionales.css';
import './Establecimientos.css';

const UBICACION_INICIAL = { estado: 'inactiva', coords: null, mensaje: '' };
const SIN_RESULTADOS = [];
// Los mismos órdenes y largo de búsqueda que el buscador de profesionales (revisión del PO del 01-12-2026).
const { ordenes, busqueda } = reglas.profesionales;
// Desde este ancho la lista y el mapa van lado a lado (Profesionales.css); antes, el mapa va arriba de la lista.
const DOS_COLUMNAS = '(min-width: 64rem)';
const movimientoSuave = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const describir = (e) => `${e.nombre}, ${direccionCompleta(e)}`;

// Tarjeta igual a la del buscador de profesionales junto al mapa (TarjetaProfesional, variante «fila»): toda la tarjeta
// abre la ficha, se marca con el acento naranjo cuando está elegida en el mapa y con el azul claro mientras el mouse o el
// foco están sobre ella o sobre su marcador. Desde el 30-11-2026 (SC-50) muestra la portada del gimnasio, si está
// abierto ahora, sus servicios principales y el precio de su plan más barato.
function TarjetaEstablecimiento({ establecimiento, desde, ahora, seleccionado, resaltado, onResaltar, onVerEnMapa }) {
  const { id, nombre, distanciaKm, instagram, portadaUrl, horario, servicios, planes, tipo, calificacionGoogle, resenasGoogle, calificacion } = establecimiento;
  const titulo = `establecimiento-${id}-nombre`;
  const clases = ['tarjeta-profesional', 'tarjeta-profesional--fila', 'tarjeta-establecimiento',
    seleccionado && 'tarjeta-profesional--seleccionada', resaltado && 'tarjeta-profesional--resaltada'].filter(Boolean).join(' ');
  const resaltar = onResaltar && { onMouseEnter: () => onResaltar(id), onMouseLeave: () => onResaltar(null),
    onFocus: () => onResaltar(id), onBlur: () => onResaltar(null) };
  const lugar = [direccionCompleta(establecimiento), distanciaKm != null && formatearKm(distanciaKm)].filter(Boolean).join(' · ');
  return (
    <article id={`establecimiento-${id}`} className={clases} tabIndex={-1} aria-labelledby={titulo} {...resaltar}>
      {portadaUrl ? (
        <img className="tarjeta-establecimiento__portada" src={portadaUrl} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="tarjeta-profesional__iniciales" aria-hidden="true"><Icono nombre={GIMNASIO.icono} tamano={24} /></span>
      )}
      <div className="tarjeta-profesional__cuerpo">
        <h3 id={titulo} className="tarjeta-profesional__nombre"><Link to={`${GIMNASIO.ruta}/${id}`} state={{ desde }}>{nombre}</Link></h3>
        {/* Revisión del PO del 01-12-2026: el tipo de lugar y la calificación en Google. */}
        <p className="tarjeta-profesional__linea tarjeta-establecimiento__google">
          <CalificacionGoogle calificacion={calificacionGoogle} resenas={resenasGoogle} />
          {/* Reseñas de FitSearch (revisión del PO del 01-12-2026), solo si ya tiene alguna. */}
          {calificacion?.total > 0 && <CalificacionFitSearch calificacion={calificacion} />}
          {tipo && <span className="tarjeta-establecimiento__tipo">{tipo}</span>}
        </p>
        <p className="tarjeta-profesional__linea tarjeta-establecimiento__estado">
          <EstadoHorario horario={horario} ahora={ahora} />
          <PrecioDesde planes={planes} />
        </p>
        <p className="tarjeta-profesional__linea">
          <span className="tarjeta-profesional__lugar"><Icono nombre="pin" tamano={15} /> {lugar}</span>
        </p>
        <EtiquetasServicios servicios={servicios} max={3} titulo={`Servicios de ${nombre}`} />
        <div className="tarjeta-profesional__acciones">
          {instagram && (
            <a href={enlaceInstagram(instagram)} target="_blank" rel="noopener noreferrer" className="tarjeta-establecimiento__instagram"
              aria-label={`Instagram de ${nombre}: @${instagram} (se abre en otra pestaña)`}>
              <Icono nombre="instagram" tamano={16} /> @{instagram}
            </a>
          )}
          {onVerEnMapa && (
            <button type="button" className="tarjeta-profesional__ver-mapa" aria-pressed={seleccionado}
              aria-label={seleccionado ? `Viendo en el mapa · ${nombre}` : `Ver ${nombre} en el mapa`} onClick={onVerEnMapa}>
              <Icono nombre="pin" tamano={16} /> {seleccionado ? 'Viendo en el mapa' : 'Ver en el mapa'}
            </button>
          )}
          <span className="tarjeta-profesional__ver" aria-hidden="true">Ver ficha</span>
        </div>
      </div>
    </article>
  );
}

// Detalle bajo el mapa, igual al del profesional elegido (DetalleEnMapa): qué es, si está abierto, dónde está, cómo
// contactarlo, sus servicios principales, su ficha y «Cómo llegar», que traza la ruta en este mismo mapa (revisión del
// PO del 01-12-2026; antes abría Google Maps).
function DetalleEstablecimiento({ establecimiento, desde, ahora, onCerrar, onVerEnLista, comoLlegar }) {
  const { id, nombre, distanciaKm, telefono, whatsapp, horario, servicios, planes, portadaUrl, tipo, calificacionGoogle, resenasGoogle } = establecimiento;
  const clave = `gimnasio-${id}`;
  const rutaActiva = comoLlegar.activa && comoLlegar.destino?.clave === clave;
  return (
    <section className="detalle-mapa" aria-labelledby="detalle-mapa-nombre">
      <h2 className="solo-lector">Gimnasio seleccionado</h2>
      <div className="detalle-mapa__cabecera">
        {portadaUrl
          ? <img className="detalle-mapa__portada" src={portadaUrl} alt="" />
          : <span className="detalle-mapa__avatar" aria-hidden="true"><Icono nombre={GIMNASIO.icono} tamano={22} /></span>}
        <div className="detalle-mapa__identidad">
          <h3 id="detalle-mapa-nombre" className="detalle-mapa__nombre">{nombre}</h3>
          <p className="detalle-mapa__tipo">{tipo || GIMNASIO.etiqueta}{distanciaKm != null && ` · ${formatearKm(distanciaKm)}`}</p>
          <CalificacionGoogle calificacion={calificacionGoogle} resenas={resenasGoogle} />
          <EstadoHorario horario={horario} ahora={ahora} />
        </div>
        <button type="button" className="boton-icono detalle-mapa__cerrar" aria-label="Cerrar detalle" onClick={onCerrar}>
          <Icono nombre="cerrar" tamano={20} />
        </button>
      </div>
      <ul className="detalle-mapa__datos">
        <li className="detalle-mapa__dato"><Icono nombre="pin" tamano={16} /> <span>{direccionCompleta(establecimiento)}</span></li>
        {telefono && (
          <li className="detalle-mapa__dato"><Icono nombre="telefono" tamano={16} /> <a href={enlaceTelefono(telefono)}>{telefonoLegible(telefono)}</a></li>
        )}
        {whatsapp && (
          <li className="detalle-mapa__dato"><Icono nombre="whatsapp" tamano={16} />{' '}
            <a href={enlaceWhatsapp(whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp <span className="solo-lector">(nueva pestaña)</span></a>
          </li>
        )}
        {planes.length > 0 && <li className="detalle-mapa__dato"><PrecioDesde planes={planes} /></li>}
      </ul>
      <EtiquetasServicios servicios={servicios} max={4} titulo={`Servicios de ${nombre}`} />
      <p className="detalle-mapa__acciones">
        <Link className="boton boton--principal boton--compacto" to={`${GIMNASIO.ruta}/${id}`} state={{ desde }}>Ver ficha</Link>
        <button type="button" className="boton boton--secundario boton--compacto" aria-pressed={rutaActiva}
          onClick={() => comoLlegar.trazar({ lat: establecimiento.ubicacionLat, lng: establecimiento.ubicacionLng, nombre, clave })}>Cómo llegar</button>
        <button type="button" className="boton boton--secundario boton--compacto detalle-mapa__ver-lista" onClick={onVerEnLista}>Ver en la lista</button>
      </p>
      {comoLlegar.destino?.clave === clave && <PanelRuta comoLlegar={comoLlegar} />}
    </section>
  );
}

// Parámetros de la URL, como en el buscador de profesionales: la búsqueda se puede compartir y volver a ella.
const CLAVES = ['q', 'region', 'comuna', 'distancia', 'servicio', 'calificacion', 'orden', 'pagina'];
const FILTROS = ['region', 'comuna', 'distancia', 'servicio', 'calificacion'];
const ETIQUETAS_FILTRO = { calificacion: 'Calificación mínima en Google', servicio: 'Servicio o comodidad' };
function etiquetaFiltro(clave, valor) {
  if (clave === 'region') return `Región: ${valor}`;
  if (clave === 'distancia') return `Hasta ${valor} km`;
  if (clave === 'calificacion') return `${valor} estrellas o más en Google`;
  if (clave === 'servicio') return SERVICIOS.find((s) => s.valor === valor)?.etiqueta ?? valor;
  return valor;
}

// Directorio de gimnasios (FS-HU-25; solo gimnasios desde el 30-11-2026, SC-50). Revisión del PO del 01-12-2026: con la
// misma configuración del buscador de profesionales: búsqueda por nombre, dirección, comuna o tipo; botón «Filtros» con
// el mismo panel (región, comuna, distancia, servicio y calificación en Google); «Ordenar por» (nombre, más cercanos o
// mejor calificados); filtros aplicados que se quitan con un toque; «Ocultar mapa» (?mapa=oculto). El mapa muestra todos
// los gimnasios de la búsqueda, no solo los de la página, y cambia con cada filtro. Todo queda en la URL.
export default function Establecimientos() {
  const datos = GIMNASIO;
  const ahora = useAhora();
  const [parametros, setParametros] = useSearchParams();
  const { pathname, search } = useLocation();
  const mapaOculto = parametros.get('mapa') === 'oculto';
  const [mapaIniciado, setMapaIniciado] = useState(!mapaOculto);
  const filtros = Object.fromEntries(CLAVES.map((clave) => [clave, parametros.get(clave) || '']));
  // estado: inactiva | lista | denegada | no-disponible
  const [ubicacion, setUbicacion] = useState(UBICACION_INICIAL);
  const [catalogo, setCatalogo] = useState({ regiones: [], comunas: [], servicios: SERVICIOS });
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState(null);
  const [enElMapa, setEnElMapa] = useState(null);
  // Elegido y resaltado guardan la búsqueda a la que pertenecen: al cambiar de página o de filtros se descartan solos.
  const [seleccion, setSeleccion] = useState(null);
  const [resaltado, setResaltado] = useState(null);
  const comoLlegar = useComoLlegar();

  useEffect(() => {
    let activo = true;
    obtenerComunasEstablecimientos()
      .then((respuesta) => activo && setCatalogo({ regiones: respuesta.regiones ?? [], comunas: respuesta.comunas, servicios: SERVICIOS }))
      .catch(() => {});
    return () => { activo = false; };
  }, []);

  // Si la persona ya dio permiso antes, se ordena por cercanía sin volver a preguntar.
  useEffect(() => {
    let activo = true;
    ubicacionSiHayPermiso().then((coords) => { if (activo && coords) setUbicacion({ estado: 'lista', coords, mensaje: '' }); });
    return () => { activo = false; };
  }, []);

  // Una distancia o «Más cercanos» sin ubicación disponible: se pide al navegador, como en el buscador de profesionales.
  const necesitaUbicacion = Boolean(filtros.distancia) || filtros.orden === 'cercania';
  // 03-12-2026: también al tocar «Ir a mi ubicación» en la esquina del mapa, sin aplicar un filtro.
  const [ubicacionDelMapa, setUbicacionDelMapa] = useState(false);
  const pidiendoUbicacion = (necesitaUbicacion || ubicacionDelMapa) && ubicacion.estado === 'inactiva';
  useEffect(() => {
    if (!pidiendoUbicacion) return undefined;
    let activo = true;
    obtenerUbicacion()
      .then((coords) => activo && setUbicacion({ estado: 'lista', coords, mensaje: '' }))
      .catch((error) => activo && setUbicacion({ estado: error.motivo || 'no-disponible', coords: null, mensaje: error.message }));
    return () => { activo = false; };
  }, [pidiendoUbicacion]);

  // Sin ubicación, la distancia y el orden por cercanía no se envían. Con ubicación y sin orden elegido, van los más
  // cercanos primero (como antes de esta revisión).
  const coords = ubicacion.estado === 'lista' ? ubicacion.coords : null;
  const ordenElegido = filtros.orden === 'cercania' && !coords ? '' : filtros.orden;
  const ordenVisible = ordenElegido || (coords ? 'cercania' : 'nombre');
  const consulta = {
    q: filtros.q, region: filtros.region, comuna: filtros.comuna, servicio: filtros.servicio, calificacion: filtros.calificacion,
    distancia: coords ? filtros.distancia : '', pagina: filtros.pagina, orden: ordenElegido,
  };
  const clave = JSON.stringify([consulta, coords, intento]);
  const cargando = pidiendoUbicacion || resultado?.clave !== clave;

  useEffect(() => {
    if (pidiendoUbicacion) return undefined;
    let activo = true;
    const [consultaActual, coordsActuales] = JSON.parse(clave);
    buscarEstablecimientos(consultaActual, coordsActuales)
      .then((respuesta) => activo && setResultado({ clave, ...respuesta }))
      .catch((error) => activo && setResultado({ clave, error: error.message }));
    return () => { activo = false; };
  }, [clave, pidiendoUbicacion]);

  // El mapa: todos los gimnasios de la búsqueda, sin página ni orden.
  const claveMapa = JSON.stringify([{ ...consulta, pagina: '', orden: '' }, coords, intento]);
  useEffect(() => {
    if (pidiendoUbicacion || mapaOculto) return undefined;
    let activo = true;
    const [consultaActual, coordsActuales] = JSON.parse(claveMapa);
    buscarEstablecimientosMapa(consultaActual, coordsActuales)
      .then((respuesta) => activo && setEnElMapa({ clave: claveMapa, ...respuesta }))
      .catch(() => activo && setEnElMapa({ clave: claveMapa, establecimientos: null }));
    return () => { activo = false; };
  }, [claveMapa, pidiendoUbicacion, mapaOculto]);

  // En celular, «Ver en el mapa» sube al mapa y tocar un marcador muestra su detalle debajo.
  useEffect(() => {
    if (!seleccion) return;
    const behavior = movimientoSuave() ? 'smooth' : 'auto';
    if (!window.matchMedia?.(DOS_COLUMNAS).matches) {
      const columna = document.querySelector('.buscador__mapa:not([hidden])');
      if (seleccion.origen === 'lista') columna?.scrollIntoView?.({ behavior, block: 'start' });
      else columna?.querySelector('.detalle-mapa')?.scrollIntoView?.({ behavior, block: 'nearest' });
      return;
    }
    if (seleccion.origen === 'mapa') document.getElementById(`establecimiento-${seleccion.id}`)?.scrollIntoView?.({ behavior, block: 'nearest' });
  }, [seleccion]);

  const actualizar = (cambios) => {
    const siguiente = new URLSearchParams(parametros);
    for (const [nombre, valor] of Object.entries(cambios)) {
      if (valor) siguiente.set(nombre, valor); else siguiente.delete(nombre);
    }
    // Cualquier cambio de filtros vuelve a la primera página.
    if (!('pagina' in cambios)) siguiente.delete('pagina');
    setParametros(siguiente);
  };
  const reintentarUbicacion = () => setUbicacion(UBICACION_INICIAL);
  const pedirUbicacionDelMapa = () => {
    setUbicacionDelMapa(true);
    if (ubicacion.estado !== 'lista') reintentarUbicacion();
  };
  const cambiarFiltros = (cambios) => {
    // Elegir otra vez una opción por cercanía después de un rechazo vuelve a pedir la ubicación.
    if ((cambios.distancia || cambios.orden === 'cercania') && ubicacion.estado !== 'lista') reintentarUbicacion();
    actualizar(cambios);
  };
  // Limpiar los filtros no vuelve a mostrar un mapa que la persona ocultó.
  const limpiar = () => setParametros(mapaOculto ? { mapa: 'oculto' } : {});
  const cerrarPanel = () => setPanelAbierto(false);
  const buscar = (evento) => {
    evento.preventDefault();
    actualizar({ q: new FormData(evento.currentTarget).get('q').trim() });
  };
  const cambiarPagina = (numero) => {
    actualizar({ pagina: numero > 1 ? String(numero) : '' });
    document.getElementById('resultados')?.scrollIntoView?.({ behavior: movimientoSuave() ? 'smooth' : 'auto', block: 'start' });
  };
  // Mostrar u ocultar el mapa no repite la búsqueda: conserva filtros, orden y página.
  const mostrarMapa = (mostrar) => {
    const siguiente = new URLSearchParams(parametros);
    if (mostrar) siguiente.delete('mapa'); else siguiente.set('mapa', 'oculto');
    if (mostrar) setMapaIniciado(true);
    setParametros(siguiente);
  };
  // «Nombre (A-Z)» con ubicación se guarda en la URL, porque sin orden elegido van los más cercanos.
  const cambiarOrden = (valor) => cambiarFiltros({ orden: valor === 'nombre' && !coords ? '' : valor });

  const activos = [
    ...(filtros.q ? [{ clave: 'q', texto: `“${filtros.q}”` }] : []),
    ...FILTROS.filter((nombre) => filtros[nombre]).map((nombre) => ({ clave: nombre, texto: etiquetaFiltro(nombre, filtros[nombre]) })),
  ];
  const cantidadFiltros = FILTROS.filter((nombre) => filtros[nombre]).length;
  // Mientras llega una búsqueda nueva se dejan los resultados anteriores, atenuados, para que la página no salte.
  const actualizando = cargando && Boolean(resultado?.establecimientos?.length);
  const vigente = cargando && !actualizando ? null : resultado;
  const listo = Boolean(vigente) && !vigente.error;
  const establecimientos = listo ? vigente.establecimientos : SIN_RESULTADOS;
  const todosEnMapa = (enElMapa?.clave === claveMapa && enElMapa.establecimientos) || establecimientos;
  // Sin resultados se muestra solo el estado vacío, no un mapa vacío al lado.
  const mapaVisible = !mapaOculto && establecimientos.length > 0;
  // Revisión del PO del 01-12-2026: lo elegido en el mapa depende de la búsqueda y los filtros, no de la página: al cambiar
  // de página solo cambia la lista; el mapa, el detalle y la ruta se quedan como estaban.
  const deEstaBusqueda = (marca) => (marca && listo && marca.clave === claveMapa ? marca.id : null);
  const seleccionadoId = deEstaBusqueda(seleccion);
  const resaltadoId = deEstaBusqueda(resaltado);
  const seleccionado = todosEnMapa.find((e) => e.id === seleccionadoId) || establecimientos.find((e) => e.id === seleccionadoId) || null;
  // El mapa también tiene los gimnasios de otras páginas. Si se elige uno de esos, su tarjeta va al principio de la lista visible.
  const gimnasiosVisibles = seleccionado && !establecimientos.some(({ id }) => id === seleccionadoId)
    ? [seleccionado, ...establecimientos] : establecimientos;
  const desde = `${pathname}${search}`;
  const seleccionar = (id, origen) => setSeleccion(id == null ? null : { id, origen, clave: claveMapa });
  const resaltar = (id) => setResaltado(id == null ? null : { id, clave: claveMapa });
  const verEnMapa = (id) => {
    if (id === seleccionadoId && !mapaOculto) { seleccionar(null); return; }
    if (mapaOculto) mostrarMapa(true);
    seleccionar(id, 'lista');
  };
  const verEnLista = () => {
    const tarjeta = document.getElementById(`establecimiento-${seleccionadoId}`);
    tarjeta?.focus({ preventScroll: true });
    tarjeta?.scrollIntoView?.({ behavior: movimientoSuave() ? 'smooth' : 'auto', block: 'start' });
  };
  // Al cerrar el detalle o elegir otro gimnasio, la ruta anterior se quita del mapa.
  const { quitar: quitarRuta, destino: destinoRuta } = comoLlegar;
  useEffect(() => {
    if (destinoRuta && destinoRuta.clave !== `gimnasio-${seleccionadoId}`) quitarRuta();
  }, [seleccionadoId, destinoRuta, quitarRuta]);

  let contenido;
  if (!vigente) {
    contenido = <p className="buscador__estado" role="status">Cargando {datos.plural}…</p>;
  } else if (vigente.error) {
    contenido = (
      <div className="buscador__estado">
        <Alerta>{vigente.error}</Alerta>
        <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
      </div>
    );
  } else if (!establecimientos.length) {
    contenido = activos.length || filtros.pagina ? (
      <EstadoVacio nivel={2} icono="buscar" titulo={`No encontramos ${datos.plural} con esos filtros`}
        accion={<button type="button" className="boton boton--secundario boton--compacto" onClick={limpiar}>Limpiar filtros</button>}>
        Prueba con otra búsqueda, otra comuna u otro servicio, o amplía la distancia.
      </EstadoVacio>
    ) : (
      <EstadoVacio nivel={2} icono={datos.icono} titulo={`Aún no hay ${datos.plural} para mostrar`}>
        Cuando se registren {datos.plural} en FitSearch, aparecerán aquí con su horario, sus servicios y su ubicación en el mapa.
      </EstadoVacio>
    );
  } else {
    const { pagina, totalPaginas, hayMas } = vigente;
    contenido = (
      <>
        <h2 className="solo-lector">Resultados</h2>
        <div className="buscador__lista">
          {gimnasiosVisibles.map((establecimiento) => (
            <TarjetaEstablecimiento key={establecimiento.id} establecimiento={establecimiento} desde={desde} ahora={ahora}
              seleccionado={establecimiento.id === seleccionadoId} resaltado={establecimiento.id === resaltadoId}
              onResaltar={mapaVisible ? resaltar : undefined} onVerEnMapa={enMapa(establecimiento) ? () => verEnMapa(establecimiento.id) : undefined} />
          ))}
        </div>
        {totalPaginas > 1 && (
          <nav className="paginacion" aria-label="Páginas de resultados">
            <button type="button" className="boton boton--secundario boton--compacto" disabled={pagina === 1} onClick={() => cambiarPagina(pagina - 1)}>Anterior</button>
            <span>Página {pagina} de {totalPaginas}</span>
            <button type="button" className="boton boton--secundario boton--compacto" disabled={!hayMas} onClick={() => cambiarPagina(pagina + 1)}>Siguiente</button>
          </nav>
        )}
      </>
    );
  }

  let contador = '';
  if (pidiendoUbicacion) contador = 'Buscando tu ubicación…';
  else if (actualizando) contador = 'Actualizando resultados…';
  // Sin resultados, el estado vacío ya lo dice: no se repite «0 gimnasios encontrados».
  else if (listo && vigente.total > 0) {
    const { total } = vigente;
    contador = `${total} ${total === 1 ? `${datos.singular} encontrado` : `${datos.plural} encontrados`}`;
  }

  return (
    <section className="buscador establecimientos" aria-labelledby="titulo-establecimientos">
      <div className={`buscador__vista${mapaVisible ? ' buscador__vista--con-mapa' : ''}`}>
        {/* Primera vista (03-12-2026): desde 64rem la cabecera, los accesos y la lista van en la columna izquierda y el mapa
            ocupa la derecha desde arriba, con el alto de la pantalla. En celular la columna no forma caja y el mapa queda
            bajo la búsqueda, antes de la lista (Profesionales.css). */}
        <div className="buscador__columna">
          <header className="buscador__cabecera">
            <h1 id="titulo-establecimientos">{datos.titulo}</h1>
            <p>{datos.bajada}</p>
            <form className="buscador__formulario" role="search" onSubmit={buscar} key={filtros.q}>
              <label htmlFor="busqueda-gimnasios" className="solo-lector">Buscar gimnasios</label>
              <span className="buscador__campo">
                <Icono nombre="buscar" tamano={20} />
                <input id="busqueda-gimnasios" name="q" type="search" defaultValue={filtros.q} maxLength={busqueda.max}
                  placeholder="Nombre, dirección, comuna o tipo (boxeo, crossfit…)" autoComplete="off" />
              </span>
              <button type="submit" className="boton boton--principal boton--compacto">Buscar</button>
            </form>
          </header>

          <PanelFiltros id="panel-filtros" abierto={panelAbierto} onCerrar={cerrarPanel} filtros={filtros} catalogo={catalogo}
            ubicacion={{ estado: ubicacion.estado, buscando: pidiendoUbicacion }} onCambiar={cambiarFiltros} onLimpiar={limpiar}
            total={listo && !actualizando ? vigente.total : undefined} hayFiltros={activos.length > 0} campos={FILTROS} etiquetas={ETIQUETAS_FILTRO} />

          <div className="buscador__resultados" id="resultados">
            <div className="buscador__barra">
              <p className="buscador__contador" role="status">{contador}</p>
              <div className="buscador__controles">
                <button type="button" className="boton boton--secundario boton--compacto buscador__alternar-mapa" onClick={() => mostrarMapa(mapaOculto)}>
                  <Icono nombre="pin" tamano={18} /> {mapaOculto ? 'Mostrar mapa' : 'Ocultar mapa'}
                </button>
                <button type="button" className="boton boton--secundario boton--compacto buscador__boton-filtros" aria-expanded={panelAbierto}
                  aria-controls="panel-filtros" onClick={() => setPanelAbierto(true)}>
                  <Icono nombre="filtro" tamano={18} /> Filtros{cantidadFiltros ? ` (${cantidadFiltros})` : ''}
                </button>
                <label className="buscador__orden">
                  <span>Ordenar por</span>
                  <select className="campo__control" value={ordenVisible} onChange={(evento) => cambiarOrden(evento.target.value)}>
                    {ordenes.map(({ valor, etiqueta }) => <option key={valor} value={valor}>{etiqueta}</option>)}
                  </select>
                </label>
              </div>
            </div>

            {activos.length > 0 && (
              <div className="chips" role="group" aria-label="Filtros aplicados">
                {activos.map(({ clave: nombre, texto }) => (
                  <button key={nombre} type="button" className="chip" aria-label={`Quitar filtro: ${texto}`} onClick={() => actualizar({ [nombre]: '' })}>
                    {texto} <Icono nombre="cerrar" tamano={14} />
                  </button>
                ))}
                <button type="button" className="boton-texto" onClick={limpiar}>Limpiar filtros</button>
              </div>
            )}

            {necesitaUbicacion && ubicacion.mensaje && (
              <Alerta tipo="info">
                {ubicacion.mensaje}{' '}
                <button type="button" className="boton-texto" onClick={reintentarUbicacion}>Intentar de nuevo</button>
              </Alerta>
            )}

            <div className={`buscador__contenido${actualizando ? ' buscador__contenido--actualizando' : ''}`} aria-busy={actualizando}>
              {contenido}
            </div>
          </div>
        </div>

        {/* El mapa se monta una vez y al ocultarlo solo se esconde: volver a mostrarlo no descarga MapLibre de nuevo. */}
        {mapaIniciado && (
          <div className="buscador__mapa" hidden={!mapaVisible}>
            <MapaProfesionales profesionales={todosEnMapa} visible={mapaVisible} seleccionadoId={seleccionadoId} resaltadoId={resaltadoId}
              centrar={seleccion?.origen === 'lista' && seleccionadoId != null ? seleccion : null}
              onSeleccionar={(id) => seleccionar(id, 'mapa')} onResaltar={resaltar}
              describir={describir} titulo={`${datos.titulo} en el mapa`} plural={datos.plural} ruta={comoLlegar.lineaEnMapa}
              miUbicacion={coords} estadoUbicacion={ubicacion.estado} ubicando={pidiendoUbicacion} onPedirUbicacion={pedirUbicacionDelMapa} />
            {/* Si no se pudieron traer todos, el mapa muestra los de la página y lo dice (no cambia en silencio). */}
            {enElMapa?.clave === claveMapa && !enElMapa.establecimientos && (
              <p className="texto-secundario mapa-profesionales__nota" role="status">
                No pudimos cargar todos los gimnasios en el mapa: por ahora ves los de esta página.{' '}
                <button type="button" className="boton-texto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
              </p>
            )}
            {enElMapa?.clave === claveMapa && enElMapa.total > todosEnMapa.length && (
              <p className="texto-secundario mapa-profesionales__nota">El mapa muestra los primeros {todosEnMapa.length} de {enElMapa.total}. Usa los filtros para acotar la búsqueda.</p>
            )}
            {seleccionado ? (
              <DetalleEstablecimiento key={seleccionado.id} establecimiento={seleccionado} desde={desde} ahora={ahora}
                onCerrar={() => seleccionar(null)} onVerEnLista={verEnLista} comoLlegar={comoLlegar} />
            ) : (
              <p className="buscador__pista">
                <Icono nombre="pin" tamano={16} /> Elige un marcador o «Ver en el mapa» en una tarjeta para ver aquí su detalle.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
