import { useEffect, useRef, useState } from 'react';
import { cargarMapLibre, ESTILO_MAPA } from '../../services/mapas.js';
import { ALFILER, cargaDelEstilo, esperarEstilo, plegarAtribucion, TEXTOS_MAPA } from '../../services/cargaMapa.js';
import { CHILE } from './ubicacionMapa.js';

// Mapa del lugar de atención en la ficha pública del profesional (15-11-2026): el mismo mapa de FitSearch (MapLibre con
// OpenFreeMap), con un solo marcador fijo. Solo pide gestos cooperativos (Ctrl + rueda, dos dedos) para no atrapar el
// desplazamiento de la página. Si no carga, se ofrece reintentar; la dirección escrita sigue visible al lado.
// SC-49 (revisión del 28-11-2026): con "puntos" (varios lugares de atención) dibuja un marcador por lugar y los encuadra.
export default function MapaLugar({ lat, lng, nombre, puntos }) {
  const lista = puntos?.length ? puntos : [{ lat, lng }];
  const claveLista = lista.map((p) => `${p.lat},${p.lng}`).join('|');
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const [estado, setEstado] = useState('cargando');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const maplibregl = await cargarMapLibre();
        if (!vigente) return;
        if (!mapa.current) {
          mapa.current = new maplibregl.Map({
            container: contenedor.current,
            style: ESTILO_MAPA,
            center: [lista[0].lng, lista[0].lat],
            zoom: 15,
            maxBounds: CHILE,
            renderWorldCopies: false,
            cooperativeGestures: true,
            attributionControl: { compact: true },
            locale: { ...TEXTOS_MAPA, 'Map.Title': `Mapa del lugar de atención de ${nombre}` },
          });
          mapa.current.addControl(new maplibregl.NavigationControl({ showCompass: false }));
          const carga = cargaDelEstilo(mapa.current);
          plegarAtribucion(mapa.current, contenedor);
          for (const punto of lista) {
            const alfiler = document.createElement('span');
            alfiler.className = 'mapa-lugar__marcador';
            alfiler.setAttribute('aria-hidden', 'true');
            alfiler.innerHTML = ALFILER;
            new maplibregl.Marker({ element: alfiler, anchor: 'bottom' }).setLngLat([punto.lng, punto.lat]).addTo(mapa.current);
          }
          if (lista.length > 1) {
            const lats = lista.map((p) => p.lat);
            const lngs = lista.map((p) => p.lng);
            mapa.current.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 48, maxZoom: 14, duration: 0 });
          }
          await esperarEstilo(carga);
        }
        if (vigente) setEstado('listo');
      } catch {
        if (vigente) {
          mapa.current?.remove();
          mapa.current = null;
          setEstado('error');
        }
      }
    })();
    return () => { vigente = false; };
    // "lista" cambia junto con "claveLista".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intento, claveLista, nombre]);

  useEffect(() => () => {
    mapa.current?.remove();
    mapa.current = null;
  }, []);

  return (
    <div className="mapa-lugar">
      {estado === 'cargando' && <p className="mapa-lugar__aviso" role="status">Cargando mapa…</p>}
      {estado === 'error' && (
        <p className="mapa-lugar__aviso" role="alert">
          No se pudo cargar el mapa.{' '}
          <button className="boton-texto" type="button" onClick={() => { setEstado('cargando'); setIntento((i) => i + 1); }}>Reintentar mapa</button>
        </p>
      )}
      <div className="mapa-lugar__mapa" ref={contenedor} hidden={estado === 'error'} />
    </div>
  );
}
