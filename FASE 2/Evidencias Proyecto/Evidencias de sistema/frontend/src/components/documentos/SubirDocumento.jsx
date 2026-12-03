import { useId, useRef, useState } from 'react';
import Alerta from '../Alerta.jsx';
import Dialogo from '../Dialogo.jsx';
import Icono from '../Icono.jsx';
import {
  enviarDocumentoChat, errorArchivo, REGLAS_DOCUMENTOS, subirDocumento, tamanoLegible, TIPOS_DOCUMENTO, tituloDesdeArchivo,
} from '../../services/misDocumentos.js';
import './Documentos.css';

const OTRO = 'otro-emisor';

// Formulario para subir un documento a «Mis documentos» o enviarlo por el chat (SC-49). En el chat basta el archivo, el
// tipo y un nombre; en «Mis documentos» se puede indicar quién lo entregó (uno de tus profesionales o escribirlo), la
// fecha y una nota.
export default function SubirDocumento({ chatId, profesionales = [], destinatario, onCerrar, onListo }) {
  const id = useId();
  const enChat = Boolean(chatId);
  const campoArchivo = useRef(null);
  const [archivo, setArchivo] = useState(null);
  const [datos, setDatos] = useState({ tipo: 'receta', titulo: '', quien: profesionales.length ? String(profesionales[0].id) : OTRO, emisor: '', fechaDocumento: '', nota: '' });
  const [estado, setEstado] = useState({ ocupado: false, error: '', detalles: {} });
  const fijar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value });

  function elegirArchivo(evento) {
    const elegido = evento.target.files?.[0] ?? null;
    setArchivo(elegido);
    setEstado({ ocupado: false, error: '', detalles: { archivo: elegido ? errorArchivo(elegido) : '' } });
    if (elegido && !datos.titulo.trim()) setDatos((d) => ({ ...d, titulo: tituloDesdeArchivo(elegido.name) }));
  }

  async function enviar(evento) {
    evento.preventDefault();
    const detalles = {};
    const problemaArchivo = errorArchivo(archivo);
    if (problemaArchivo) detalles.archivo = problemaArchivo;
    if (datos.titulo.trim().length < REGLAS_DOCUMENTOS.titulo.min) detalles.titulo = 'Ponle un nombre al documento';
    if (Object.keys(detalles).length) { setEstado({ ocupado: false, error: '', detalles }); return; }
    setEstado({ ocupado: true, error: '', detalles: {} });
    try {
      const base = { tipo: datos.tipo, titulo: datos.titulo.trim() };
      const respuesta = enChat
        ? await enviarDocumentoChat(chatId, base, archivo)
        : await subirDocumento({
          ...base,
          ...(datos.quien !== OTRO ? { profesionalId: datos.quien } : { emisor: datos.emisor.trim() }),
          fechaDocumento: datos.fechaDocumento, nota: datos.nota.trim(),
        }, archivo);
      onListo?.(respuesta);
      onCerrar();
    } catch (error) {
      setEstado({ ocupado: false, error: error.message, detalles: error.detalles || {} });
    }
  }

  const error = (campo) => estado.detalles[campo] && <span id={`${id}-${campo}-error`} className="campo__mensaje" role="alert">{estado.detalles[campo]}</span>;
  return (
    <Dialogo titulo={enChat ? `Enviar un documento${destinatario ? ` a ${destinatario}` : ''}` : 'Subir un documento'}
      descripcion={enChat ? 'Llegará como un mensaje y podrá guardarlo en sus documentos.' : 'Quedará guardado en tus documentos (Mis citas › Historial). Solo tú puedes verlo.'}
      onCerrar={onCerrar} ocupado={estado.ocupado}>
      <form className="subir-documento" onSubmit={enviar} noValidate>
        <Alerta>{estado.error}</Alerta>
        <div className={`subir-documento__archivo${estado.detalles.archivo ? ' campo--error' : ''}`}>
          <label htmlFor={`${id}-archivo`} className="campo__etiqueta">Archivo</label>
          <input ref={campoArchivo} id={`${id}-archivo`} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={elegirArchivo} aria-describedby={`${id}-archivo-ayuda`} aria-invalid={Boolean(estado.detalles.archivo)} />
          {archivo
            ? <p className="subir-documento__elegido"><Icono nombre="documento" tamano={16} /> {archivo.name} · {tamanoLegible(archivo.size)}</p>
            : <p id={`${id}-archivo-ayuda`} className="campo__ayuda">{REGLAS_DOCUMENTOS.formatos}, hasta {REGLAS_DOCUMENTOS.maxMb} MB. Puede ser una foto del papel.</p>}
          {error('archivo')}
        </div>
        <div className="subir-documento__fila">
          <label className="campo"><span className="campo__etiqueta">Tipo</span>
            <select className="campo__control" value={datos.tipo} onChange={fijar('tipo')}>
              {TIPOS_DOCUMENTO.map(({ valor, etiqueta }) => <option key={valor} value={valor}>{etiqueta}</option>)}
            </select>
          </label>
          <label className="campo"><span className="campo__etiqueta">Nombre del documento</span>
            <input className="campo__control" value={datos.titulo} onChange={fijar('titulo')} maxLength={REGLAS_DOCUMENTOS.titulo.max}
              placeholder="Ej.: Receta de vitamina D" aria-invalid={Boolean(estado.detalles.titulo)} />
            {error('titulo')}
          </label>
        </div>
        {!enChat && <>
          <div className="subir-documento__fila">
            <label className="campo"><span className="campo__etiqueta">¿Quién te lo entregó? (opcional)</span>
              <select className="campo__control" value={datos.quien} onChange={fijar('quien')}>
                {profesionales.map((p) => <option key={p.id} value={String(p.id)}>{p.nombre} · {p.especialidad}</option>)}
                <option value={OTRO}>{profesionales.length ? 'Otro profesional o institución' : 'Escribir quién lo entregó'}</option>
              </select>
            </label>
            {datos.quien === OTRO && (
              <label className="campo"><span className="campo__etiqueta">Profesional o institución</span>
                <input className="campo__control" value={datos.emisor} onChange={fijar('emisor')} maxLength={REGLAS_DOCUMENTOS.emisor.max} placeholder="Ej.: Dr. Juan Soto, Clínica Central" />
                {error('emisor')}
              </label>
            )}
          </div>
          <div className="subir-documento__fila">
            <label className="campo"><span className="campo__etiqueta">Fecha del documento (opcional)</span>
              <input type="date" className="campo__control" value={datos.fechaDocumento} onChange={fijar('fechaDocumento')} />
              {error('fechaDocumento')}
            </label>
            <label className="campo"><span className="campo__etiqueta">Nota (opcional)</span>
              <input className="campo__control" value={datos.nota} onChange={fijar('nota')} maxLength={REGLAS_DOCUMENTOS.nota.max} placeholder="Ej.: tomar en ayunas" />
            </label>
          </div>
        </>}
        <div className="subir-documento__acciones">
          <button type="button" className="boton boton--secundario" onClick={onCerrar} disabled={estado.ocupado}>Cancelar</button>
          <button type="submit" className="boton boton--principal" disabled={estado.ocupado}>
            {estado.ocupado ? 'Enviando…' : enChat ? 'Enviar documento' : 'Guardar documento'}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}
