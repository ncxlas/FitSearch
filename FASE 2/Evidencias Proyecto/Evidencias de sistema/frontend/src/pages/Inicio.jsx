import useAnimacionesScroll from '../services/useAnimacionesScroll.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alerta from '../components/Alerta.jsx';
import BuscadorGeneral from '../components/BuscadorGeneral.jsx';
import AccesosCitas from '../components/reservas/AccesosCitas.jsx';
import EstadoVacio from '../components/EstadoVacio.jsx';
import Icono from '../components/Icono.jsx';
import AguaHoy from '../components/inicio/AguaHoy.jsx';
import DocumentosRecientes from '../components/documentos/DocumentosRecientes.jsx';
import Especialidades from '../components/inicio/Especialidades.jsx';
import fotoInicio from '../assets/inicio/bienestar-inicio.webp';
import { SECCIONES } from '../components/diseno/secciones.js';
import TarjetaProfesional from '../components/profesionales/TarjetaProfesional.jsx';
import { useSesion } from '../context/SesionContext.jsx';
import { obtenerDia } from '../services/comidas.service.js';
import { formatearNumero, primerNombre } from '../services/formato.js';
import { obtenerPerfil } from '../services/perfil.service.js';
import { buscarProfesionales } from '../services/profesional.service.js';
import { MisCitas } from './Agenda.jsx';
import { ubicacionSiHayPermiso } from '../services/ubicacion.js';
import Carrusel from '../components/Carrusel.jsx';
import './Inicio.css';
import './InicioRedisenado.css';

// El nombre se muestra con mayúscula inicial aunque la cuenta se haya registrado en minúsculas («nicolas» → «Nicolas»).
const nombreVisible = (nombre) => {
  const primero = primerNombre(nombre);
  return primero.charAt(0).toLocaleUpperCase('es-CL') + primero.slice(1);
};
const MACRONUTRIENTES = [
  { clave: 'proteinasG', nombre: 'Proteínas', tono: 'proteinas' },
  { clave: 'carbohidratosG', nombre: 'Carbohidratos', tono: 'carbohidratos' },
  { clave: 'grasasG', nombre: 'Grasas', tono: 'grasas' },
];

function MacrosHoy({ consumo, metas }) {
  return <div className="inicio-macros" role="group" aria-labelledby="titulo-macros-inicio">
    <h3 id="titulo-macros-inicio">Macros de hoy</h3>
    <dl className="inicio-macros__lista">
      {MACRONUTRIENTES.map(({ clave, nombre, tono }) => {
        const valor = Number.isFinite(consumo?.[clave]) ? consumo[clave] : null;
        const meta = Number.isFinite(metas?.[clave]) && metas[clave] > 0 ? metas[clave] : null;
        return <div key={clave} className={`inicio-macros__nutriente inicio-macros__nutriente--${tono}`}>
          <dt>{nombre}</dt>
          <dd><strong>{valor === null ? '—' : formatearNumero(valor)}</strong><span>{meta ? ` / ${formatearNumero(meta)}` : ''} g</span></dd>
          {valor !== null && meta !== null && <div className="inicio-macros__barra" role="progressbar" aria-label={`${nombre} de hoy`}
            aria-valuemin={0} aria-valuemax={meta} aria-valuenow={Math.min(Math.max(valor, 0), meta)}
            aria-valuetext={`${formatearNumero(valor)} g consumidos de ${formatearNumero(meta)} g de meta`}>
            <span style={{ transform: `scaleX(${Math.min(Math.max(valor / meta, 0), 1)})` }} />
          </div>}
        </div>;
      })}
    </dl>
  </div>;
}

