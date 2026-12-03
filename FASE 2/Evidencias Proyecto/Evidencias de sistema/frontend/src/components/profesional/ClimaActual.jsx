import { useEffect, useId, useRef, useState } from 'react';
import Icono from '../Icono.jsx';
import { obtenerClima, obtenerClimaDe } from '../../services/clima.service.js';

const ICONOS = { despejado: 'sol', parcial: 'nubeSol', nublado: 'nube', niebla: 'niebla', llovizna: 'lluvia', lluvia: 'lluvia', nieve: 'nieve', tormenta: 'tormenta' };
const ACTUAL = 'actual';

// La elección se recuerda por cuenta y en este navegador; sin almacenamiento, vuelve al lugar principal.
const claveEleccion = (usuarioId) => `fitsearch_clima_${usuarioId}`;
function leerEleccion(usuarioId) {
  try { return localStorage.getItem(claveEleccion(usuarioId)); } catch { return null; }
}
function guardarEleccion(usuarioId, valor) {
  try { localStorage.setItem(claveEleccion(usuarioId), valor); } catch { /* Sin almacenamiento la elección dura hasta recargar. */ }
}

// Clima del Inicio del profesional (DAS, D26). Revisión del 28-11-2026 (SC-49, D57): en un computador la ubicación del
// navegador sale de la red y puede caer en otra comuna (con la cuenta de un profesional de San Antonio se veía el clima
// de Melipilla). Por eso parte en su lugar de atención principal, puede elegir otro de sus lugares y deja «Mi ubicación
// actual» como opción. "lugares" llega de su ficha: [{ clave, nombre, comuna, lat, lng }]; null mientras carga y [] si
// atiende solo online (entonces usa la ubicación actual, como antes).
export default function ClimaActual({ lugares = [], usuarioId }) {
  const id = useId();
  const [eleccion, setEleccion] = useState(() => leerEleccion(usuarioId));
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState({ clave: null });
  const ultimaConsulta = useRef(0);
  const permitirActualizar = useRef(true);
  const lugar = lugares?.find((l) => l.clave === eleccion) ?? (eleccion === ACTUAL ? null : lugares?.[0] ?? null);
  const fuente = lugares === null ? null : lugar ? lugar.clave : ACTUAL;
  const clave = fuente === null ? null : `${fuente}:${intento}`;

  useEffect(() => {
    if (clave === null) return undefined;
    let activo = true;
    ultimaConsulta.current = Date.now();
    const consulta = lugar ? obtenerClimaDe(lugar) : obtenerClima();
    consulta.then((datos) => {
      if (activo) { permitirActualizar.current = true; setEstado({ clave, datos }); }
    }).catch((error) => {
      if (activo) { permitirActualizar.current = error.motivo !== 'denegada'; setEstado({ clave, error }); }
    });
    return () => { activo = false; };
    // "lugar" cambia junto con "clave" (fuente).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  useEffect(() => {
    const revisar = () => {
      if (permitirActualizar.current && document.visibilityState !== 'hidden' && Date.now() - ultimaConsulta.current >= 5 * 60000) setIntento((n) => n + 1);
    };
    const reloj = setInterval(revisar, 5 * 60000);
    window.addEventListener('focus', revisar);
    document.addEventListener('visibilitychange', revisar);
    return () => { clearInterval(reloj); window.removeEventListener('focus', revisar); document.removeEventListener('visibilitychange', revisar); };
  }, []);

  const elegir = (valor) => { setEleccion(valor); guardarEleccion(usuarioId, valor); };
  const cargando = clave === null || estado.clave !== clave;
  const datos = !cargando && estado.datos;
  // El nombre que se muestra es el del lugar elegido (su comuna), no el que devuelve la búsqueda inversa.
  const nombreLugar = lugar ? lugar.comuna : datos?.lugar;
  const selector = lugares?.length > 0 && (
    <label className="clima__eleccion" htmlFor={`${id}-fuente`}>
      <span className="solo-lector">Ver el clima de</span>
      <select id={`${id}-fuente`} value={fuente ?? ''} onChange={(e) => elegir(e.target.value)}>
        {lugares.map((l) => <option key={l.clave} value={l.clave}>{l.nombre}</option>)}
        <option value={ACTUAL}>Mi ubicación actual</option>
      </select>
      <Icono nombre="chevron" tamano={14} />
    </label>
  );
  const icono = datos && !datos.esDeDia && datos.estado === 'despejado' ? 'luna' : datos && !datos.esDeDia && datos.estado === 'parcial' ? 'nube' : ICONOS[datos?.estado] ?? 'nube';
  if (!datos) {
    return <div className="clima clima--sin-datos" role="group" aria-label={lugar ? `Clima en ${lugar.comuna}` : 'Clima de tu ubicación actual'}>
      <Icono nombre="pin" tamano={26} />
      <div>
        <p className="clima__lugar">{lugar ? lugar.comuna : 'Clima donde estás'}</p>
        {cargando
          ? <p className="clima__ayuda" role="status">{lugar || clave === null ? 'Cargando el clima…' : 'Buscando tu ubicación…'}</p>
          : <p className="clima__ayuda" role="status">{estado.error.message}</p>}
      </div>
      {!cargando && <button type="button" className="clima__actualizar" onClick={() => setIntento((n) => n + 1)}>{lugar ? 'Reintentar' : 'Reintentar ubicación'}</button>}
      {selector && <div className="clima__pie">{selector}</div>}
    </div>;
  }
  return <div className={`clima clima--${datos.esDeDia ? 'dia' : 'noche'}`} role="group" aria-label={`Clima en ${nombreLugar}: ${datos.temperatura} grados, ${datos.descripcion}`}>
    <Icono nombre={icono} tamano={30} className="clima__icono" />
    <div><p className="clima__lugar">{nombreLugar}</p><p className="clima__temperatura">{datos.temperatura}°C</p><p className="clima__descripcion">{datos.descripcion}</p></div>
    <p className="clima__origen">{lugar ? 'Tu lugar de atención' : 'Ubicación actual aproximada'}</p>
    {selector && <div className="clima__pie clima__pie--eleccion">{selector}</div>}
    <div className="clima__pie"><a className="clima__fuente" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Datos: Open-Meteo</a><button type="button" className="clima__actualizar" aria-label={lugar ? `Actualizar el clima de ${lugar.comuna}` : 'Actualizar clima de mi ubicación'} onClick={() => setIntento((n) => n + 1)}>Actualizar</button></div>
  </div>;
}
