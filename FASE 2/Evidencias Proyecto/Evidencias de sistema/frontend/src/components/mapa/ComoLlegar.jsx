import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { textoDistancia, textoDuracion } from '../../services/rutas.js';
import { MODOS_RUTA } from './useComoLlegar.js';
import './ComoLlegar.css';

// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026): el estado y la consulta están en useComoLlegar.js.

// Panel de la ruta: cómo ir, cuánto se demora, la distancia y las indicaciones. comoLlegar: lo que entrega useComoLlegar.
export function PanelRuta({ comoLlegar, titulo }) {
  const { fase, destino, modo, ruta, error, cambiarModo, reintentar, quitar } = comoLlegar;
  if (fase === 'inactiva' || !destino) return null;
  const ocupado = fase === 'ubicando' || fase === 'calculando';
  return (
    <section className="ruta" aria-labelledby={`titulo-ruta-${destino.clave ?? 'destino'}`} aria-busy={ocupado}>
      <div className="ruta__cabecera">
        <h3 id={`titulo-ruta-${destino.clave ?? 'destino'}`}><Icono nombre="pin" tamano={18} /> {titulo ?? `Cómo llegar a ${destino.nombre}`}</h3>
        <button type="button" className="boton-icono ruta__quitar" aria-label="Quitar la ruta" onClick={quitar}><Icono nombre="cerrar" tamano={18} /></button>
      </div>
      <div className="segmentos ruta__modos" role="group" aria-label="Cómo quieres ir">
        {MODOS_RUTA.map((opcion) => (
          <button key={opcion.valor} type="button" className="segmentos__opcion" aria-pressed={modo === opcion.valor} disabled={ocupado && modo !== opcion.valor}
            onClick={() => modo !== opcion.valor && cambiarModo(opcion.valor)}>
            <Icono nombre={opcion.icono} tamano={16} /> {opcion.etiqueta}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {fase === 'ubicando' && <p className="ruta__estado" role="status">Buscando tu ubicación…</p>}
        {fase === 'calculando' && <p className="ruta__estado" role="status">Calculando la ruta…</p>}
        {fase === 'error' && (
          <div className="ruta__error">
            <Alerta flotante={false}>{error}</Alerta>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={reintentar}>Intentar de nuevo</button>
          </div>
        )}
        {fase === 'lista' && (
          <>
            <p className="ruta__resumen">
              <strong className="cifra">{textoDuracion(ruta.duracionS)}</strong>
              <span className="cifra">{textoDistancia(ruta.distanciaM)}</span>
              <span className="ruta__modo">{MODOS_RUTA.find((m) => m.valor === modo)?.etiqueta.toLowerCase()}</span>
            </p>
            {ruta.pasos.length > 0 && (
              <details className="ruta__pasos">
                <summary>Indicaciones paso a paso ({ruta.pasos.length})</summary>
                <ol>
                  {ruta.pasos.map((paso, i) => (
                    <li key={`${i}-${paso.instruccion}`}><span>{paso.instruccion}</span>{paso.distanciaM > 0 && <small className="cifra">{textoDistancia(paso.distanciaM)}</small>}</li>
                  ))}
                </ol>
              </details>
            )}
            <p className="ruta__nota">Desde tu ubicación aproximada, con datos de OpenStreetMap. Respeta las señales del tránsito.</p>
          </>
        )}
      </div>
    </section>
  );
}
