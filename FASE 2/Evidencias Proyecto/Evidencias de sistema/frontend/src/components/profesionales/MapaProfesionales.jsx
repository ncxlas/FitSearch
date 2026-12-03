import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cargarMapLibre, ESTILO_MAPA } from '../../services/mapas.js';
import { ALFILER, cargaDelEstilo, esperarEstilo, plegarAtribucion, TEXTOS_MAPA } from '../../services/cargaMapa.js';
import Icono from '../Icono.jsx';
import { CHILE, enChile, fueraDeChile, kmEntre, puntosDe } from './ubicacionMapa.js';
import './MapaProfesionales.css';

// MapLibre usa [longitud, latitud].
const SANTIAGO = [-70.66, -33.45];
const FUENTE_RUTA = 'ruta-fitsearch';
// Hasta esta distancia del resultado más cercano (la misma región), la ubicación de la persona entra en el encuadre del
// mapa y «Ir a mi ubicación» la muestra junto a ese resultado (03-12-2026).
const CERCA_KM = 100;

// La ubicación de la persona ({ lat, lng }) como punto del mapa; fuera de Chile no se dibuja (el mapa no llega ahí).
const posicionDe = (ubicacion) => (ubicacion && enChile([ubicacion.lng, ubicacion.lat]) ? [ubicacion.lng, ubicacion.lat] : null);

// «Ir a mi ubicación»: el mapa muestra a la persona junto al resultado más cercano, para ver de un vistazo qué tan lejos
// queda. Si no hay ninguno a 100 km o menos, se centra en ella.
function irA(mapa, maplibregl, marcadores, yo) {
  const duracion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 450;
  let cercano = null;
  marcadores.forEach((lista) => lista.forEach(({ posicion }) => {
    if (!cercano || kmEntre(posicion, yo) < kmEntre(cercano, yo)) cercano = posicion;
  }));
  if (cercano && kmEntre(cercano, yo) <= CERCA_KM) {
    const limites = new maplibregl.LngLatBounds();
    limites.extend(yo);
    limites.extend(cercano);
    mapa.fitBounds(limites, { padding: 48, maxZoom: 15, duration: duracion });
  } else {
    mapa.easeTo({ center: yo, zoom: 13, duration: duracion });
  }
}

// Esquina del mapa para el botón «Ir a mi ubicación», bajo los de zoom y con su mismo aspecto (un control de MapLibre).
// El botón lo dibuja React dentro de esta caja.
class EsquinaUbicacion {
  onAdd() {
    this.caja = document.createElement('div');
    this.caja.className = 'maplibregl-ctrl maplibregl-ctrl-group mapa-profesionales__esquina';
    return this.caja;
  }

  onRemove() {
    this.caja.remove();
  }
}

// Texto de cada marcador: quién es y qué hace. Los gimnasios (FS-HU-25) pasan el suyo.
const describirProfesional = (p) => `${p.nombre}, ${p.especialidad}`;

// Cada marcador es un botón: se alcanza con Tab y se elige con Enter o Espacio sin código extra (defecto 28).
function crearAlfiler(p, describir) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'marcador-mapa';
  boton.title = describir(p);
  boton.innerHTML = ALFILER;
  return boton;
}

