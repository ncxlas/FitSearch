import { useEffect, useRef, useState } from 'react';
import CampoRut from './CampoRut.jsx';
import useRutPendiente from './useRutPendiente.js';
import './LugaresReserva.css';
import { MENSAJE_RUT, normalizarRut } from '../../services/validaciones.js';
import { Link, useSearchParams } from 'react-router-dom';
import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { solicitar } from '../../services/api.js';
import { crearIcs, descargarIcs, fechaHorario, fechaLarga, futura, minutosEntre, textoDuracion } from '../../services/agenda.js';
import { direccionDe, etiquetaModalidad, primerNombre } from '../../services/formato.js';
import CalendarioMes from './CalendarioMes.jsx';
import useAgenda from './useAgenda.js';
import './ReservarHora.css';
import Avatar from '../Avatar.jsx';

function duracionDe(bloques) {
  const minutos = [...new Set(bloques.map((b) => minutosEntre(b.horaInicio, b.horaFin)))].sort((a, b) => a - b);
  if (!minutos.length) return '';
  return minutos.length === 1 ? textoDuracion(minutos[0]) : `${textoDuracion(minutos[0])} a ${textoDuracion(minutos.at(-1))}`;
}

function lugarDe(profesional) {
  const { modalidad, comuna } = profesional;
  const presencial = direccionDe(profesional) || comuna || 'Presencial';
  if (modalidad === 'online') return 'Atención online';
  return modalidad === 'ambas' ? `${presencial} u online` : presencial;
}

