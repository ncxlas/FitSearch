import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import reglas from '@shared/reglas.json';
import Alerta from '../components/Alerta.jsx';
import EstadoVacio from '../components/EstadoVacio.jsx';
import Icono from '../components/Icono.jsx';
import PanelFiltros from '../components/profesionales/PanelFiltros.jsx';
import TarjetaProfesional from '../components/profesionales/TarjetaProfesional.jsx';
import MapaProfesionales from '../components/profesionales/MapaProfesionales.jsx';
import DetalleEnMapa from '../components/profesionales/DetalleEnMapa.jsx';
import { useComoLlegar } from '../components/mapa/useComoLlegar.js';
import VentanaAntesDeElegir, { ListaConsejos } from '../components/profesionales/AntesDeElegir.jsx';
import { useSesion } from '../context/SesionContext.jsx';
import { enMapa } from '../components/profesionales/ubicacionMapa.js';
import { buscarProfesionales, buscarProfesionalesMapa, obtenerFiltros } from '../services/profesional.service.js';
import { obtenerPerfil } from '../services/perfil.service.js';
import { obtenerUbicacion, ubicacionSiHayPermiso } from '../services/ubicacion.js';
import './Profesionales.css';

// Parámetros de la URL: la búsqueda se puede compartir y el buscador del Inicio llega con ?q=.
const CLAVES = ['q', 'especialidad', 'region', 'comuna', 'distancia', 'calificacion', 'modalidad', 'disponible', 'orden', 'pagina'];
const FILTROS = ['especialidad', 'region', 'comuna', 'distancia', 'calificacion', 'modalidad', 'disponible'];
const { ordenes, filtroModalidad, busqueda } = reglas.profesionales;
const UBICACION_INICIAL = { estado: 'inactiva', coords: null, mensaje: '' };
const SIN_RESULTADOS = [];
// Accesos rápidos por especialidad sobre los filtros (SC-27): las primeras del catálogo y «+N más» para el resto.
const ESPECIALIDADES_VISIBLES = 3;
const ICONOS_ESPECIALIDAD = {
  'Entrenamiento personal': 'mancuerna', Kinesiología: 'actividad', 'Medicina deportiva': 'medico', Nutrición: 'comida',
  'Psicología deportiva': 'chat',
};
// Desde este ancho la lista y el mapa van lado a lado (Profesionales.css); antes, el mapa va arriba de la lista.
const DOS_COLUMNAS = '(min-width: 64rem)';

