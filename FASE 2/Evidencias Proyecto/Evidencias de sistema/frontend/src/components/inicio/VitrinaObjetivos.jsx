import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icono from '../Icono.jsx';
import kinesiologia from '../../assets/inicio/kinesiologia.webp';
import nutricion from '../../assets/inicio/nutricion.webp';
import parque from '../../assets/inicio/bienestar-parque.webp';
import estiramiento from '../../assets/inicio/bienestar-inicio.webp';
import medico from '../../assets/perfil-profesional.webp';
import './VitrinaObjetivos.css';

// Vitrina de la portada: cada objetivo lleva a la especialidad que lo atiende. Las fotografías son ilustraciones
// (assets/inicio/README.md), no profesionales ni pacientes reales.
const OBJETIVOS = [
  { especialidad: 'Kinesiología', objetivo: 'Volver a trotar sin dolor de rodilla', texto: 'Una evaluación de cómo te mueves y ejercicios para recuperar la confianza paso a paso.', imagen: kinesiologia, encuadre: 'center 28%' },
  { especialidad: 'Nutrición', objetivo: 'Comer mejor sin dietas extremas', texto: 'Un plan que calce con tu rutina, tus gustos y lo que quieres lograr.', imagen: nutricion, encuadre: 'center 22%' },
  { especialidad: 'Entrenamiento personal', objetivo: 'Entrenar con alguien que te acompañe', texto: 'Sesiones a tu ritmo, presenciales u online, con un plan que avanza contigo.', imagen: parque, encuadre: '68% center' },
  { especialidad: 'Medicina deportiva', objetivo: 'Volver al deporte después de una lesión', texto: 'Un diagnóstico claro y los pasos para retomar tu actividad sin apuros.', imagen: medico, encuadre: 'center 18%' },
  { especialidad: 'Psicología deportiva', objetivo: 'Mantener la motivación y la constancia', texto: 'Herramientas para manejar la presión, los nervios y los días sin ganas.', imagen: estiramiento, encuadre: '30% center' },
];

const consultaReducida = '(prefers-reduced-motion: reduce)';

