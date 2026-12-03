import { useState } from 'react';
import Alerta from '../Alerta.jsx';
import EstadoVacio from '../EstadoVacio.jsx';
import Icono from '../Icono.jsx';
import SubirDocumento from './SubirDocumento.jsx';
import TarjetaDocumento from './TarjetaDocumento.jsx';
import { abrirDocumentoChat, eliminarDocumento, guardarDocumentoChat, ICONO_DOCUMENTO, TIPOS_DOCUMENTO } from '../../services/misDocumentos.js';
import './Documentos.css';

const FECHA = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Santiago' });

// Un documento que va o viene por el chat y la cuenta todavía no guardó: «Ver» lo abre y, si lo recibió, «Guardar» lo deja
// entre sus documentos.
function DocumentoDelChat({ entrada, otro, onGuardado }) {
  const [estado, setEstado] = useState({ ocupado: false, error: '' });
  async function ver() {
    setEstado({ ocupado: false, error: '' });
    try { await abrirDocumentoChat(entrada.chatId, entrada.mensajeId, entrada.nombreArchivo); } catch (error) { setEstado({ ocupado: false, error: error.message }); }
  }
  async function guardar() {
    setEstado({ ocupado: true, error: '' });
    try { await guardarDocumentoChat(entrada.chatId, entrada.mensajeId); onGuardado(entrada); } catch (error) { setEstado({ ocupado: false, error: error.message }); }
  }
  const puedeGuardar = !entrada.enviadoPorMi && !entrada.guardado;
  return (
    <article className="documento">
      <span className={`documento__icono documento__icono--${entrada.tipo}`} aria-hidden="true"><Icono nombre={ICONO_DOCUMENTO[entrada.tipo] ?? 'documento'} tamano={22} /></span>
      <div className="documento__datos">
        <p className="documento__tipo">{entrada.tipoEtiqueta}<span className="documento__origen"> · {entrada.enviadoPorMi ? `Enviado a ${otro} por el chat` : `Recibido de ${otro} por el chat`}</span></p>
        <h3 className="documento__titulo">{entrada.titulo}</h3>
        <p className="documento__detalle"><span>{FECHA.format(new Date(entrada.fecha))}</span>{puedeGuardar && <span>Aún no lo guardas</span>}</p>
        {estado.error && <p className="campo__mensaje" role="alert">{estado.error}</p>}
      </div>
      <div className="documento__acciones">
        <button type="button" className="boton boton--secundario boton--compacto" onClick={ver} aria-label={`Ver ${entrada.titulo}`}><Icono nombre="ojo" tamano={16} /> Ver</button>
        {puedeGuardar && (
          <button type="button" className="boton boton--principal boton--compacto" disabled={estado.ocupado} onClick={guardar} aria-label={`Guardar ${entrada.titulo} en tus documentos`}>
            <Icono nombre="descargar" tamano={16} /> {estado.ocupado ? 'Guardando…' : 'Guardar'}
          </button>
        )}
      </div>
    </article>
  );
}

