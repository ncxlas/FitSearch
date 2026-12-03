import { useState } from 'react';
import { Link } from 'react-router-dom';
import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { abrirDocumentoChat, guardarDocumentoChat, ICONO_DOCUMENTO, tamanoLegible } from '../../services/misDocumentos.js';
import './Documentos.css';

// Documento que llegó (o se envió) por el chat (SC-49): «Ver» lo abre y quien lo recibe lo guarda en sus documentos con
// un botón, una vez. rutaDocumentos es la ficha de la pareja: la del usuario con ese profesional o el historial del cliente
// (revisión del 28-11-2026).
export default function DocumentoAdjunto({ chatId, mensaje, otro, rutaDocumentos, onGuardado }) {
  const { documento, guardadoEn } = mensaje.adjunto;
  const [estado, setEstado] = useState({ ocupado: false, error: '' });
  const recibido = !mensaje.propio;
  async function ver() {
    setEstado({ ocupado: false, error: '' });
    try { await abrirDocumentoChat(chatId, mensaje.id, documento.nombre); } catch (error) { setEstado({ ocupado: false, error: error.message }); }
  }
  async function guardar() {
    setEstado({ ocupado: true, error: '' });
    try { await guardarDocumentoChat(chatId, mensaje.id); setEstado({ ocupado: false, error: '' }); onGuardado?.(); }
    catch (error) { setEstado({ ocupado: false, error: error.message }); }
  }
  return (
    <div className="documento-adjunto">
      <div className="documento-adjunto__cabecera">
        <span className={`documento__icono documento__icono--${documento.tipo}`} aria-hidden="true"><Icono nombre={ICONO_DOCUMENTO[documento.tipo] ?? 'documento'} tamano={18} /></span>
        <span className="documento-adjunto__titulo">
          <small>{documento.tipoEtiqueta} · {tamanoLegible(documento.tamano)}</small>
          <strong>{documento.titulo}</strong>
        </span>
      </div>
      <div className="documento-adjunto__acciones">
        <button type="button" className="boton boton--secundario boton--compacto" onClick={ver}><Icono nombre="ojo" tamano={16} /> Ver documento</button>
        {guardadoEn ? (
          <span className="documento-adjunto__guardado" role="status">
            <Icono nombre="check" tamano={16} />
            {recibido ? <>Guardado en <Link to={rutaDocumentos}>tus documentos</Link></> : `${otro} lo guardó en sus documentos`}
          </span>
        ) : recibido && (
          <button type="button" className="boton boton--principal boton--compacto" disabled={estado.ocupado} onClick={guardar}>
            {estado.ocupado ? 'Guardando…' : 'Guardar en mis documentos'}
          </button>
        )}
      </div>
      <Alerta>{estado.error}</Alerta>
    </div>
  );
}