// consumidas: calorías registradas hoy en Comidas (FS-HU-10), o null si aún no se cargan o no se pudieron cargar.
// «Pasos hoy» se quitó (SC-33): contar pasos necesita relojes o pulseras, que quedan fuera del alcance.
// «Agua hoy» se registra a mano desde aquí (FS-HU-33).
function TarjetaProgreso({ kcal, consumidas, consumo, metas, error, onReintentar }) {
  return (
    <section className="panel-tarjeta inicio__progreso" aria-labelledby="titulo-progreso">
      <h2 id="titulo-progreso" className="panel-tarjeta__titulo"><span className="panel-tarjeta__icono"><Icono nombre="grafico" tamano={20} /></span> Tu progreso</h2>
      <ul className="progreso">
        {error && <li><p role="alert">No pudimos cargar las calorías de hoy. <button type="button" className="boton-texto" onClick={onReintentar}>Reintentar calorías</button></p></li>}
        <li className="progreso__calorias">
          <span className="progreso__icono progreso__icono--calorias"><Icono nombre="fuego" tamano={22} /></span>
          <div>
            <span className="progreso__nombre">Calorías hoy</span>
            <strong className="progreso__valor">
              {consumidas === null ? <span aria-hidden="true">—</span> : formatearNumero(consumidas)}
              {kcal ? <small> / {formatearNumero(kcal)} kcal</small> : <small> kcal</small>}
            </strong>
            {!kcal && <Link to="/perfil" className="progreso__enlace">Completa tus datos para estimar tu meta</Link>}
            <Link to="/comidas" className="progreso__enlace">Registrar comida</Link>
          </div>
        </li>
        <li className="progreso__macros"><MacrosHoy consumo={consumo} metas={metas} /></li>
        <li className="progreso__agua">
          <span className="progreso__icono progreso__icono--agua"><Icono nombre="gota" tamano={22} /></span>
          <AguaHoy />
        </li>
      </ul>
      <p className="progreso__nota">Consumo de hoy y metas de tu plan en <Link to="/comidas">Comidas</Link>.</p>
    </section>
  );
}

// SC-49 (feedback de usuaria): bajo las próximas citas, un recuadro con los últimos documentos para encontrarlos rápido.
function TarjetaCitas() {
  return (
    <div className="panel-tarjeta inicio__citas"><MisCitas compacto /><DocumentosRecientes /></div>
  );
}