// Documentación de una persona con un profesional (SC-49, revisión del 28-11-2026), ordenada por fecha: en la ficha del
// usuario con su profesional y en el historial del cliente que ve el profesional. "perspectiva" es quién mira; "otro", el
// nombre de la otra parte. El usuario puede subir un documento a esta ficha o enviárselo al profesional por el chat; el
// profesional se lo envía a su cliente por el chat.
// "plegable" (historial del cliente que ve el profesional, revisión del 28-11-2026): la documentación queda cerrada tras
// el botón «Documentación» con su cantidad, y al presionarlo se abre completa; así la ficha del cliente queda más limpia.
export default function DocumentacionPareja({ perspectiva, otro, profesional, chatId, entradas, onCambio, plegable = false }) {
  const [tipo, setTipo] = useState('todos');
  const [abierto, setAbierto] = useState(null);
  const [aviso, setAviso] = useState('');
  const [desplegada, setDesplegada] = useState(!plegable);
  const usuario = perspectiva === 'usuario';
  const visibles = entradas.filter((e) => tipo === 'todos' || (e.documento?.tipo ?? e.tipo) === tipo);
  const tipos = TIPOS_DOCUMENTO.filter(({ valor }) => entradas.some((e) => (e.documento?.tipo ?? e.tipo) === valor));
  const avisar = (texto) => { setAviso(texto); onCambio(); };
  async function eliminar(documento) {
    await eliminarDocumento(documento.id);
    avisar(`Eliminaste «${documento.titulo}».`);
  }

  const cantidad = `${entradas.length} ${entradas.length === 1 ? 'documento' : 'documentos'}`;
  if (plegable && !desplegada) {
    return (
      <section className="documentacion documentacion--plegada" aria-labelledby="titulo-documentacion">
        <h2 id="titulo-documentacion" className="documentacion__titulo-plegable">
          <button type="button" className="documentacion__abrir" aria-expanded="false" onClick={() => setDesplegada(true)}>
            <span className="documentacion__icono" aria-hidden="true"><Icono nombre="documento" tamano={20} /></span>
            <span className="documentacion__abrir-texto"><strong>Documentación</strong><span>{cantidad} con {otro}</span></span>
            <Icono nombre="chevronDerecha" tamano={20} />
          </button>
        </h2>
      </section>
    );
  }

  return (
    <section className="documentacion" aria-labelledby="titulo-documentacion">
      <div className="documentacion__cabecera">
        {plegable ? (
          <h2 id="titulo-documentacion" className="documentacion__titulo-plegable">
            <button type="button" className="documentacion__cerrar" aria-expanded="true" onClick={() => setDesplegada(false)}>
              <Icono nombre="documento" tamano={20} /> Documentación <span className="documentacion__cantidad">{cantidad}</span>
              <Icono nombre="chevron" tamano={18} />
            </button>
          </h2>
        ) : <h2 id="titulo-documentacion"><Icono nombre="documento" tamano={20} /> Documentación</h2>}
        <div className="documentacion__acciones">
          {usuario && (
            <button type="button" className="boton boton--principal boton--compacto" onClick={() => setAbierto('subir')}>
              <Icono nombre="mas" tamano={16} /> Subir documento
            </button>
          )}
          {chatId && (
            <button type="button" className={`boton ${usuario ? 'boton--secundario' : 'boton--principal'} boton--compacto`} onClick={() => setAbierto('enviar')}>
              <Icono nombre="enviar" tamano={16} /> Enviar a {otro}
            </button>
          )}
        </div>
      </div>
      <p className="texto-secundario documentacion__ayuda">
        {usuario
          ? `Recetas, licencias, exámenes y otros documentos con ${otro}, del más reciente al más antiguo. Solo tú puedes verlos.`
          : `Los documentos que se enviaron con ${otro} por el chat y los que guardaste, del más reciente al más antiguo.`}
      </p>
      {aviso && <Alerta tipo="exito">{aviso}</Alerta>}
      {tipos.length > 1 && (
        <div className="mis-documentos__tipos" role="group" aria-label="Tipo de documento">
          {[{ valor: 'todos', etiqueta: 'Todos' }, ...tipos].map(({ valor, etiqueta }) => (
            <button key={valor} type="button" className="chip" aria-pressed={tipo === valor} onClick={() => setTipo(valor)}>{etiqueta}</button>
          ))}
        </div>
      )}
      {!entradas.length && (
        <EstadoVacio compacto icono="documento" titulo="Aún no hay documentos" nivel={3}>
          {usuario
            ? `Cuando ${otro} te envíe una receta o una licencia por el chat aparecerá aquí. También puedes subir las tuyas.`
            : `Los documentos que te envíe ${otro} por el chat, o que tú le envíes, aparecerán aquí.`}
        </EstadoVacio>
      )}
      <div className="mis-documentos__lista">
        {visibles.map((e) => (e.fuente === 'guardado'
          ? <TarjetaDocumento key={e.clave} documento={e.documento} onEliminar={eliminar} />
          : <DocumentoDelChat key={e.clave} entrada={e} otro={otro} onGuardado={(d) => avisar(`Guardaste «${d.titulo}».`)} />))}
      </div>
      {abierto === 'subir' && (
        <SubirDocumento profesionales={profesional ? [profesional] : []} onCerrar={() => setAbierto(null)}
          onListo={({ documento }) => avisar(`Guardaste «${documento.titulo}» en tu ficha con ${otro}.`)} />
      )}
      {abierto === 'enviar' && (
        <SubirDocumento chatId={chatId} destinatario={otro} onCerrar={() => setAbierto(null)}
          onListo={() => avisar(`Le enviaste el documento a ${otro} por el chat.`)} />
      )}
    </section>
  );
}