function etiquetaFiltro(clave, valor) {
  if (clave === 'region') return `Región: ${valor}`;
  if (clave === 'distancia') return `Hasta ${valor} km`;
  if (clave === 'calificacion') return `${valor} estrellas o más`;
  if (clave === 'modalidad') return filtroModalidad.find((opcion) => opcion.valor === valor)?.etiqueta || valor;
  if (clave === 'disponible') return `Con horas: ${(reglas.agenda.filtroDisponible.find((opcion) => opcion.valor === valor)?.etiqueta || valor).toLowerCase()}`;
  return valor;
}
const movimientoSuave = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Buscador de profesionales con texto, filtros, orden y páginas (FS-HU-03, FS-HU-05, FS-HU-22), con la lista y el mapa
// juntos (FS-HU-06, SC-27): elegir un marcador muestra su detalle bajo el mapa y marca su tarjeta; «Ver en el mapa» en
// una tarjeta hace lo mismo desde la lista. El mapa se puede ocultar (?mapa=oculto) y la lista ocupa todo el ancho.
export default function Profesionales() {
  const [parametros, setParametros] = useSearchParams();
  const { sesion } = useSesion();
  const mapaOculto = parametros.get('mapa') === 'oculto';
  const [mapaIniciado, setMapaIniciado] = useState(!mapaOculto);
  const { pathname, search } = useLocation();
  const filtros = Object.fromEntries(CLAVES.map((clave) => [clave, parametros.get(clave) || '']));
  const necesitaUbicacion = Boolean(filtros.distancia) || filtros.orden === 'cercania';
  // estado: inactiva | lista | denegada | no-disponible
  const [ubicacion, setUbicacion] = useState(UBICACION_INICIAL);
  const [catalogo, setCatalogo] = useState({ especialidades: [], regiones: [], comunas: [] });
  // Objetivo del perfil (FS-HU-18): sugiere las especialidades que lo atienden (09-11-2026).
  const [objetivo, setObjetivo] = useState(null);
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [todasEspecialidades, setTodasEspecialidades] = useState(false);
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState(null);
  // Elegido y resaltado guardan la búsqueda a la que pertenecen: al cambiar de página o de filtros se descartan solos.
  const [seleccion, setSeleccion] = useState(null);
  const [resaltado, setResaltado] = useState(null);
  // Revisión del PO del 01-12-2026: el mapa muestra todos los resultados de la búsqueda (no solo los de la página) y
  // cambia con cada filtro; «Cómo llegar» traza la ruta en este mismo mapa.
  const [enElMapa, setEnElMapa] = useState(null);
  const comoLlegar = useComoLlegar();

  useEffect(() => {
    let activo = true;
    obtenerFiltros().then((datos) => activo && setCatalogo(datos)).catch(() => {});
    obtenerPerfil().then((perfil) => activo && setObjetivo(perfil.objetivos?.objetivoPrincipal || null)).catch(() => {});
    return () => { activo = false; };
  }, []);

  // Si la persona ya dio permiso antes, se muestran las distancias sin volver a preguntar.
  useEffect(() => {
    let activo = true;
    ubicacionSiHayPermiso().then((coords) => { if (activo && coords) setUbicacion({ estado: 'lista', coords, mensaje: '' }); });
    return () => { activo = false; };
  }, []);

  // Una distancia o "Más cercanos" sin ubicación disponible: se pide al navegador (FS-HU-05).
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

  // Sin ubicación, la distancia y el orden por cercanía no se envían (escenario 2 de FS-HU-05: se ofrece la comuna).
  const coords = ubicacion.estado === 'lista' ? ubicacion.coords : null;
  const consulta = {
    ...filtros,
    distancia: coords ? filtros.distancia : '',
    orden: !coords && filtros.orden === 'cercania' ? '' : filtros.orden,
  };
  const clave = JSON.stringify([consulta, coords, intento]);
  const cargando = pidiendoUbicacion || resultado?.clave !== clave;

  useEffect(() => {
    if (pidiendoUbicacion) return undefined;
    let activo = true;
    const [consultaActual, coordsActuales] = JSON.parse(clave);
    buscarProfesionales(consultaActual, coordsActuales)
      .then((respuesta) => activo && setResultado({ clave, ...respuesta }))
      .catch((error) => activo && setResultado({ clave, error: error.message }));
    return () => { activo = false; };
  }, [clave, pidiendoUbicacion]);

  // Los resultados del mapa no dependen de la página ni del orden: solo de la búsqueda y los filtros.
  const claveMapa = JSON.stringify([{ ...consulta, pagina: '', orden: '' }, coords, intento]);
  useEffect(() => {
    if (pidiendoUbicacion || mapaOculto) return undefined;
    let activo = true;
    const [consultaActual, coordsActuales] = JSON.parse(claveMapa);
    buscarProfesionalesMapa(consultaActual, coordsActuales)
      .then((respuesta) => activo && setEnElMapa({ clave: claveMapa, ...respuesta }))
      .catch(() => activo && setEnElMapa({ clave: claveMapa, profesionales: null }));
    return () => { activo = false; };
  }, [claveMapa, pidiendoUbicacion, mapaOculto]);

  // Al elegir a alguien, su detalle (bajo el mapa) tiene que quedar a la vista.
  useEffect(() => {
    const detalle = seleccion && document.querySelector('.buscador__mapa:not([hidden]) .detalle-mapa');
    if (!detalle) return;
    const behavior = movimientoSuave() ? 'smooth' : 'auto';
    const columna = detalle.parentElement;
    if (!window.matchMedia?.(DOS_COLUMNAS).matches) {
      if (seleccion.origen === 'lista') columna.scrollIntoView?.({ behavior, block: 'start' });
      else detalle.scrollIntoView?.({ behavior, block: 'nearest' });
      return;
    }
    // Se baja la página lo justo para ver el detalle entero. Lado a lado basta con poco: la columna del mapa queda fija
    // arriba al bajar. Si se eligió en el mapa, también se trae su tarjeta, sin subir tanto que la columna se suelte.
    const margen = 16;
    const piso = window.innerHeight - (document.querySelector('.barra-inferior')?.offsetHeight || 0) - margen;
    let desplazar = Math.max(0, detalle.getBoundingClientRect().bottom - piso);
    const tarjeta = seleccion.origen === 'mapa' && document.getElementById(`profesional-${seleccion.id}`);
    if (tarjeta) {
      const techo = parseFloat(getComputedStyle(columna).top) || 0;
      const { top, bottom } = tarjeta.getBoundingClientRect();
      if (bottom > piso) desplazar = Math.max(desplazar, bottom - piso);
      else if (top < techo + margen && !desplazar) {
        const sinSoltarColumna = techo - columna.parentElement.getBoundingClientRect().top;
        desplazar = Math.max(top - techo - margen, -Math.max(0, sinSoltarColumna));
      }
    }
    if (desplazar) window.scrollBy({ top: desplazar, behavior });
  }, [seleccion]);

  const actualizar = (cambios) => {
    const siguiente = new URLSearchParams(parametros);
    for (const [nombre, valor] of Object.entries(cambios)) {
      if (valor) siguiente.set(nombre, valor); else siguiente.delete(nombre);
    }
    // Cualquier cambio de búsqueda vuelve a la primera página.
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
    // Con "reducir movimiento" activado en el sistema, el salto a los resultados es directo, sin desplazamiento animado.
    document.getElementById('resultados')?.scrollIntoView?.({ behavior: movimientoSuave() ? 'smooth' : 'auto', block: 'start' });
  };
  // Mostrar u ocultar el mapa no repite la búsqueda: conserva filtros, orden y página.
  const mostrarMapa = (mostrar) => {
    const siguiente = new URLSearchParams(parametros);
    if (mostrar) siguiente.delete('mapa'); else siguiente.set('mapa', 'oculto');
    if (mostrar) setMapaIniciado(true);
    setParametros(siguiente);
  };

  const activos = [
    ...(filtros.q ? [{ clave: 'q', texto: `“${filtros.q}”` }] : []),
    ...FILTROS.filter((nombre) => filtros[nombre]).map((nombre) => ({ clave: nombre, texto: etiquetaFiltro(nombre, filtros[nombre]) })),
  ];
  const cantidadFiltros = FILTROS.filter((nombre) => filtros[nombre]).length;
  // Mientras llega una búsqueda nueva se dejan los resultados anteriores, atenuados, en vez de cambiarlos por
  // "Cargando…": así la página no salta con cada filtro, página u orden.
  const actualizando = cargando && Boolean(resultado?.profesionales?.length);
  const vigente = cargando && !actualizando ? null : resultado;
  const listo = Boolean(vigente) && !vigente.error;
  const profesionales = listo ? vigente.profesionales : SIN_RESULTADOS;
  // En el mapa van todos los de la búsqueda; mientras llegan (o si no se pudieron traer), los de la página.
  const todosEnMapa = (enElMapa?.clave === claveMapa && enElMapa.profesionales) || profesionales;
  // Sin resultados se muestra solo el estado vacío, no un mapa vacío al lado.
  const mapaVisible = !mapaOculto && profesionales.length > 0;
  // Revisión del PO del 01-12-2026: lo elegido en el mapa depende de la búsqueda y los filtros, no de la página: al cambiar
  // de página solo cambia la lista; el mapa, el detalle y la ruta se quedan como estaban.
  const deEstaBusqueda = (marca) => (marca && listo && marca.clave === claveMapa ? marca.id : null);
  const seleccionadoId = deEstaBusqueda(seleccion);
  const resaltadoId = deEstaBusqueda(resaltado);
  const seleccionado = todosEnMapa.find((p) => p.id === seleccionadoId) || profesionales.find((p) => p.id === seleccionadoId) || null;
  // El mapa puede seleccionar a alguien de otra página. Su tarjeta se agrega al principio de la lista visible.
  const profesionalesVisibles = seleccionado && !profesionales.some(({ id }) => id === seleccionadoId)
    ? [seleccionado, ...profesionales] : profesionales;
  // Al cerrar el detalle o elegir a otra persona, la ruta anterior se quita del mapa.
  const { quitar: quitarRuta, destino: destinoRuta } = comoLlegar;
  useEffect(() => {
    if (destinoRuta && !destinoRuta.clave?.startsWith(`profesional-${seleccionadoId}`)) quitarRuta();
  }, [seleccionadoId, destinoRuta, quitarRuta]);
  const desde = `${pathname}${search}`;

  const seleccionar = (id, origen) => setSeleccion(id == null ? null : { id, origen, clave: claveMapa });
  const resaltar = (id) => setResaltado(id == null ? null : { id, clave: claveMapa });
  const verEnMapa = (id) => {
    if (id === seleccionadoId && !mapaOculto) { seleccionar(null); return; }
    if (mapaOculto) mostrarMapa(true);
    seleccionar(id, 'lista');
  };
  const verEnLista = () => {
    const tarjeta = document.getElementById(`profesional-${seleccionadoId}`);
    tarjeta?.focus({ preventScroll: true });
    tarjeta?.scrollIntoView?.({ behavior: movimientoSuave() ? 'smooth' : 'auto', block: 'start' });
  };

  // Accesos por especialidad: si la elegida está entre las escondidas, se muestra igual para que se vea marcada.
  const { especialidades } = catalogo;
  const primeras = todasEspecialidades ? especialidades : especialidades.slice(0, ESPECIALIDADES_VISIBLES);
  const visibles = filtros.especialidad && !primeras.includes(filtros.especialidad) ? [...primeras, filtros.especialidad] : primeras;
  const escondidas = especialidades.filter((valor) => !visibles.includes(valor)).length;
  // Especialidades sugeridas para el objetivo del perfil, solo las que existen en el catálogo y si aún no filtró.
  const sugeridas = (reglas.especialidadesPorObjetivo[objetivo] || []).filter((nombre) => especialidades.includes(nombre));
  const nombreObjetivo = reglas.perfil.objetivoPrincipal.find((opcion) => opcion.valor === objetivo)?.etiqueta;

  let contenido;
  if (!vigente) {
    contenido = <p className="buscador__estado" role="status">Cargando profesionales…</p>;
  } else if (resultado.error) {
    contenido = (
      <div className="buscador__estado">
        <Alerta>{resultado.error}</Alerta>
        <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
      </div>
    );
  } else if (!resultado.profesionales.length) {
    contenido = activos.length || filtros.pagina ? (
      <EstadoVacio nivel={2} icono="buscar" titulo="No encontramos profesionales con esos filtros"
        accion={<button type="button" className="boton boton--secundario boton--compacto" onClick={limpiar}>Limpiar filtros</button>}>
        Prueba con otra búsqueda, amplía la distancia o quita algún filtro.
      </EstadoVacio>
    ) : (
      <EstadoVacio nivel={2} icono="profesional" titulo="Aún no hay profesionales para mostrar">
        Cuando se incorporen fichas profesionales, aparecerán aquí.
      </EstadoVacio>
    );
  } else {
    const { pagina, totalPaginas, hayMas } = resultado;
    contenido = (
      <>
        <h2 className="solo-lector">Resultados de la búsqueda</h2>
        <div className="buscador__lista">
          {profesionalesVisibles.map((profesional) => (
            <TarjetaProfesional key={profesional.id} id={`profesional-${profesional.id}`} profesional={profesional} variante="fila"
              desde={desde} seleccionado={profesional.id === seleccionadoId} resaltado={profesional.id === resaltadoId}
              onResaltar={mapaVisible ? resaltar : undefined}
              onVerEnMapa={enMapa(profesional) ? () => verEnMapa(profesional.id) : undefined} />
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

  return (
    <section className="buscador" aria-labelledby="titulo-profesionales">
      {/* SC-49: los consejos «Antes de elegir» se abren como ventana al entrar, hasta que la persona pida no verlos más. */}
      <VentanaAntesDeElegir usuarioId={sesion.usuario.id} />
      <div className={`buscador__vista${mapaVisible ? ' buscador__vista--con-mapa' : ''}`}>
        {/* Primera vista (03-12-2026): desde 64rem la cabecera, los accesos y la lista van en la columna izquierda y el mapa
            ocupa la derecha desde arriba, con el alto de la pantalla. En celular la columna no forma caja y el mapa queda
            bajo la búsqueda, antes de la lista (Profesionales.css). */}
        <div className="buscador__columna">
          <header className="buscador__cabecera">
            <h1 id="titulo-profesionales">Profesionales</h1>
            <p>Busca por nombre, especialidad o palabra clave y encuentra en el mapa a quienes atienden cerca de ti.</p>
            <form className="buscador__formulario" role="search" onSubmit={buscar} key={filtros.q}>
              <label htmlFor="busqueda-profesionales" className="solo-lector">Buscar profesionales</label>
              <span className="buscador__campo">
                <Icono nombre="buscar" tamano={20} />
                <input id="busqueda-profesionales" name="q" type="search" defaultValue={filtros.q} maxLength={busqueda.max}
                  placeholder="Nombre, especialidad o palabra clave" autoComplete="off" />
              </span>
              <button type="submit" className="boton boton--principal boton--compacto">Buscar</button>
            </form>
          </header>

          {sugeridas.length > 0 && !filtros.especialidad && (
            <p className="sugerencia-objetivo">
              <Icono nombre="diana" tamano={18} />
              <span>Para tu objetivo <strong>«{nombreObjetivo}»</strong> te pueden ayudar:</span>
              {sugeridas.map((nombre) => (
                <button key={nombre} type="button" className="chip" onClick={() => cambiarFiltros({ especialidad: nombre })}>{nombre}</button>
              ))}
            </p>
          )}

          {especialidades.length > 0 && (
            <div className="accesos-especialidad" role="group" aria-label="Especialidades">
              {[['', 'Todas'], ...visibles.map((valor) => [valor, valor])].map(([valor, nombre]) => (
                <button key={valor || 'todas'} type="button" className="acceso-especialidad" aria-pressed={filtros.especialidad === valor}
                  onClick={() => cambiarFiltros({ especialidad: valor })}>
                  <Icono nombre={valor ? ICONOS_ESPECIALIDAD[valor] || 'profesional' : 'grupo'} tamano={18} /> {nombre}
                </button>
              ))}
              {(escondidas > 0 || todasEspecialidades) && (
                <button type="button" className="acceso-especialidad acceso-especialidad--mas" aria-expanded={todasEspecialidades}
                  onClick={() => setTodasEspecialidades(!todasEspecialidades)}>
                  {todasEspecialidades ? 'Ver menos' : `+${escondidas} más`}
                </button>
              )}
            </div>
          )}

          <PanelFiltros id="panel-filtros" abierto={panelAbierto} onCerrar={cerrarPanel} filtros={filtros} catalogo={catalogo}
            ubicacion={{ estado: ubicacion.estado, buscando: pidiendoUbicacion }} onCambiar={cambiarFiltros} onLimpiar={limpiar}
            total={listo && !actualizando ? resultado.total : undefined} hayFiltros={activos.length > 0} />

          <div className="buscador__resultados" id="resultados">
            <div className="buscador__barra">
              <p className="buscador__contador" role="status">
                {actualizando ? 'Actualizando resultados…'
                  : listo && `${resultado.total} ${resultado.total === 1 ? 'profesional encontrado' : 'profesionales encontrados'}`}
              </p>
              <div className="buscador__controles">
                <button type="button" className="boton boton--secundario boton--compacto buscador__alternar-mapa"
                  onClick={() => mostrarMapa(mapaOculto)}>
                  <Icono nombre="pin" tamano={18} /> {mapaOculto ? 'Mostrar mapa' : 'Ocultar mapa'}
                </button>
                <button type="button" className="boton boton--secundario boton--compacto buscador__boton-filtros" aria-expanded={panelAbierto}
                  aria-controls="panel-filtros" onClick={() => setPanelAbierto(true)}>
                  <Icono nombre="filtro" tamano={18} /> Filtros{cantidadFiltros ? ` (${cantidadFiltros})` : ''}
                </button>
                <label className="buscador__orden">
                  <span>Ordenar por</span>
                  <select className="campo__control" value={filtros.orden || 'nombre'}
                    onChange={(evento) => cambiarFiltros({ orden: evento.target.value === 'nombre' ? '' : evento.target.value })}>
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
            <MapaProfesionales profesionales={todosEnMapa} visible={mapaVisible} seleccionadoId={seleccionadoId}
              resaltadoId={resaltadoId} centrar={seleccion?.origen === 'lista' && seleccionadoId != null ? seleccion : null}
              onSeleccionar={(id) => seleccionar(id, 'mapa')} onResaltar={resaltar} ruta={comoLlegar.lineaEnMapa}
              miUbicacion={coords} estadoUbicacion={ubicacion.estado} ubicando={pidiendoUbicacion} onPedirUbicacion={pedirUbicacionDelMapa} />
            {/* Si no se pudieron traer todos, el mapa muestra los de la página y lo dice (no cambia en silencio). */}
            {enElMapa?.clave === claveMapa && !enElMapa.profesionales && (
              <p className="texto-secundario mapa-profesionales__nota" role="status">
                No pudimos cargar todos los profesionales en el mapa: por ahora ves los de esta página.{' '}
                <button type="button" className="boton-texto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
              </p>
            )}
            {enElMapa?.clave === claveMapa && enElMapa.total > todosEnMapa.length && (
              <p className="texto-secundario mapa-profesionales__nota">El mapa muestra los primeros {todosEnMapa.length} de {enElMapa.total}. Usa los filtros para acotar la búsqueda.</p>
            )}
            {seleccionado ? (
              <DetalleEnMapa key={seleccionado.id} profesional={seleccionado} desde={desde}
                onCerrar={() => seleccionar(null)} onVerEnLista={verEnLista} comoLlegar={comoLlegar} />
            ) : (
              <p className="buscador__pista">
                <Icono nombre="pin" tamano={16} /> Elige un marcador o «Ver en el mapa» en una tarjeta para ver aquí su detalle.
              </p>
            )}
          </div>
        )}
      </div>

      <aside className="buscador__ayuda" aria-labelledby="titulo-ayuda">
        <h2 id="titulo-ayuda">Antes de elegir</h2>
        <ListaConsejos />
      </aside>
    </section>
  );
}