// Inicio del usuario con sesión, según el mockup (FS-HU-21). Solo usa datos reales de la API:
// lo que aún no existe se muestra como estado vacío o "Próximamente".
export default function Inicio() {
  const animaciones = useAnimacionesScroll();
  const { sesion, marcarRolPendiente } = useSesion();
  const [intento, setIntento] = useState(0);
  const [perfil, setPerfil] = useState(null);
  const [destacados, setDestacados] = useState(null);
  // Calorías de hoy y la meta del plan de alimentación (Comidas); null si aún no se cargan o no se pudieron cargar.
  const [hoy, setHoy] = useState(null);

  useEffect(() => {
    let activo = true;
    // Si las comidas no cargan, la tarjeta muestra «—» y el resto del Inicio sigue igual.
    obtenerDia()
      .then(({ consumo, objetivo }) => activo && setHoy({ calorias: consumo.calorias, meta: objetivo?.calorias ?? null, consumo, objetivo }))
      .catch((error) => activo && setHoy({ error: error.message }));
    return () => { activo = false; };
  }, [intento]);

  useEffect(() => {
    let activo = true;
    obtenerPerfil()
      .then((datos) => activo && setPerfil({ intento, datos }))
      .catch((error) => activo && setPerfil({ intento, error: error.message }));
    return () => { activo = false; };
  }, [intento]);

  useEffect(() => {
    let activo = true;
    // La distancia solo aparece si la persona ya autorizó su ubicación; el Inicio no la pide.
    ubicacionSiHayPermiso()
      // Ocho para el carrusel (SC-49, 28-11-2026): avanza solo y se recorren con las flechas o el dedo.
      .then((coords) => buscarProfesionales({ orden: 'destacados', limite: 8 }, coords))
      .then((respuesta) => activo && setDestacados({ intento, ...respuesta }))
      .catch((error) => activo && setDestacados({ intento, error: error.message }));
    return () => { activo = false; };
  }, [intento]);

  // El tipo de cuenta define las pantallas: sin elegirlo, RutaProtegida lleva a "Elegir perfil" (DAS, D25).
  const rolPendiente = perfil?.datos?.pasos.tipoCuenta === false;
  useEffect(() => {
    if (rolPendiente) marcarRolPendiente();
  }, [rolPendiente, marcarRolPendiente]);
  if (rolPendiente) return null;

  const cargandoPerfil = perfil?.intento !== intento;
  const cargandoDestacados = destacados?.intento !== intento;
  // Pasos pendientes del asistente del usuario (el tipo de cuenta no es parte de él).
  const pendientes = perfil?.datos
    ? [perfil.datos.pasos.datosPersonales, perfil.datos.pasos.objetivos, perfil.datos.pasos.salud].filter((hecho) => !hecho).length : 0;

  return (
    <div className="inicio" ref={animaciones}>
      {pendientes > 0 && (
        <div className="inicio__aviso">
          <Icono nombre="info" tamano={20} />
          <p>Te {pendientes === 1 ? 'falta 1 paso' : `faltan ${pendientes} pasos`} para completar tu perfil y recibir una orientación personalizada.</p>
          <Link to="/perfil" className="boton boton--secundario boton--compacto">Completar mi perfil</Link>
        </div>
      )}

      <section className="inicio__hero" aria-labelledby="titulo-inicio">
        <img data-paralaje className="inicio__foto" src={fotoInicio} alt="" width={1280} height={853} fetchPriority="high" />
        <div data-revelar className="inicio__hero-texto">
          {/* El saludo va dentro del banner (16-11-2026): antes era un bloque aparte sobre la foto y competía con su titular. */}
          <h1 id="titulo-inicio">
            <span className="inicio__hero-saludo">Hola, {nombreVisible(sesion.usuario.nombre)}.</span>{' '}
            <span className="inicio__hero-pregunta">¿Cómo quieres <span>cuidarte hoy?</span></span>
          </h1>
          <p>Encuentra profesionales de la salud y el deporte, y da el siguiente paso hacia tu bienestar.</p>
          <BuscadorGeneral />
          {/* SC-49: consultar, confirmar y anular una hora, a un toque desde el Inicio. */}
          <AccesosCitas variante="inicio" />
        </div>
      </section>

      <div className="inicio__panel">
        <TarjetaCitas />
        {cargandoPerfil ? <p className="panel-tarjeta texto-secundario" role="status">Cargando tu información…</p> : perfil.error ? (
          <div className="panel-tarjeta">
            <Alerta>{perfil.error}</Alerta>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
          </div>
        ) : (
          // «Tu objetivo actual» se quitó en la revisión del 28-11-2026: no aportaba información; el objetivo sigue en Mi perfil.
          <TarjetaProgreso kcal={hoy?.meta ?? perfil.datos.requerimientoCaloricoKcal} consumidas={hoy?.calorias ?? null} consumo={hoy?.consumo} metas={hoy?.objetivo} error={hoy?.error} onReintentar={() => setIntento((n) => n + 1)} />
        )}
      </div>

      <section className="inicio__especialidades" aria-labelledby="titulo-especialidades-inicio">
        <div className="inicio__titulo-seccion"><h2 id="titulo-especialidades-inicio">Encuentra a tu profesional</h2><Link to="/profesionales" className="enlace-panel">Todas las especialidades</Link></div>
        <p className="inicio__bajada">Explora las principales áreas y elige el apoyo para ti.</p>
        <Especialidades />
      </section>

      <section data-revelar className="inicio__destacados" aria-labelledby="titulo-destacados">
        <div className="inicio__titulo-seccion">
          <h2 id="titulo-destacados">Profesionales destacados</h2>
          <Link to="/profesionales" className="enlace-panel">Ver todos</Link>
        </div>
        {cargandoDestacados ? <p className="texto-secundario" role="status">Cargando profesionales…</p> : destacados.error ? (
          <div className="panel-tarjeta">
            <Alerta>{destacados.error}</Alerta>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setIntento(intento + 1)}>Reintentar</button>
          </div>
        ) : destacados.profesionales.length ? (
          <Carrusel className="inicio__lista-destacados" nombre="profesionales destacados" siempre automatico={5000}>
            {destacados.profesionales.map((profesional) => (
              <TarjetaProfesional key={profesional.id} profesional={profesional} variante="destacado" desde="/profesionales" />
            ))}
          </Carrusel>
        ) : (
          <EstadoVacio icono="profesional" titulo="Aún no hay profesionales destacados"
            accion={<Link to="/profesionales" className="boton boton--secundario boton--compacto">Explorar profesionales</Link>}>
            Cuando se incorporen fichas profesionales, las verás aquí.
          </EstadoVacio>
        )}
      </section>

      <section data-revelar className="banner-asistente" aria-labelledby="titulo-banner">
        <span className="banner-asistente__icono"><Icono nombre="chispa" tamano={26} /></span>
        <div className="banner-asistente__texto">
          <h2 id="titulo-banner">Tu asistente IA, para seguir avanzando.</h2>
          <p>Conversa sobre tus objetivos, revisa tu historial y retoma tus consultas cuando lo necesites.</p>
        </div>
        <Link to={SECCIONES.asistente.ruta} className="boton boton--principal boton--compacto">Abrir asistente</Link>
      </section>
    </div>
  );
}
