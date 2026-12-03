import reglas from '@shared/reglas.json';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { formatearNumero } from '../../services/formato.js';
import './MejorasAsistente.css';

// Piezas de la mejora del asistente de IA (SC-47): «¿Cómo voy hoy?», la valoración de cada respuesta y el permiso para
// usar el perfil.

const FILAS_DEL_DIA = [
  ['calorias', 'Calorías', 'kcal'], ['proteinasG', 'Proteínas', 'g'], ['carbohidratosG', 'Carbohidratos', 'g'], ['grasasG', 'Grasas', 'g'], ['aguaMl', 'Agua', 'ml'],
];

// Resumen del día tal como estaba al responder: lo que lleva frente al plan y la meta de agua.
export function ResumenDia({ resumen }) {
  return (
    <div className="resumen-ia">
      <p className="resumen-ia__titulo"><Icono nombre="actividad" tamano={18} /> Tu día de hoy</p>
      <dl className="resumen-ia__filas">
        {FILAS_DEL_DIA.map(([clave, nombre, unidad]) => {
          const { consumo, meta } = resumen[clave] ?? {};
          const avance = meta ? Math.min(consumo / meta, 1) : 0;
          return (
            <div key={clave} className="resumen-ia__fila">
              <dt>{nombre}</dt>
              <dd>
                <span className="resumen-ia__cifra">{formatearNumero(consumo ?? 0)}{meta ? ` / ${formatearNumero(meta)}` : ''} {unidad}</span>
                {meta ? (
                  <span className={`resumen-ia__barra${consumo > meta * 1.1 ? ' resumen-ia__barra--pasada' : ''}`} role="img"
                    aria-label={`${Math.round((consumo / meta) * 100)} % de la meta`}><span style={{ width: `${avance * 100}%` }} /></span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <Link to="/comidas" className="boton boton--secundario boton--compacto resumen-ia__boton">Ver mis comidas</Link>
    </div>
  );
}

// «¿Te sirvió?»: tocar de nuevo la opción elegida quita la valoración. El ícono elegido va relleno en el azul vivo.
// «¿Te sirvió?» (SC-47). Revisión del PO del 02-12-2026: si no sirvió, se puede contar por qué (un motivo y un comentario
// opcional) para que el administrador revise las opiniones; se avisa que el equipo puede leer esa pregunta y respuesta,
// sin el nombre de la persona. onGuardar recibe los cambios ({ valoracion }, { motivoValoracion, comentarioValoracion }).
const { motivosValoracion: MOTIVOS, comentarioValoracion: LIMITE_COMENTARIO } = reglas.asistente;
export function Valoracion({ valor = null, motivo = null, comentario = null, onGuardar }) {
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [contando, setContando] = useState(false);
  const [motivoElegido, setMotivoElegido] = useState(motivo);
  const [texto, setTexto] = useState(comentario ?? '');
  async function guardar(cambios, despues) {
    setOcupado(true);
    setError('');
    try {
      await onGuardar(cambios);
      despues?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }
  const valorar = (nuevo) => {
    const queda = valor === nuevo ? null : nuevo;
    guardar({ valoracion: queda }, () => setContando(queda === -1));
  };
  const enviarMotivo = (evento) => {
    evento.preventDefault();
    guardar({ motivoValoracion: motivoElegido, comentarioValoracion: texto.trim() || null }, () => setContando(false));
  };
  const etiquetaMotivo = MOTIVOS.find(({ valor: v }) => v === motivo)?.etiqueta;
  return (
    <div className="valoracion-ia">
      <div className="valoracion-ia__fila">
        <span className="valoracion-ia__pregunta">¿Te sirvió?</span>
        {[[1, 'meGusta', 'Me sirvió'], [-1, 'noMeGusta', 'No me sirvió']].map(([clave, icono, etiqueta]) => (
          <button key={clave} type="button" className="valoracion-ia__boton" aria-pressed={valor === clave} disabled={ocupado}
            aria-label={etiqueta} title={etiqueta} onClick={() => valorar(clave)}>
            <Icono nombre={icono} tamano={18} relleno={valor === clave} activo={valor === clave} />
          </button>
        ))}
        {valor === 1 && <span className="valoracion-ia__gracias" aria-live="polite">¡Gracias por contarnos!</span>}
        {valor === -1 && !contando && (
          <span className="valoracion-ia__gracias" aria-live="polite">
            {etiquetaMotivo ? `Motivo: ${etiquetaMotivo}. ` : 'Gracias, lo revisaremos. '}
            <button type="button" className="boton-texto" onClick={() => setContando(true)}>{etiquetaMotivo ? 'Cambiar' : 'Contar por qué'}</button>
          </span>
        )}
      </div>
      {valor === -1 && contando && (
        <form className="valoracion-ia__motivo" onSubmit={enviarMotivo} aria-label="Por qué no te sirvió">
          <p className="valoracion-ia__titulo">¿Qué faltó? <span>(opcional)</span></p>
          <div className="valoracion-ia__motivos" role="group" aria-label="Motivo">
            {MOTIVOS.map(({ valor: clave, etiqueta }) => (
              <button key={clave} type="button" className="chip-filtro" aria-pressed={motivoElegido === clave}
                onClick={() => setMotivoElegido(motivoElegido === clave ? null : clave)}>{etiqueta}</button>
            ))}
          </div>
          <label className="campo">
            <span className="solo-lector">Comentario</span>
            <textarea className="campo__control campo__control--area" rows={2} maxLength={LIMITE_COMENTARIO.max} value={texto}
              placeholder="Cuéntanos qué esperabas (opcional)" onChange={(e) => setTexto(e.target.value)} />
          </label>
          <p className="valoracion-ia__aviso">El equipo de FitSearch puede revisar esta pregunta y su respuesta, sin tu nombre ni tus datos personales, para mejorar el asistente.</p>
          <div className="valoracion-ia__acciones">
            <button type="submit" className="boton boton--principal boton--compacto" disabled={ocupado || (!motivoElegido && !texto.trim())}>Enviar</button>
            <button type="button" className="boton-texto" onClick={() => setContando(false)}>Ahora no</button>
          </div>
        </form>
      )}
      {error && <Alerta>{error}</Alerta>}
    </div>
  );
}

const QUE_SE_USA = 'tu edad, sexo, peso, estatura, actividad física, objetivo, comidas al día, horas de sueño y tu plan de alimentación';

// Antes de usar el perfil, el asistente pide permiso. La información de salud (dato sensible, Ley 21.719) se autoriza
// aparte. Nunca se comparten el nombre, el correo ni el teléfono, y se puede cambiar cuando se quiera.
export function PermisoPerfil({ actual = null, onGuardar, onCerrar }) {
  const [conSalud, setConSalud] = useState(actual === 'perfil_salud');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  async function guardar(permiso) {
    setOcupado(true);
    setError('');
    try {
      await onGuardar(permiso);
    } catch (e) {
      setError(e.message);
      setOcupado(false);
    }
  }
  return (
    <section className="permiso-ia" aria-labelledby="titulo-permiso-ia">
      <p id="titulo-permiso-ia" className="permiso-ia__titulo">
        {actual === null ? 'Antes de empezar: ¿me das permiso para usar los datos de tu perfil?' : '¿Uso los datos de tu perfil?'}
      </p>
      <p>Así mis consejos se ajustan a ti. Usaría {QUE_SE_USA}. Nunca comparto tu nombre, tu correo ni tu teléfono.</p>
      <label className="permiso-ia__salud">
        <input type="checkbox" checked={conSalud} onChange={(e) => setConSalud(e.target.checked)} />
        <span>Incluir también mi información de salud (condiciones, medicamentos y alergias)</span>
      </label>
      <Alerta>{error}</Alerta>
      <div className="permiso-ia__acciones">
        <button type="button" className="boton boton--principal boton--compacto" disabled={ocupado} onClick={() => guardar(conSalud ? 'perfil_salud' : 'perfil')}>
          Sí, usar mi perfil
        </button>
        <button type="button" className="boton boton--secundario boton--compacto" disabled={ocupado} onClick={() => guardar('no')}>
          {actual === null ? 'Ahora no' : 'No usar mi perfil'}
        </button>
        {onCerrar && <button type="button" className="boton-texto" onClick={onCerrar}>Cancelar</button>}
      </div>
      <p className="permiso-ia__nota">Lo que escribes y, si lo autorizas, ese resumen de tu perfil se procesan con un servicio de IA externo. Puedes cambiar esta decisión cuando quieras.</p>
    </section>
  );
}
