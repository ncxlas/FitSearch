import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import iconoMarca from '../assets/logo-fitsearch-icono.png';
import Alerta from '../components/Alerta.jsx';
import Despedida from '../components/Despedida.jsx';
import Icono from '../components/Icono.jsx';
import AsistentePortada from '../components/inicio/AsistentePortada.jsx';
import BuscadorPortada from '../components/inicio/BuscadorPortada.jsx';
import ParaProfesionales from '../components/inicio/ParaProfesionales.jsx';
import VitrinaObjetivos from '../components/inicio/VitrinaObjetivos.jsx';
import AccesosCitas from '../components/reservas/AccesosCitas.jsx';
import { useSesion } from '../context/SesionContext.jsx';
import useAnimacionesScroll from '../services/useAnimacionesScroll.js';
import './PortadaNueva.css';

// Portada pública de FitSearch. Escenario oscuro con luz
// de estudio, el nombre de lado a lado y, por delante, un notebook y dos celulares que muestran vistas reales de
// FitSearch (de personas y de profesionales). Debajo, todas las vistas en celular y en computador. Movimiento: al
// cargar entran el nombre y los equipos, las pantallas se alternan y, al bajar, cada plano se mueve a su ritmo. Todo se
// detiene si la persona pidió reducir el movimiento. Las capturas son de cuentas de prueba.

const IMAGENES = import.meta.glob('../assets/portada-nueva/vistas/*.webp', { eager: true, import: 'default' });
const imagenDe = (clave, modo) => IMAGENES[`../assets/portada-nueva/vistas/${clave}-${modo}.webp`];

const VISTAS = {
  personas: [
    { clave: 'inicio', nombre: 'Inicio', texto: 'Tus próximas citas, tu progreso del día y lo que más usas, a un toque.' },
    { clave: 'profesionales', nombre: 'Profesionales', texto: 'Buscas por especialidad o comuna y los ves en el mapa con sus reseñas.' },
    { clave: 'gimnasios', nombre: 'Gimnasios', texto: 'Consulta los horarios, servicios y ubicaciones de gimnasios.' },
    { clave: 'gimnasio', nombre: 'Ficha del gimnasio', texto: 'Calificación, horario de cada día, contacto y cómo llegar sin salir de FitSearch.' },
    { clave: 'asistente', nombre: 'Asistente IA', texto: 'Preguntas en tus palabras y te orienta en alimentación, entrenamiento y a quién buscar.' },
    { clave: 'comidas', nombre: 'Comidas', texto: 'Registras lo que comes con sus gramos y sigues tus calorías y macronutrientes.' },
    { clave: 'citas', nombre: 'Mis citas', texto: 'Tus reservas próximas y pasadas, con su estado y la confirmación de asistencia.' },
  ],
  profesionales: [
    { clave: 'pro-inicio', nombre: 'Inicio del profesional', texto: 'El resumen de tu semana, las atenciones de hoy y lo que te falta por hacer.' },
    { clave: 'pro-agenda', nombre: 'Agenda', texto: 'Publicas tus horarios, bloqueas fechas y confirmas las reservas de cada día.' },
    { clave: 'pro-reportes', nombre: 'Reportes', texto: 'Reservas por semana y por estado, cancelaciones y tu calificación promedio.' },
    { clave: 'pro-perfil', nombre: 'Perfil profesional', texto: 'Tu información, tus lugares de atención, tu experiencia y tus certificaciones.' },
    { clave: 'pro-asistente', nombre: 'Asistente del profesional', texto: 'Te resume la agenda y te lleva a la sección que necesitas.' },
  ],
};
const GRUPOS = [['personas', 'Para personas'], ['profesionales', 'Para profesionales']];
const NOMBRES = Object.fromEntries(Object.values(VISTAS).flat().map(({ clave, nombre }) => [clave, nombre]));
const MODOS = { escritorio: 'en el computador', movil: 'en el celular' };
const SECCIONES_PORTADA = [
  ['#vistas', 'Vistas'],
  ['#especialidades', 'Especialidades'],
  ['#asistente-portada', 'Asistente IA'],
  ['#para-profesionales', 'Para profesionales'],
];

// En la primera pantalla, el notebook alterna vistas de escritorio; a la izquierda, el celular del profesional y a la
// derecha, el de una persona.
const CICLO_NOTEBOOK = ['profesionales', 'pro-agenda', 'gimnasios', 'pro-reportes'];
const CICLO_PROFESIONAL = ['pro-agenda', 'pro-inicio', 'pro-asistente'];
const CICLO_PERSONA = ['inicio', 'asistente', 'gimnasio'];