// «Avísame si se libera una hora» (09-11-2026): cuando el profesional no tiene horas, el usuario se anota y recibe un
// correo cuando publique una o se cancele una reserva.
function ListaEspera({ profesionalId, nombre }) {
  const [estado, setEstado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let activo = true;
    solicitar(`/profesionales/${profesionalId}/lista-espera`).then((r) => activo && setEstado(r)).catch(() => activo && setEstado({ enLista: false }));
    return () => { activo = false; };
  }, [profesionalId]);
  async function cambiar(anotarse) {
    setOcupado(true);
    setError('');
    try {
      setEstado(await solicitar(`/profesionales/${profesionalId}/lista-espera`, { metodo: anotarse ? 'POST' : 'DELETE' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <div className="lista-espera">
      <span className="lista-espera__icono" aria-hidden="true"><Icono nombre="campana" tamano={22} /></span>
      <div className="lista-espera__texto" aria-live="polite">
        <strong>{primerNombre(nombre)} no tiene horas disponibles por ahora</strong>
        <span>{estado?.enLista
          ? 'Estás en la lista de espera: te escribiremos por correo cuando publique una hora o se libere una.'
          : 'Anótate y te avisamos por correo apenas publique una hora o alguien cancele la suya.'}</span>
        <Alerta>{error}</Alerta>
      </div>
      {estado && (estado.enLista ? (
        <button type="button" className="boton boton--secundario boton--compacto" disabled={ocupado} onClick={() => cambiar(false)}>Salir de la lista</button>
      ) : (
        <button type="button" className="boton boton--principal boton--compacto" disabled={ocupado} onClick={() => cambiar(true)}>
          <Icono nombre="campana" tamano={18} /> Avísame si se libera una hora
        </button>
      ))}
    </div>
  );
}

// Respuesta en botones del mismo ancho (primera visita y modalidad). También la usa la reserva desde el asistente (SC-47).
export function Opciones({ nombre, leyenda, opciones, valor, onCambiar }) {
  return (
    <fieldset className="opciones-reserva">
      <legend>{leyenda}</legend>
      <div className="opciones-reserva__grupo">
        {opciones.map(([clave, texto]) => (
          <label key={String(clave)} className="opciones-reserva__opcion">
            <input type="radio" name={nombre} required checked={valor === clave} onChange={() => onCambiar(clave)} />
            <span>{texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Reserva de una hora desde la ficha del profesional (FS-HU-14, rediseño de la SC-20): calendario del mes con los días
// que tienen horas, lista de horas del día, "Confirmar" en la misma fila, mensaje obligatorio y solicitud enviada, que
// queda pendiente hasta que el profesional la confirme. El archivo .ics se genera en el navegador, sin servicios externos.
export default function ReservarHora({ profesional }) {
  const { id: profesionalId, nombre, especialidad, modalidad } = profesional;
  const [revision, setRevision] = useState(0);
  const { datos, error: errorCarga } = useAgenda(`/profesionales/${profesionalId}/disponibilidades`, revision);
  // Límite del PO: una reserva activa por usuario con cada profesional. Se avisa antes de elegir la hora.
  const { datos: misReservas } = useAgenda('/reservas', revision);
  const reservaActiva = misReservas?.reservas.find(
    (r) => r.profesional.id === Number(profesionalId) && r.estado !== 'cancelada' && futura(r),
  );
  // Desde el buscador se puede llegar con una hora ya elegida (?hora=ID, 09-11-2026).
  const [parametros] = useSearchParams();
  const horaPedida = Number(parametros.get('hora')) || null;
  const [mesElegido, setMesElegido] = useState(null);
  const [diaElegido, setDiaElegido] = useState(null);
  const [bloqueId, setBloqueId] = useState(horaPedida);
  const [primeraVisita, setPrimeraVisita] = useState(null);
  const [modalidadElegida, setModalidadElegida] = useState(null);
  const seccion = useRef(null);
  const [paso, setPaso] = useState('elegir');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [enviada, setEnviada] = useState(null);
  // SC-49: el RUT se pide una sola vez, al reservar la primera hora.
  const [pideRut, setPideRut] = useState(false);
  const [rutPendiente] = useRutPendiente();
  const [rut, setRut] = useState('');
  const [errorRut, setErrorRut] = useState('');
  const conRut = rutPendiente || pideRut;
  const campoMensaje = useRef(null);
  const tituloEnviada = useRef(null);

  // SC-49 (feedback de usuaria): si atiende en varios lugares, cada uno tiene su agenda. Se elige el lugar y se ven solo
  // sus horas. ?lugar= llega desde «Ver horas en…» del mapa; con ?hora= se toma el lugar de esa hora.
  const otrosLugares = modalidad === 'online' ? [] : profesional.lugares ?? [];
  const lugares = otrosLugares.length ? [
    { clave: 'principal', titulo: profesional.comuna || 'Lugar principal', detalle: direccionDe(profesional) || null, ubicacionId: null },
    ...otrosLugares.map((l) => ({ clave: String(l.id), titulo: l.comuna || l.nombre, detalle: [l.nombre, l.direccion].filter(Boolean).join(' · '), ubicacionId: l.id })),
  ] : [];
  const [lugarElegido, setLugarElegido] = useState(null);
  // «Ver horas aquí» del perfil (28-11-2026) cambia ?lugar=: manda sobre el lugar que se había elegido a mano.
  const lugarParametro = parametros.get('lugar');
  const [parametroAnterior, setParametroAnterior] = useState(lugarParametro);
  if (parametroAnterior !== lugarParametro) { setParametroAnterior(lugarParametro); setLugarElegido(null); }
  const todos = datos?.horarios || [];
  const lugarDeLaHora = todos.find((b) => b.id === horaPedida);
  const lugarPedido = lugares.find((l) => l.clave === parametros.get('lugar'))?.clave;
  const claveLugar = lugares.length
    ? lugarElegido ?? (lugarDeLaHora ? String(lugarDeLaHora.ubicacionId ?? 'principal') : lugarPedido ?? 'principal') : null;
  const lugarActual = lugares.find((l) => l.clave === claveLugar) ?? null;
  // Días con horas libres (la API solo entrega horas futuras y sin reserva activa).
  const horarios = lugarActual ? todos.filter((b) => (b.ubicacionId ?? null) === lugarActual.ubicacionId) : todos;
  const porDia = new Map();
  for (const bloque of horarios) porDia.set(bloque.fecha, [...(porDia.get(bloque.fecha) || []), bloque]);
  const fechas = [...porDia.keys()].sort();
  const meses = [...new Set(fechas.map((fecha) => fecha.slice(0, 7)))];
  const bloque = horarios.find((b) => b.id === bloqueId) || null;
  const mes = meses.includes(mesElegido) ? mesElegido : bloque?.fecha.slice(0, 7) ?? meses[0];
  const fechasDelMes = fechas.filter((fecha) => fecha.startsWith(mes));
  const dia = fechasDelMes.includes(diaElegido) ? diaElegido : bloque?.fecha.startsWith(mes) ? bloque.fecha : fechasDelMes[0];
  const bloquesDelDia = porDia.get(dia) || [];
  const preelegida = Boolean(datos && ((horaPedida && horarios.some((b) => b.id === horaPedida)) || lugarPedido));

  // Si llegó con una hora elegida, la sección de reserva queda a la vista.
  useEffect(() => {
    if (!preelegida) return;
    const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    seccion.current?.scrollIntoView?.({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
  }, [preelegida]);

  useEffect(() => {
    if (paso === 'mensaje') campoMensaje.current?.focus();
    if (paso === 'enviada') tituloEnviada.current?.focus();
  }, [paso]);

  const elegirDia = (fecha) => {
    setDiaElegido(fecha);
    setBloqueId(null);
  };
  const irAMes = (destino) => {
    setMesElegido(destino);
    setDiaElegido(null);
    setBloqueId(null);
  };
  async function enviar(evento) {
    evento.preventDefault();
    setError('');
    setErrorRut('');
    if (conRut && !normalizarRut(rut)) { setErrorRut(MENSAJE_RUT); return; }
    setOcupado(true);
    try {
      const cuerpo = {
        disponibilidadId: bloque.id, mensaje, primeraVisita,
        ...(modalidad === 'ambas' && { modalidad: modalidadElegida }),
        ...(conRut && { rut: normalizarRut(rut) }),
      };
      const { reserva } = await solicitar('/reservas', { metodo: 'POST', cuerpo });
      setEnviada({ ...reserva, horario: reserva?.horario || bloque });
      setPaso('enviada');
      setMensaje('');
      setRevision((r) => r + 1);
    } catch (e) {
      // SC-49: sin RUT en la cuenta (o uno ya usado por otra cuenta), el campo lo explica sin perder lo escrito.
      if (e.detalles?.rut) { setPideRut(true); setErrorRut(e.detalles.rut); return; }
      setError(e.message);
      if (e.estado === 409 && e.detalles?.motivo !== 'limite_por_profesional') {
        // Otra persona tomó la hora: se vuelve a elegir con las horas actualizadas, conservando el mensaje.
        setBloqueId(null);
        setPaso('elegir');
      }
      if (e.estado === 409) setRevision((r) => r + 1);
    } finally {
      setOcupado(false);
    }
  }

  const agregarAlCalendario = () => {
    const { horario } = enviada;
    const lugar = lugarActual && lugarActual.ubicacionId ? [lugarActual.detalle, lugarActual.titulo].filter(Boolean).join(', ') : lugarDe(profesional);
    descargarIcs(crearIcs({ id: enviada.id, horario, profesional, lugar }), `cita-fitsearch-${horario.fecha}.ics`);
  };
  const cambiarLugar = (clave) => {
    setLugarElegido(clave);
    setMesElegido(null);
    setDiaElegido(null);
    setBloqueId(null);
    setPaso('elegir');
  };

  let contenido;
  if (paso === 'enviada') {
    const { horario } = enviada;
    contenido = (
      <div className="reserva-enviada">
        <span className="reserva-enviada__check"><Icono nombre="check" tamano={34} /></span>
        <h3 ref={tituloEnviada} tabIndex={-1}>Solicitud enviada</h3>
        <p className="reserva-enviada__cuando">
          <span className="reserva-enviada__fecha">{fechaLarga(horario.fecha)}</span> · {horario.horaInicio} – {horario.horaFin}
        </p>
        {enviada.estado === 'confirmada' ? (
          <>
            <span className="reserva-enviada__estado reserva-enviada__estado--confirmada">Confirmada</span>
            <p className="reserva-enviada__texto">{primerNombre(nombre)} confirma sus reservas al instante. Te enviaremos un recordatorio el día antes.</p>
          </>
        ) : (
          <>
            <span className="reserva-enviada__estado">Pendiente de confirmación</span>
            <p className="reserva-enviada__texto">
              {primerNombre(nombre)} revisará tu solicitud. Te avisaremos por correo y verás si la confirma en Mis citas.
            </p>
          </>
        )}
        <div className="reserva-enviada__acciones">
          <button type="button" className="boton boton--secundario boton--compacto" onClick={agregarAlCalendario}>
            <Icono nombre="descargar" tamano={18} /> Agregar al calendario
          </button>
          <Link to={`/mensajes?reserva=${enviada.id}`} className="boton boton--secundario boton--compacto">
            <Icono nombre="chat" tamano={18} /> Escribirle
          </Link>
          <Link to="/citas" className="boton boton--principal boton--compacto">Ver mis citas</Link>
        </div>
        <p className="reserva-enviada__nota">El archivo .ics se abre con Google Calendar, Outlook o el calendario del celular.</p>
      </div>
    );
  } else if (!datos && !errorCarga) {
    contenido = <p className="texto-secundario" role="status">Cargando horarios…</p>;
  } else if (errorCarga) {
    contenido = (
      <div>
        <Alerta>{errorCarga}</Alerta>
        <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setRevision((r) => r + 1)}>Reintentar</button>
      </div>
    );
  } else if (reservaActiva) {
    contenido = (
      <p className="agenda__vacio" role="status">
        Ya tienes una reserva {reservaActiva.estado} con este profesional para el {fechaHorario(reservaActiva.horario)}. Para pedir
        otra hora, primero cancélala en <Link to="/citas">Mis citas</Link>. ¿Necesitas coordinar algo?{' '}
        <Link to={`/mensajes?reserva=${reservaActiva.id}`}>Escríbele un mensaje</Link>.
      </p>
    );
  } else if (!fechas.length && lugarActual && todos.length) {
    // SC-49: sin horas en este lugar, pero sí en otro.
    contenido = <p className="agenda__vacio" role="status">No hay horas disponibles en {lugarActual.titulo} por ahora. Elige otro lugar para ver sus horas.</p>;
  } else if (!fechas.length) {
    contenido = <ListaEspera profesionalId={profesionalId} nombre={nombre} />;
  } else {
    const anterior = meses.findLast((m) => m < mes);
    const siguiente = meses.find((m) => m > mes);
    contenido = (
      <div className="reserva">
        <aside className="reserva__resumen" aria-label="Resumen de la reserva">
          <Avatar className="avatar avatar--grande" nombre={nombre} fotoUrl={profesional.fotoUrl} />
          <p className="reserva__profesional"><strong>{nombre}</strong><span>{especialidad}</span></p>
          <ul className="reserva__datos">
            <li><Icono nombre="reloj" tamano={18} /> {duracionDe(bloque ? [bloque] : bloquesDelDia)}</li>
            <li><Icono nombre={modalidad === 'presencial' ? 'pin' : 'video'} tamano={18} /> {etiquetaModalidad(modalidad)}</li>
            {lugarActual && <li><Icono nombre="pin" tamano={18} /> {lugarActual.titulo}{lugarActual.detalle ? ` · ${lugarActual.detalle}` : ''}</li>}
            <li><Icono nombre="globo" tamano={18} /> Hora de Chile (Santiago)</li>
            {bloque && (
              <li className="reserva__datos-elegido">
                <Icono nombre="calendario" tamano={18} /> {fechaLarga(bloque.fecha)}, {bloque.horaInicio} – {bloque.horaFin}
              </li>
            )}
          </ul>
          <p className="reserva__nota">Tu solicitud queda pendiente hasta que {primerNombre(nombre)} la confirme.</p>
        </aside>

        {paso === 'mensaje' && bloque ? (
          <form className="reserva__mensaje" onSubmit={enviar}>
            <button type="button" className="boton-texto reserva__cambiar" onClick={() => { setError(''); setPaso('elegir'); }}>
              <Icono nombre="flechaIzquierda" tamano={16} /> Cambiar hora
            </button>
            <h3>Cuéntale qué necesitas</h3>
            <p className="texto-secundario">{fechaLarga(bloque.fecha)}, {bloque.horaInicio} – {bloque.horaFin}</p>
            <label className="campo">
              <span className="campo__etiqueta">Qué necesitas consultar</span>
              <textarea ref={campoMensaje} className="campo__control campo__control--area" required minLength={10} maxLength={500}
                value={mensaje} onChange={(e) => setMensaje(e.target.value)} disabled={ocupado} aria-describedby="ayuda-mensaje-reserva" />
            </label>
            <p id="ayuda-mensaje-reserva" className="campo__ayuda">
              Entre 10 y 500 caracteres ({mensaje.length}/500). El mensaje solo lo verán tú y el profesional.
            </p>
            <Opciones nombre="primera-visita" leyenda={`¿Es tu primera visita con ${primerNombre(nombre)}?`} valor={primeraVisita}
              opciones={[[true, 'Sí, es la primera'], [false, 'No, ya me atendió']]} onCambiar={setPrimeraVisita} />
            {modalidad === 'ambas' && (
              <Opciones nombre="modalidad" leyenda="¿Cómo quieres atenderte?" valor={modalidadElegida}
                opciones={[['presencial', 'Presencial'], ['online', 'Online']]} onCambiar={setModalidadElegida} />
            )}
            {conRut && <CampoRut id={`rut-reserva-${profesionalId}`} valor={rut} onCambio={(v) => { setRut(v); setErrorRut(''); }} error={errorRut} disabled={ocupado} />}
            <button className="boton boton--principal" disabled={ocupado || primeraVisita === null || (modalidad === 'ambas' && !modalidadElegida)}>
              {ocupado ? 'Enviando…' : 'Enviar solicitud de reserva'}
            </button>
          </form>
        ) : (
          <>
            <div className="reserva__calendario">
              <p className="reserva__titulo">Elige día y hora</p>
              <CalendarioMes id={`mes-reserva-${profesionalId}`} mes={mes} dia={dia} onElegir={elegirDia} onMes={irAMes}
                anterior={anterior} siguiente={siguiente} etiquetaAnterior="Mes anterior con horas" etiquetaSiguiente="Mes siguiente con horas"
                describirDia={(fecha) => {
                  const cantidad = porDia.get(fecha)?.length || 0;
                  return {
                    habilitado: cantidad > 0, marcado: cantidad > 0,
                    etiqueta: `${fechaLarga(fecha)}, ${cantidad ? `${cantidad} ${cantidad === 1 ? 'hora disponible' : 'horas disponibles'}` : 'sin horas disponibles'}`,
                  };
                }} />
            </div>

            <div className="reserva__horas">
              <h3 className="reserva__dia-titulo">{fechaLarga(dia)}</h3>
              <p className="texto-secundario">{bloquesDelDia.length} {bloquesDelDia.length === 1 ? 'hora disponible' : 'horas disponibles'}</p>
              <ul className="reserva__lista" aria-label={`Horas del ${fechaLarga(dia)}`}>
                {bloquesDelDia.map((b) => {
                  const elegido = b.id === bloqueId;
                  return (
                    <li key={b.id} className={`reserva__hora${elegido ? ' reserva__hora--elegida' : ''}`}>
                      <button type="button" className="reserva__hora-boton" aria-pressed={elegido} aria-label={`${b.horaInicio} a ${b.horaFin}`}
                        onClick={() => setBloqueId(elegido ? null : b.id)}>
                        {b.horaInicio}
                      </button>
                      {elegido && (
                        <button type="button" className="reserva__confirmar" aria-label={`Confirmar ${b.horaInicio} a ${b.horaFin}`}
                          onClick={() => { setError(''); setPaso('mensaje'); }}>
                          Confirmar
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <section ref={seccion} className="ficha__seccion reservar" aria-labelledby="titulo-reservar">
      <h2 id="titulo-reservar">Reservar una hora</h2>
      {/* SC-49: un profesional con varios lugares tiene una agenda por lugar. */}
      {lugares.length > 0 && paso !== 'enviada' && !reservaActiva && (
        <fieldset className="reservar__lugares">
          <legend>¿Dónde quieres atenderte?</legend>
          <div className="reservar__lugares-opciones">
            {lugares.map((l) => {
              const cantidad = todos.filter((b) => (b.ubicacionId ?? null) === l.ubicacionId).length;
              return (
                <button key={l.clave} type="button" className="reservar__lugar" aria-pressed={claveLugar === l.clave} onClick={() => cambiarLugar(l.clave)}>
                  <strong>{l.titulo}</strong>
                  {l.detalle && <span>{l.detalle}</span>}
                  {datos && <small>{cantidad ? `${cantidad} ${cantidad === 1 ? 'hora' : 'horas'}` : 'Sin horas'}</small>}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {error && <Alerta>{error}</Alerta>}
      {contenido}
    </section>
  );
}