// Mapa junto a la lista de resultados (FS-HU-06, SC-27). Muestra los profesionales de la página actual; elegir un
// marcador avisa a la página (onSeleccionar), que muestra el detalle bajo el mapa y marca la tarjeta en la lista.
// Pasar el mouse o el foco por un marcador lo resalta junto con su tarjeta (onResaltar), y al revés.
// centrar: selección hecha desde la lista; el mapa se mueve hasta ese marcador.
// visible: el mapa sigue montado al ocultarlo, pero solo dibuja marcadores y encuadra cuando se ve
// (un mapa oculto mide 0 y fitBounds calcularía un zoom equivocado).
// describir, titulo y plural adaptan los textos cuando el mapa muestra gimnasios (FS-HU-25).
// ruta (revisión del PO del 01-12-2026): la línea de «Cómo llegar» ([lng, lat], el primer punto es el origen); se dibuja
// sobre el mapa con un punto azul en la ubicación de la persona y el mapa se encuadra en ella.
// Desde esa misma revisión el mapa recibe todos los resultados de la búsqueda, no solo los de la página.
// Dónde estás (03-12-2026): miUbicacion ({ lat, lng }, redondeada a unos 100 m) se marca con un punto azul, sin aplicar
// filtros, para ver qué hay cerca. Con onPedirUbicacion, la esquina del mapa tiene «Ir a mi ubicación»: si la página aún
// no la tiene, la pide (ubicando mientras el navegador responde; estadoUbicacion dice si no se pudo) y luego lleva el mapa
// hasta la persona.
export default function MapaProfesionales({
  profesionales, visible = true, seleccionadoId = null, resaltadoId = null, centrar = null, onSeleccionar, onResaltar,
  describir = describirProfesional, titulo = 'Profesionales en el mapa', plural = 'profesionales', ruta = null,
  miUbicacion = null, estadoUbicacion = 'inactiva', ubicando = false, onPedirUbicacion = null,
}) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const cargaEstilo = useRef(null);
  const api = useRef(null);
  const marcadores = useRef(new Map());
  // Los marcadores se crean una vez por página de resultados: leen los avisos vigentes desde aquí.
  const avisos = useRef({});
  // Lo último que se encuadró: si la misma búsqueda vuelve con los mismos puntos (por ejemplo, con las distancias), el
  // mapa no se mueve.
  const encuadre = useRef('');
  // Se tocó «Ir a mi ubicación» antes de tenerla: al llegar, el mapa va hasta la persona.
  const irAMiUbicacion = useRef(false);
  const [estado, setEstado] = useState('cargando');
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const [esquina, setEsquina] = useState(null);
  const [pedida, setPedida] = useState(false);
  const sinMapa = profesionales.filter(fueraDeChile);
  const seleccionado = profesionales.find((p) => p.id === seleccionadoId);
  const ubicado = Boolean(posicionDe(miUbicacion));

  useLayoutEffect(() => { avisos.current = { onSeleccionar, onResaltar, describir, onPedirUbicacion }; });

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const maplibregl = await cargarMapLibre();
        if (!vigente) return;
        api.current = maplibregl;
        if (!mapa.current) {
          mapa.current = new maplibregl.Map({
            container: contenedor.current,
            style: ESTILO_MAPA,
            center: SANTIAGO,
            zoom: 11,
            maxBounds: CHILE,
            renderWorldCopies: false,
            attributionControl: { compact: true },
            locale: TEXTOS_MAPA,
          });
          mapa.current.addControl(new maplibregl.NavigationControl({ showCompass: false }));
          if (avisos.current.onPedirUbicacion) {
            const control = new EsquinaUbicacion();
            mapa.current.addControl(control, 'top-right');
            setEsquina(control.caja);
          }
          cargaEstilo.current = cargaDelEstilo(mapa.current);
          plegarAtribucion(mapa.current, contenedor);
        }
        await esperarEstilo(cargaEstilo.current);
        if (!vigente) return;
        setEstado('listo');
        setError('');
      } catch (e) {
        if (vigente) {
          // Un mapa que no terminó de cargar no se recupera solo: se descarta para que «Reintentar mapa» cree uno nuevo.
          // Antes el reintento reutilizaba el mismo mapa y esperaba un load que nunca llegaba (defecto 27).
          mapa.current?.remove();
          mapa.current = null;
          cargaEstilo.current = null;
          encuadre.current = '';
          setEsquina(null);
          setEstado('error');
          setError(e.message);
        }
      }
    })();
    return () => { vigente = false; };
  }, [intento]);

  useEffect(() => {
    if (estado !== 'listo' || !visible) return undefined;
    const maplibregl = api.current;
    // El contenedor pudo estar oculto: se recalcula su tamaño antes de encuadrar.
    mapa.current.resize();
    // SC-49: un marcador por cada lugar donde atiende (el principal y los otros); todos los de un profesional se marcan juntos.
    const creados = new Map();
    const limites = new maplibregl.LngLatBounds();
    let total = 0;
    let primero = null;
    for (const p of profesionales) {
      const puntos = puntosDe(p);
      for (const punto of puntos) {
        limites.extend(punto.posicion);
        total += 1;
        primero ??= punto.posicion;
        const elemento = crearAlfiler(p, avisos.current.describir);
        const marcador = new maplibregl.Marker({ element: elemento, anchor: 'bottom' })
          .setLngLat(punto.posicion)
          .addTo(mapa.current);
        // El lector de pantalla anuncia a quién corresponde el marcador, no «Marcador del mapa» (defecto 29).
        // Se asigna después de addTo porque MapLibre pone ahí su texto genérico. Con varios lugares, dice cuál es.
        const texto = puntos.length > 1 ? `${avisos.current.describir(p)}, ${punto.nombre ?? 'lugar principal'}${punto.comuna ? ` en ${punto.comuna}` : ''}` : avisos.current.describir(p);
        elemento.setAttribute('aria-label', texto);
        elemento.title = texto;
        elemento.addEventListener('click', () => avisos.current.onSeleccionar?.(p.id, punto.lugarId));
        for (const evento of ['mouseenter', 'focus']) elemento.addEventListener(evento, () => avisos.current.onResaltar?.(p.id));
        for (const evento of ['mouseleave', 'blur']) elemento.addEventListener(evento, () => avisos.current.onResaltar?.(null));
        creados.set(p.id, [...(creados.get(p.id) ?? []), { marcador, elemento, posicion: punto.posicion }]);
      }
    }
    marcadores.current = creados;
    // 03-12-2026: si la persona está a 100 km o menos de algún resultado, el encuadre también la incluye.
    const yo = posicionDe(miUbicacion);
    const posiciones = [...creados.values()].flat().map(({ posicion }) => posicion);
    const conmigo = Boolean(yo) && posiciones.some((posicion) => kmEntre(posicion, yo) <= CERCA_KM);
    if (conmigo) limites.extend(yo);
    const firma = JSON.stringify([posiciones, conmigo && yo]);
    if (firma !== encuadre.current) {
      encuadre.current = firma;
      if (total + (conmigo ? 1 : 0) > 1) mapa.current.fitBounds(limites, { padding: 48, maxZoom: 15, duration: 0 });
      else if (total === 1) {
        mapa.current.setCenter(primero);
        mapa.current.setZoom(13);
      }
      else { mapa.current.setCenter(SANTIAGO); mapa.current.setZoom(11); }
    }
    return () => {
      creados.forEach((lista) => lista.forEach(({ marcador }) => marcador.remove()));
      marcadores.current = new Map();
    };
  }, [profesionales, estado, visible, miUbicacion]);

  // Declarado después de crear los marcadores: con una página nueva, marca los recién creados.
  useEffect(() => {
    marcadores.current.forEach((lista, id) => lista.forEach(({ elemento }) => {
      elemento.classList.toggle('marcador-mapa--seleccionado', id === seleccionadoId);
      elemento.classList.toggle('marcador-mapa--resaltado', id === resaltadoId);
      elemento.setAttribute('aria-pressed', String(id === seleccionadoId));
    }));
  }, [seleccionadoId, resaltadoId, profesionales, estado, visible, miUbicacion]);

  // «Ver en el mapa» desde una tarjeta: el mapa se desliza hasta el marcador (sin animación si se pidió reducir movimiento).
  // SC-49: con varios lugares, encuadra todos los de ese profesional.
  useEffect(() => {
    const destino = centrar && marcadores.current.get(centrar.id);
    if (!destino?.length || estado !== 'listo' || !visible) return;
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (destino.length > 1) {
      const limites = new api.current.LngLatBounds();
      destino.forEach(({ posicion }) => limites.extend(posicion));
      mapa.current.fitBounds(limites, { padding: 64, maxZoom: 14, duration: reducido ? 0 : 450 });
      return;
    }
    mapa.current.easeTo({ center: destino[0].posicion, zoom: Math.max(mapa.current.getZoom(), 13), duration: reducido ? 0 : 450 });
  }, [centrar, estado, visible, profesionales]);

  // «Cómo llegar»: la línea de la ruta (un borde blanco bajo una línea azul) y el punto de partida. Declarado después de
  // los marcadores, para que el encuadre de la ruta gane al de los resultados.
  useEffect(() => {
    if (estado !== 'listo' || !visible || !ruta?.length) return undefined;
    const maplibregl = api.current;
    const actual = mapa.current;
    actual.addSource(FUENTE_RUTA, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ruta } } });
    actual.addLayer({ id: `${FUENTE_RUTA}-borde`, type: 'line', source: FUENTE_RUTA, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9 } });
    actual.addLayer({ id: `${FUENTE_RUTA}-linea`, type: 'line', source: FUENTE_RUTA, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1a73e8', 'line-width': 5 } });
    const punto = document.createElement('div');
    punto.className = 'marcador-origen';
    punto.setAttribute('role', 'img');
    punto.setAttribute('aria-label', 'Tu ubicación aproximada');
    const origen = new maplibregl.Marker({ element: punto }).setLngLat(ruta[0]).addTo(actual);
    const limites = new maplibregl.LngLatBounds();
    ruta.forEach((coordenada) => limites.extend(coordenada));
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    actual.fitBounds(limites, { padding: 56, maxZoom: 16, duration: reducido ? 0 : 500 });
    return () => {
      origen.remove();
      for (const capa of [`${FUENTE_RUTA}-linea`, `${FUENTE_RUTA}-borde`]) if (actual.getLayer?.(capa)) actual.removeLayer(capa);
      if (actual.getSource?.(FUENTE_RUTA)) actual.removeSource(FUENTE_RUTA);
    };
    // miUbicacion: si llega con la ruta a la vista, el encuadre de los resultados no le gana al de la ruta.
  }, [ruta, estado, visible, miUbicacion]);

  // «Estás aquí» (03-12-2026): un punto azul en la ubicación aproximada de la persona, para ver sin aplicar filtros qué
  // tiene cerca. Durante «Cómo llegar» el punto lo pone la ruta.
  useEffect(() => {
    const yo = posicionDe(miUbicacion);
    if (estado !== 'listo' || !visible || !yo || ruta?.length) return undefined;
    const punto = document.createElement('div');
    punto.className = 'marcador-origen marcador-origen--yo';
    punto.setAttribute('role', 'img');
    punto.setAttribute('aria-label', 'Estás aquí (ubicación aproximada)');
    punto.title = 'Estás aquí (ubicación aproximada)';
    const marcador = new api.current.Marker({ element: punto }).setLngLat(yo).addTo(mapa.current);
    return () => marcador.remove();
  }, [miUbicacion, ruta, estado, visible]);

  // Declarado después de los marcadores: si se tocó «Ir a mi ubicación» antes de tenerla, al llegar el mapa va hasta ahí.
  useEffect(() => {
    const yo = posicionDe(miUbicacion);
    if (!irAMiUbicacion.current || !yo || estado !== 'listo' || !visible) return;
    irAMiUbicacion.current = false;
    irA(mapa.current, api.current, marcadores.current, yo);
  }, [miUbicacion, estado, visible]);

  const tocarMiUbicacion = () => {
    setPedida(true);
    const yo = posicionDe(miUbicacion);
    if (yo) {
      irA(mapa.current, api.current, marcadores.current, yo);
      return;
    }
    if (miUbicacion) return;
    irAMiUbicacion.current = true;
    onPedirUbicacion?.();
  };
  let avisoUbicacion = '';
  if (pedida && !ubicando) {
    if (miUbicacion && !ubicado) avisoUbicacion = 'Tu ubicación está fuera de Chile, así que no aparece en el mapa.';
    else if (estadoUbicacion === 'denegada') avisoUbicacion = 'Activa el permiso de ubicación en tu navegador y vuelve a tocar el botón de la esquina.';
    else if (estadoUbicacion === 'no-disponible') avisoUbicacion = 'No pudimos obtener tu ubicación. Vuelve a tocar el botón de la esquina para intentarlo de nuevo.';
  }
  const textoMiUbicacion = ubicando ? 'Buscando tu ubicación…' : 'Ir a mi ubicación';

  // Declarado al final: al desmontar, React limpia los marcadores antes de destruir el mapa.
  useEffect(() => () => {
    mapa.current?.remove();
    mapa.current = null;
    cargaEstilo.current = null;
  }, []);
  return (
    <section className="mapa-profesionales" aria-label={titulo}>
      {estado === 'cargando' && <p className="mapa-profesionales__aviso" role="status">Cargando mapa…</p>}
      {error && (
        <p className="mapa-profesionales__aviso" role="alert">
          {error}{' '}
          <button
            className="boton-texto"
            type="button"
            onClick={() => {
              setEstado('cargando');
              setError('');
              setIntento((i) => i + 1);
            }}
          >
            Reintentar mapa
          </button>
        </p>
      )}
      <div
        className="mapa-profesionales__mapa"
        ref={contenedor}
        aria-label="Mapa de todos los resultados de la búsqueda"
        hidden={estado === 'error'}
      />
      {esquina && onPedirUbicacion && createPortal(
        <button type="button" className={`mapa-profesionales__mi-ubicacion${ubicado ? ' mapa-profesionales__mi-ubicacion--activa' : ''}`}
          aria-label={textoMiUbicacion} title={textoMiUbicacion} aria-busy={ubicando} disabled={ubicando} onClick={tocarMiUbicacion}>
          <Icono nombre="mira" tamano={18} />
        </button>,
        esquina,
      )}
      {/* Dentro del mapa: bajo él, en celular, quedaría detrás de la barra inferior y no se vería. */}
      {avisoUbicacion && (
        <div className="mapa-profesionales__aviso-ubicacion" role="alert">
          <p>{avisoUbicacion}</p>
          <button type="button" className="boton-icono" aria-label="Cerrar aviso" onClick={() => setPedida(false)}>
            <Icono nombre="cerrar" tamano={18} />
          </button>
        </div>
      )}
      <p className="solo-lector" role="status">
        {seleccionado ? `Seleccionado: ${describir(seleccionado)}. Su detalle está bajo el mapa.` : ''}
      </p>
      {sinMapa.length > 0 && (
        <p className="texto-secundario mapa-profesionales__nota">
          {sinMapa.length === 1
            ? `${sinMapa[0].nombre} no aparece en el mapa porque su ubicación registrada está fuera de Chile.`
            : `${sinMapa.length} ${plural} de la búsqueda no aparecen en el mapa porque su ubicación registrada está fuera de Chile.`}
          {' '}Puedes abrir su ficha desde la lista.
        </p>
      )}
    </section>
  );
}