function useMovimientoReducido() {
  const consulta = '(prefers-reduced-motion: reduce)';
  const [reducido, setReducido] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(consulta).matches === true);
  useEffect(() => {
    const medio = window.matchMedia?.(consulta);
    if (!medio) return undefined;
    const cambiar = () => setReducido(medio.matches);
    medio.addEventListener?.('change', cambiar);
    return () => medio.removeEventListener?.('change', cambiar);
  }, []);
  return reducido;
}

// Avanza cada «ms» milisegundos mientras la pestaña está a la vista; «desfase» evita que todo cambie a la vez.
function useCiclo(largo, ms, activo, desfase = 0) {
  const [indice, setIndice] = useState(0);
  useEffect(() => {
    if (!activo || largo < 2) return undefined;
    let intervalo;
    const inicio = setTimeout(() => {
      intervalo = setInterval(() => { if (!document.hidden) setIndice((i) => (i + 1) % largo); }, ms);
    }, desfase);
    return () => { clearTimeout(inicio); clearInterval(intervalo); };
  }, [largo, ms, activo, desfase]);
  return indice;
}

// Pantallas apiladas: se ve una y las demás esperan transparentes para cambiar con un fundido.
function Pantallas({ claves, modo, activa, primeraVisible = false }) {
  return claves.map((clave, i) => (
    <img key={clave} src={imagenDe(clave, modo)} width={modo === 'movil' ? 620 : 1280} height={modo === 'movil' ? 1342 : 800}
      className={`pn-pantalla${i === activa ? ' pn-pantalla--visible' : ''}`} decoding="async"
      loading={i === 0 && primeraVisible ? 'eager' : 'lazy'} aria-hidden={i !== activa}
      alt={i === activa ? `${NOMBRES[clave]} de FitSearch ${MODOS[modo]}` : ''} />
  ));
}
function Notebook({ className = '', children }) {
  return (
    <div className={`pn-notebook ${className}`}>
      <div className="pn-notebook__pantalla">{children}</div>
      <div className="pn-notebook__base" aria-hidden="true" />
    </div>
  );
}
function Celular({ className = '', children }) {
  return <div className={`pn-celular ${className}`}><div className="pn-celular__pantalla">{children}</div></div>;
}

// En pantallas angostas las secciones se esconden tras el botón de menú y se despliegan dentro de la misma barra.
// Se cierra al elegir una sección, con Escape (el foco vuelve al botón) o al tocar fuera de la barra.
function useMenuBarra() {
  const [abierto, setAbierto] = useState(false);
  const barra = useRef(null);
  const boton = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const alTeclear = (evento) => {
      if (evento.key !== 'Escape') return;
      setAbierto(false);
      boton.current?.focus();
    };
    const alTocarFuera = (evento) => { if (!barra.current?.contains(evento.target)) setAbierto(false); };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('pointerdown', alTocarFuera);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('pointerdown', alTocarFuera);
    };
  }, [abierto]);
  return { abierto, setAbierto, barra, boton };
}

function Marca({ ruta = '/' }) {
  function irAlComienzo(evento) {
    if (evento.button !== 0 || evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducido ? 'instant' : 'smooth' });
    document.getElementById('contenido')?.focus({ preventScroll: true });
  }

  return (
    <Link to={ruta} className="pn-marca" aria-label="FitSearch, ir al comienzo" onClick={irAlComienzo}>
      <img src={iconoMarca} alt="" width={30} height={30} />
      <span>FitSearch</span>
    </Link>
  );
}