export default function VitrinaObjetivos({ ampliada = false }) {
  const idDetalle = useId();
  const raiz = useRef(null);
  const lista = useRef(null);
  const gesto = useRef(null);
  const [actual, setActual] = useState(0);
  const [pausada, setPausada] = useState(false);
  // El foco pausa la rotación para permitir recorrer las opciones con el teclado.
  const [focoDentro, setFocoDentro] = useState(false);
  const [fuera, setFuera] = useState(false);
  const [automatica, setAutomatica] = useState(() => Boolean(window.matchMedia && !window.matchMedia(consultaReducida).matches));

  // Con movimiento reducido no rota sola: la persona elige cada objetivo.
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const preferencia = window.matchMedia(consultaReducida);
    const cambiar = () => setAutomatica(!preferencia.matches);
    preferencia.addEventListener('change', cambiar);
    return () => preferencia.removeEventListener('change', cambiar);
  }, []);

  // Fuera de la pantalla se detiene: nadie la está mirando.
  useEffect(() => {
    if (!raiz.current || !window.IntersectionObserver) return undefined;
    const observador = new IntersectionObserver(([entrada]) => setFuera(!entrada.isIntersecting), { threshold: 0.2 });
    observador.observe(raiz.current);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!ampliada) return;
    const fila = lista.current;
    const opcion = fila?.children[actual];
    if (!opcion || fila.scrollWidth <= fila.clientWidth) return;

    const marco = fila.getBoundingClientRect();
    const limites = opcion.getBoundingClientRect();
    if (limites.left >= marco.left && limites.right <= marco.right) return;
    fila.scrollTo({ left: fila.scrollLeft + limites.left - marco.left, behavior: automatica ? 'smooth' : 'auto' });
  }, [actual, ampliada, automatica]);

  // La barra de progreso del objetivo activo es el reloj: al terminar su animación pasa al siguiente. Así, pausar
  // la barra (foco o el botón) también pausa la rotación, y al reanudar sigue desde donde iba.
  const avanza = automatica && !pausada && !focoDentro && !fuera;
  const desplazar = (paso) => setActual((indice) => (indice + paso + OBJETIVOS.length) % OBJETIVOS.length);
  const elegido = OBJETIVOS[actual];

  function mover(paso) {
    setPausada(true);
    desplazar(paso);
  }

  function seleccionarObjetivo(indice) {
    if (ampliada && indice !== actual) setPausada(true);
    setActual(indice);
  }

  function alternarPausa() {
    if (ampliada && pausada) setFocoDentro(false);
    setPausada(!pausada);
  }

  function iniciarGesto({ touches }) {
    gesto.current = touches.length === 1 ? touches[0] : null;
  }

  function terminarGesto({ changedTouches }) {
    const inicio = gesto.current;
    gesto.current = null;
    if (!inicio) return;
    const fin = Array.from(changedTouches).find(({ identifier }) => identifier === inicio.identifier);
    if (!fin) return;
    const dx = fin.clientX - inicio.clientX;
    const dy = fin.clientY - inicio.clientY;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) mover(dx < 0 ? 1 : -1);
  }

  function recorrerConTeclado(evento) {
    if (evento.altKey || evento.metaKey || evento.ctrlKey) return;
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
    evento.preventDefault();
    mover(evento.key === 'ArrowRight' ? 1 : -1);
  }

  const pausa = automatica && (
    <button type="button" className="vitrina__pausa" onClick={alternarPausa} aria-controls={idDetalle}
      aria-label={pausada ? 'Reanudar la rotación de objetivos' : 'Pausar la rotación de objetivos'}>
      <Icono nombre={pausada ? 'reproducir' : 'pausa'} tamano={18} />
    </button>
  );
  const progreso = automatica && <span className="vitrina__progreso" key={actual} onAnimationEnd={() => { if (avanza) desplazar(1); }} aria-hidden="true" />;

  return (
    <div ref={raiz} className={ampliada ? 'vitrina vitrina--ampliada' : 'vitrina'} data-automatica={automatica || undefined} data-avanza={avanza || undefined}
      onFocus={() => setFocoDentro(true)} onBlur={(evento) => { if (!evento.currentTarget.contains(evento.relatedTarget)) setFocoDentro(false); }}>
      <div className="vitrina__escenario">
        <div className="vitrina__visual" onTouchStart={ampliada ? iniciarGesto : undefined}
          onTouchEnd={ampliada ? terminarGesto : undefined} onTouchCancel={ampliada ? () => { gesto.current = null; } : undefined}>
          {OBJETIVOS.map(({ especialidad, imagen, encuadre }, indice) => (
            <img key={especialidad} className="vitrina__foto" src={imagen} alt="" width={760} height={900}
              loading="lazy" decoding="async" data-activa={indice === actual} style={{ objectPosition: encuadre }} />
          ))}
        </div>
        <div className="vitrina__detalle">
          <div id={idDetalle} aria-live={avanza ? 'off' : 'polite'}>
            <div className="vitrina__texto" key={elegido.especialidad}>
              <p className="vitrina__especialidad">{elegido.especialidad}</p>
              <h3>{elegido.objetivo}</h3>
              <p>{elegido.texto}</p>
              <Link to={`/profesionales?${new URLSearchParams({ especialidad: elegido.especialidad })}`} className="boton boton--principal">
                Ver profesionales de {elegido.especialidad} <Icono nombre="flecha" tamano={18} className="portada__flecha" />
              </Link>
            </div>
          </div>
          {ampliada && (
            <div className="vitrina__controles" role="group" aria-label="Navegación de objetivos" onKeyDown={recorrerConTeclado}>
              <button type="button" onClick={() => mover(-1)} aria-controls={idDetalle} aria-label="Objetivo anterior">
                Anterior
              </button>
              <span className="vitrina__posicion">{actual + 1} de {OBJETIVOS.length}</span>
              <button type="button" onClick={() => mover(1)} aria-controls={idDetalle} aria-label="Objetivo siguiente">
                Siguiente
              </button>
              {pausa}
            </div>
          )}
        </div>
        {ampliada ? progreso : pausa}
      </div>

      <ul ref={lista} className="vitrina__lista" aria-label="Objetivos">
        {OBJETIVOS.map(({ especialidad, objetivo, imagen, encuadre }, indice) => (
          <li key={especialidad}>
            <button type="button" className="vitrina__opcion" aria-pressed={indice === actual} onClick={() => seleccionarObjetivo(indice)}>
              <img src={imagen} alt="" width={56} height={56} loading="lazy" decoding="async" style={{ objectPosition: encuadre }} />
              <span><span className="vitrina__opcion-especialidad">{especialidad}</span><span className="vitrina__opcion-objetivo">{objetivo}</span></span>
              {!ampliada && indice === actual && progreso}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
