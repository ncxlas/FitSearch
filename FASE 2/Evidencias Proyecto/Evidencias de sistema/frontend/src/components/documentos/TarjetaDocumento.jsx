import { useState } from 'react';
import Icono from '../Icono.jsx';
import { abrirDocumento, ICONO_DOCUMENTO } from '../../services/misDocumentos.js';

const FECHA = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fechaCorta = (iso) => FECHA.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso));

// Un documento de «Mis documentos» (SC-49): tipo, nombre, quién lo entregó y la fecha; «Ver» lo abre y, si se indica,
// «Eliminar» pide confirmación en la misma tarjeta.
export default function TarjetaDocumento({ documento, compacta = false, onEliminar }) {
  const [estado, setEstado] = useState({ ocupado: false, error: '', confirmar: false });
  async function ver() {
    setEstado((e) => ({ ...e, error: '' }));
    try { await abrirDocumento(documento); } catch (error) { setEstado((e) => ({ ...e, error: error.message })); }
  }
  async function eliminar() {
    setEstado({ ocupado: true, error: '', confirmar: true });
    try { await onEliminar(documento); } catch (error) { setEstado({ ocupado: false, error: error.message, confirmar: false }); }
  }
  const fecha = documento.fechaDocumento ?? documento.fechaCreacion;
  return (
    <article className={`documento${compacta ? ' documento--compacta' : ''}`}>
      <span className={`documento__icono documento__icono--${documento.tipo}`} aria-hidden="true"><Icono nombre={ICONO_DOCUMENTO[documento.tipo] ?? 'documento'} tamano={compacta ? 18 : 22} /></span>
      <div className="documento__datos">
        <p className="documento__tipo">{documento.tipoEtiqueta}{documento.origen === 'chat' && <span className="documento__origen"> · Desde el chat</span>}</p>
        <h3 className="documento__titulo">{documento.titulo}</h3>
        <p className="documento__detalle">
          {documento.emisor && <span>{documento.emisor}</span>}
          <span>{documento.fechaDocumento ? '' : 'Guardado el '}{fechaCorta(fecha)}</span>
        </p>
        {!compacta && documento.nota && <p className="documento__nota">{documento.nota}</p>}
        {estado.error && <p className="campo__mensaje" role="alert">{estado.error}</p>}
      </div>
      <div className="documento__acciones">
        <button type="button" className="boton boton--secundario boton--compacto" onClick={ver} aria-label={`Ver ${documento.titulo}`}>
          <Icono nombre="ojo" tamano={16} /> Ver
        </button>
        {onEliminar && !estado.confirmar && (
          <button type="button" className="boton-icono" aria-label={`Eliminar ${documento.titulo}`} onClick={() => setEstado({ ...estado, confirmar: true })}>
            <Icono nombre="basura" tamano={18} />
          </button>
        )}
      </div>
      {onEliminar && estado.confirmar && (
        <div className="documento__confirmar" role="group" aria-label={`¿Eliminar ${documento.titulo}?`}>
          <p>¿Eliminar este documento? No se puede deshacer.</p>
          <button type="button" className="boton boton--peligro boton--compacto" disabled={estado.ocupado} onClick={eliminar}>{estado.ocupado ? 'Eliminando…' : 'Sí, eliminar'}</button>
          <button type="button" className="boton-texto" disabled={estado.ocupado} onClick={() => setEstado({ ...estado, confirmar: false })}>Volver</button>
        </div>
      )}
    </article>
  );
}