export default function PortadaNueva({ heroeAlternativo, rutaMarca = '/' }) {
  const animaciones = useAnimacionesScroll();
  const { hash } = useLocation();
  const { aviso: avisoSesion, limpiarAviso } = useSesion();
  const [aviso, setAviso] = useState(avisoSesion);
  const cerrarDespedida = useCallback(() => setAviso(null), []);
  const esDespedida = aviso?.origen === 'cierre';
  useEffect(() => { limpiarAviso(); }, [limpiarAviso]);
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' });
  }, [hash]);

  const menu = useMenuBarra();
  const reducido = useMovimientoReducido();
  const [pausado, setPausado] = useState(false);
  const rotarVistas = !heroeAlternativo && !reducido && !pausado;
  const enNotebook = useCiclo(CICLO_NOTEBOOK.length, 4200, rotarVistas);
  const enProfesional = useCiclo(CICLO_PROFESIONAL.length, 4200, rotarVistas, 1400);
  const enPersona = useCiclo(CICLO_PERSONA.length, 4200, rotarVistas, 2800);
  const [grupo, setGrupo] = useState('personas');
  const [vista, setVista] = useState(VISTAS.personas[0].clave);
  const claves = VISTAS[grupo].map(({ clave }) => clave);
  const activa = Math.max(0, claves.indexOf(vista));
  const seleccionada = VISTAS[grupo][activa];
  const elegirGrupo = (nuevo) => { setGrupo(nuevo); setVista(VISTAS[nuevo][0].clave); };
  const pausaVistas = !reducido && (
    <button type="button" className="pn-pausa" onClick={() => setPausado(!pausado)}>
      {pausado ? 'Reanudar vistas' : 'Pausar vistas'}
    </button>
  );

  return (
    <div className={heroeAlternativo ? 'pn pn--propuesta' : 'pn'} ref={animaciones}>
      {esDespedida && <Despedida nombre={aviso.nombre} texto={aviso.texto} eliminada={aviso.eliminada} onCerrar={cerrarDespedida} />}
      <a className="pn-saltar" href="#contenido">Saltar al contenido</a>

      {/* La única superficie de vidrio de la página. */}
      <header className="pn-barra" ref={menu.barra} data-menu-abierto={menu.abierto || undefined}>
        <Marca ruta={rutaMarca} />
        {/* El botón va justo antes de las secciones para que, con el teclado, el foco pase del botón a ellas. */}
        <button type="button" ref={menu.boton} className="pn-barra__menu" aria-controls="pn-secciones" aria-expanded={menu.abierto}
          aria-label={menu.abierto ? 'Cerrar el menú de secciones' : 'Abrir el menú de secciones'} onClick={() => menu.setAbierto(!menu.abierto)}>
          <Icono nombre={menu.abierto ? 'cerrar' : 'menu'} tamano={22} />
        </button>
        <nav id="pn-secciones" className="pn-barra__secciones" aria-label="Secciones de la portada">
          <div className="pn-barra__enlaces">
            {SECCIONES_PORTADA.map(([href, nombre]) => (
              <a key={href} href={href} onClick={() => menu.setAbierto(false)}>{nombre}</a>
            ))}
          </div>
        </nav>
        <div className="pn-barra__cuenta">
          <Link to="/iniciar-sesion" className="pn-enlace">Iniciar sesión</Link>
          <Link to="/registro" className="pn-boton">Crear cuenta</Link>
        </div>
      </header>

      <main id="contenido" tabIndex={-1}>
        {aviso && !esDespedida && <div className="portada__ancho pn-aviso"><Alerta tipo={aviso.tipo}>{aviso.texto}</Alerta></div>}
        {heroeAlternativo || (
          <section className="pn-heroe" aria-labelledby="pn-titulo">
            <div className="pn-escena">
              <h1 id="pn-titulo" className="pn-nombre">
                <span className="pn-nombre__texto">FitSearch</span>
                <span className="solo-lector">: salud, deporte y bienestar en Chile</span>
              </h1>

              <div className="pn-capa pn-capa--notebook">
                <Notebook className="pn-entra pn-entra--notebook">
                  <Pantallas claves={CICLO_NOTEBOOK} modo="escritorio" activa={enNotebook} primeraVisible />
                </Notebook>
                <span className="pn-sombra pn-sombra--ancha" aria-hidden="true" />
              </div>
              <div className="pn-capa pn-capa--profesional">
                <Celular className="pn-entra pn-entra--izquierda">
                  <Pantallas claves={CICLO_PROFESIONAL} modo="movil" activa={enProfesional} primeraVisible />
                </Celular>
                <span className="pn-sombra" aria-hidden="true" />
              </div>
              <div className="pn-capa pn-capa--persona">
                <Celular className="pn-entra pn-entra--derecha">
                  <Pantallas claves={CICLO_PERSONA} modo="movil" activa={enPersona} primeraVisible />
                </Celular>
                <span className="pn-sombra" aria-hidden="true" />
              </div>

              {pausaVistas}
            </div>
            <ul className="pn-datos">
              <li className="pn-dato">Salud, deporte y bienestar en Chile.</li>
              <li className="pn-dato">Encuentra profesionales de la salud y gimnasios.</li>
              <li className="pn-dato">Organiza tu agenda profesional.</li>
              <li className="pn-dato">Reserva en línea y consulta al asistente IA.</li>
            </ul>
          </section>
        )}

        <section id="vistas" className="pn-seccion pn-galeria" aria-labelledby="pn-titulo-vistas">
          <div className="pn-galeria__texto">
            <h2 id="pn-titulo-vistas">FitSearch por dentro</h2>
            <div className="pn-grupos" role="group" aria-label="Vistas de">
              {GRUPOS.map(([clave, nombre]) => (
                <button key={clave} type="button" className="pn-grupos__opcion" aria-pressed={grupo === clave} onClick={() => elegirGrupo(clave)}>{nombre}</button>
              ))}
            </div>
            {/* Las dos listas ocupan el mismo lugar y la oculta solo deja de verse: la columna mantiene el alto de la más
                larga y, al cambiar de grupo, el notebook y el celular no saltan ni mueven lo que viene más abajo. */}
            <div className="pn-vistas-pila">
              {GRUPOS.map(([claveGrupo, nombreGrupo]) => {
                const visible = claveGrupo === grupo;
                return (
                  <ul key={claveGrupo} className="pn-vistas" aria-label={`Vistas ${nombreGrupo.toLowerCase()}`}
                    data-visible={visible || undefined} aria-hidden={!visible || undefined} inert={!visible}>
                    {VISTAS[claveGrupo].map(({ clave, nombre, texto }) => (
                      <li key={clave}>
                        <button type="button" className="pn-vistas__opcion" aria-pressed={visible && vista === clave} onClick={() => setVista(clave)}>
                          <span className="pn-vistas__nombre">{nombre}</span>
                          <span className="pn-vistas__texto">{texto}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                );
              })}
            </div>
          </div>
          <div className="pn-galeria__escenario" aria-live="polite">
            <Notebook className="pn-galeria__notebook">
              <Pantallas key={`${grupo}-escritorio`} claves={claves} modo="escritorio" activa={activa} />
            </Notebook>
            <Celular className="pn-galeria__celular">
              <Pantallas key={`${grupo}-movil`} claves={claves} modo="movil" activa={activa} />
            </Celular>
          </div>
          <p className="pn-galeria__descripcion">{seleccionada.texto}</p>
        </section>

        <section id="especialidades" className="pn-seccion" aria-labelledby="pn-titulo-especialidades">
          <h2 id="pn-titulo-especialidades">Encuentra apoyo para tu objetivo</h2>
          <VitrinaObjetivos ampliada />
          <details id="explorar-fitsearch" className="pn-busqueda">
            <summary>Buscar por especialidad y comuna</summary>
            <BuscadorPortada />
          </details>
        </section>

        <AsistentePortada />
        <ParaProfesionales />

        <section className="pn-seccion pn-cierre" aria-labelledby="pn-titulo-cierre">
          <h2 id="pn-titulo-cierre">Necesitas una cuenta para reservar horas.</h2>
          <p>Con la misma cuenta guardas tus comidas y conversas con el asistente.</p>
          <div className="pn-cierre__acciones">
            <Link to="/registro" className="pn-boton">Crear cuenta</Link>
            <Link to="/iniciar-sesion" className="pn-enlace pn-enlace--grande">Ya tengo una cuenta</Link>
          </div>
          <AccesosCitas variante="portada" />
        </section>
      </main>

      <footer className="pn-pie">
        <div className="portada__ancho pn-pie__contenido">
          <div className="pn-pie__marca">
            <Marca ruta={rutaMarca} />
            <p>Salud, deporte y bienestar. Más cerca de ti.</p>
            <p className="pn-pie__aviso">FitSearch entrega orientación general y no reemplaza la atención de un profesional de salud.</p>
          </div>
          <nav className="pn-pie__navegacion" aria-label="Enlaces del pie de página">
            <div>
              <h2>Explora FitSearch</h2>
              <ul>
                {SECCIONES_PORTADA.map(([href, nombre]) => <li key={href}><a href={href}>{nombre}</a></li>)}
              </ul>
            </div>
            <div>
              <h2>Cuenta</h2>
              <ul>
                <li><Link to="/iniciar-sesion">Iniciar sesión</Link></li>
                <li><Link to="/registro">Registrarse</Link></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="portada__ancho pn-pie__creditos">
          <p>© {new Date().getFullYear()} FitSearch · Proyecto Capstone · Duoc UC</p>
          <p>Las capturas muestran datos de prueba. Los mapas usan OpenFreeMap, OpenMapTiles y datos de OpenStreetMap.</p>
        </div>
      </footer>
    </div>
  );
}
