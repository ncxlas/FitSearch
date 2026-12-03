import { useEffect, useRef, useState } from 'react';
import reglas from '@shared/reglas.json';
import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { solicitar } from '../../services/api.js';
import { direccionDelPunto, ubicarDireccion } from '../../services/profesional.service.js';
// Es el mismo mapa del lugar principal (que ya está en la página): MapLibre se descarga una sola vez.
import MapaUbicacion from './MapaUbicacion.jsx';

const { lugares: LIMITES } = reglas.profesionales;
const VACIO = { nombre: '', comuna: '', direccion: '' };
// Centro de partida para marcar en el mapa sin haber escrito nada: el lugar principal o, si no tiene, Santiago.
const SANTIAGO = { lat: -33.4489, lng: -70.6693 };

// «Otros lugares donde atiendes» (SC-49, feedback de usuaria del 27-11-2026): además del lugar principal de la ficha, el
// profesional agrega los demás (por ejemplo, Melipilla y San Antonio). Cada lugar aparece en el mapa, tiene su agenda y al
// publicar horarios se elige en cuál; los horarios nunca chocan entre lugares.
// Revisión del 28-11-2026: como el lugar principal, el lugar se puede buscar o marcar en el mapa (clic, arrastrar el
// marcador o moverlo con las flechas); al marcarlo se completan solas la comuna y la dirección.
export default function LugaresAtencion({ ficha }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [campos, setCampos] = useState(VACIO);
  const [estado, setEstado] = useState({ ocupado: false, aviso: '', detalles: {} });
  const [revision, setRevision] = useState(0);
  const [ubicacion, setUbicacion] = useState(null);
  const [mapa, setMapa] = useState({ abierto: false, buscando: false, mensaje: '' });
  const ultimoPunto = useRef(0);
  const presencial = ficha && ficha.modalidad !== 'online';

  useEffect(() => {
    if (!presencial) return undefined;
    let activo = true;
    solicitar('/profesionales/mi-ficha/lugares')
      .then(({ lugares }) => { if (activo) { setLista(lugares); setError(''); } })
      .catch((e) => activo && setError(e.message));
    return () => { activo = false; };
  }, [presencial, revision]);

  if (!presencial) return null;
  const fijar = (campo) => (evento) => {
    setCampos({ ...campos, [campo]: evento.target.value });
    // Si cambia la dirección escrita, el punto del mapa deja de corresponder: se vuelve a buscar o a marcar.
    if (campo !== 'nombre' && ubicacion?.origen === 'busqueda') setUbicacion(null);
  };

  async function buscarEnMapa() {
    if (!campos.comuna.trim()) { setMapa({ abierto: true, buscando: false, mensaje: 'Escribe la comuna para buscarla, o marca el lugar directamente en el mapa.' }); return; }
    setMapa({ abierto: true, buscando: true, mensaje: '' });
    try {
      const encontrada = await ubicarDireccion({ comuna: campos.comuna.trim(), direccion: campos.direccion.trim() });
      setUbicacion({ ...encontrada, origen: 'busqueda' });
      setMapa({ abierto: true, buscando: false, mensaje: encontrada.precision === 'comuna' ? 'No encontramos la calle: mueve el marcador hasta la puerta.' : 'Revisa que el marcador quede en la puerta; puedes moverlo.' });
    } catch (e) {
      setMapa({ abierto: true, buscando: false, mensaje: `${e.message} Puedes marcar el lugar directamente en el mapa.` });
    }
  }
  function marcarEnMapa() {
    const inicio = ubicacion ?? (ficha.ubicacionLat != null ? { lat: ficha.ubicacionLat, lng: ficha.ubicacionLng } : SANTIAGO);
    setUbicacion({ ...inicio, precision: ubicacion?.precision ?? 'comuna', origen: ubicacion?.origen ?? 'inicio' });
    setMapa({ abierto: true, buscando: false, mensaje: 'Haz clic en el mapa donde atiendes o arrastra el marcador.' });
  }
  // Al mover el marcador se busca la dirección de ese punto y se completan la comuna y la calle (solo cuenta la última).
  async function mover({ lat, lng }) {
    const punto = { lat: Math.round(lat * 1e7) / 1e7, lng: Math.round(lng * 1e7) / 1e7 };
    setUbicacion({ ...punto, precision: 'exacta', origen: 'manual' });
    const pedido = ++ultimoPunto.current;
    setMapa((m) => ({ ...m, buscando: true, mensaje: 'Buscando la dirección de ese punto…' }));
    try {
      const encontrado = await direccionDelPunto(punto);
      if (pedido !== ultimoPunto.current) return;
      setCampos((c) => ({ ...c, comuna: encontrado?.comuna ?? c.comuna, direccion: encontrado?.direccion ?? c.direccion }));
      setMapa((m) => ({ ...m, buscando: false, mensaje: encontrado?.direccion ? 'Completamos la comuna y la dirección con el punto marcado. Revísalas antes de agregar.' : 'No encontramos la calle de ese punto: escribe la dirección.' }));
    } catch (e) {
      if (pedido === ultimoPunto.current) setMapa((m) => ({ ...m, buscando: false, mensaje: `${e.message} Escribe la comuna y la dirección.` }));
    }
  }

  async function agregar(evento) {
    evento.preventDefault();
    setEstado({ ocupado: true, aviso: '', detalles: {} });
    try {
      const cuerpo = { ...campos, ...(ubicacion && ubicacion.origen !== 'inicio' && { ubicacionLat: ubicacion.lat, ubicacionLng: ubicacion.lng }) };
      const { lugar } = await solicitar('/profesionales/mi-ficha/lugares', { metodo: 'POST', cuerpo });
      setCampos(VACIO);
      setUbicacion(null);
      setMapa({ abierto: false, buscando: false, mensaje: '' });
      const nota = lugar.precision === 'comuna' ? ' No encontramos la dirección exacta: en el mapa se verá el centro de la comuna.' : '';
      setEstado({ ocupado: false, aviso: `Agregaste «${lugar.nombre}».${nota} Ya puedes publicar horarios en este lugar.`, detalles: {} });
      setRevision((r) => r + 1);
    } catch (e) {
      setEstado({ ocupado: false, aviso: '', detalles: { ...(e.detalles || {}), general: e.message } });
    }
  }
  async function quitar(lugar) {
    setEstado({ ocupado: true, aviso: '', detalles: {} });
    try {
      await solicitar(`/profesionales/mi-ficha/lugares/${lugar.id}`, { metodo: 'DELETE' });
      setEstado({ ocupado: false, aviso: `Quitaste «${lugar.nombre}».`, detalles: {} });
      setRevision((r) => r + 1);
    } catch (e) {
      setEstado({ ocupado: false, aviso: '', detalles: { general: e.message } });
    }
  }

  const error_ = (campo) => estado.detalles[campo] && <span className="campo__mensaje" role="alert">{estado.detalles[campo]}</span>;
  const lleno = (lista?.length ?? 0) >= LIMITES.max;
  return (
    <section className="lugares-atencion" aria-labelledby="titulo-lugares-atencion">
      <h3 id="titulo-lugares-atencion"><Icono nombre="pin" tamano={18} /> Otros lugares donde atiendes</h3>
      <p className="texto-secundario">Si también atiendes en otra comuna, agrégala: aparecerá en el mapa y al publicar horarios elegirás en qué lugar. Tus horarios nunca chocan entre lugares.</p>
      {error && <Alerta>{error}</Alerta>}
      {estado.aviso && <Alerta tipo="exito">{estado.aviso}</Alerta>}
      {estado.detalles.general && <Alerta>{estado.detalles.general}</Alerta>}
      {!lista && !error && <p role="status">Cargando tus lugares…</p>}
      {lista && (
        <ul className="lugares-atencion__lista">
          <li className="lugares-atencion__lugar lugares-atencion__lugar--principal">
            <span><strong>Lugar principal</strong>{[ficha.direccion, ficha.comuna].filter(Boolean).join(', ') || 'Completa tu dirección arriba'}</span>
            <small>Se edita arriba</small>
          </li>
          {lista.map((l) => (
            <li key={l.id} className="lugares-atencion__lugar">
              <span><strong>{l.nombre}</strong>{l.direccion}, {l.comuna}</span>
              <button type="button" className="boton-texto" disabled={estado.ocupado} onClick={() => quitar(l)} aria-label={`Quitar ${l.nombre}`}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
      {lista && !lleno && (
        <form className="lugares-atencion__formulario" onSubmit={agregar} noValidate>
          <label className="campo"><span className="campo__etiqueta">Nombre del lugar</span>
            <input className="campo__control" value={campos.nombre} onChange={fijar('nombre')} maxLength={LIMITES.nombre.max} placeholder="Ej.: Consulta San Antonio" aria-invalid={Boolean(estado.detalles.nombre)} />
            {error_('nombre')}
          </label>
          <label className="campo"><span className="campo__etiqueta">Comuna</span>
            <input className="campo__control" value={campos.comuna} onChange={fijar('comuna')} maxLength={reglas.profesionales.comuna.max} placeholder="Ej.: San Antonio" aria-invalid={Boolean(estado.detalles.comuna)} />
            {error_('comuna')}
          </label>
          <label className="campo"><span className="campo__etiqueta">Dirección</span>
            <input className="campo__control" value={campos.direccion} onChange={fijar('direccion')} maxLength={LIMITES.direccion.max} placeholder="Calle y número" aria-invalid={Boolean(estado.detalles.direccion)} />
            {error_('direccion')}
          </label>
          <div className="lugares-atencion__mapa-acciones">
            <button type="button" className="boton boton--secundario boton--compacto" disabled={mapa.buscando} onClick={buscarEnMapa}>
              <Icono nombre="buscar" tamano={16} /> Buscar en el mapa
            </button>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={marcarEnMapa}>
              <Icono nombre="pin" tamano={16} /> Marcar en el mapa
            </button>
          </div>
          {mapa.abierto && (
            <div className="lugares-atencion__mapa">
              {ubicacion && <MapaUbicacion ubicacion={ubicacion} onMover={mover} />}
              {mapa.mensaje && <p className="lugares-atencion__estado-mapa" role="status">{mapa.mensaje}</p>}
              {error_('ubicacion')}
            </div>
          )}
          <button type="submit" className="boton boton--principal" disabled={estado.ocupado}>{estado.ocupado ? 'Agregando…' : <><Icono nombre="mas" tamano={18} /> Agregar lugar</>}</button>
        </form>
      )}
      {lleno && <p className="texto-secundario">Puedes agregar hasta {LIMITES.max} lugares además del principal.</p>}
    </section>
  );
}
