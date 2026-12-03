import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import marca from '../assets/logo-fitsearch-icono.png';
import actividad from '../assets/inicio/bienestar-inicio.webp';
import entrenamiento from '../assets/inicio/bienestar-parque.webp';
import PortadaNueva from './PortadaNueva.jsx';
import './CompararPortada.css';

function revelarFoto({ currentTarget, pointerType, clientX, clientY }) {
  if (pointerType !== 'mouse') return;
  const { left, top } = currentTarget.getBoundingClientRect();
  currentTarget.style.setProperty('--foto-x', `${clientX - left}px`);
  currentTarget.style.setProperty('--foto-y', `${clientY - top}px`);
  currentTarget.dataset.revelando = '';
}

function ocultarRevelado({ currentTarget }) {
  delete currentTarget.dataset.revelando;
}

function HeroePropuesto() {
  const { hash } = useLocation();
  const [acompanada, setAcompanada] = useState(false);

  return (
    <section className="pn-propuesta__heroe" aria-labelledby="pn-titulo">
      {!hash && (
        <div className="pn-propuesta__velo" aria-hidden="true">
          <span><img src={marca} alt="" width={56} height={56} /> FitSearch</span>
        </div>
      )}
      <div className="pn-propuesta__principal">
        <div className="pn-propuesta__presentacion">
          <p className="pn-propuesta__alcance">Salud y deporte en Chile</p>
          <h1 id="pn-titulo">Bienestar a <em>tu ritmo.</em></h1>
          <p className="pn-propuesta__resumen">Encuentra profesionales y gimnasios, reserva horas y habla con el asistente de FitSearch.</p>
          <div className="pn-propuesta__acciones">
            <Link className="pn-boton" to="/profesionales">Buscar profesionales</Link>
            <a className="pn-enlace" href="#vistas">Ver cómo funciona</a>
          </div>
        </div>
        <div className="pn-propuesta__visual">
          <div className="pn-propuesta__imagen" data-acompanada={acompanada || undefined}
            onPointerMove={revelarFoto} onPointerLeave={ocultarRevelado}>
            <img src={actividad} alt="" width={1280} height={853} fetchPriority="high" />
            <img src={entrenamiento} alt="" width={1440} height={960} className="pn-propuesta__foto-alternativa" />
          </div>
          <button type="button" className="pn-propuesta__cambiar-foto" onClick={() => setAcompanada((anterior) => !anterior)}>
            Cambiar foto
          </button>
        </div>
      </div>
      <div className="pn-propuesta__horizonte" aria-hidden="true" />
    </section>
  );
}

export default function CompararPortada() {
  const [propuesta, setPropuesta] = useState(true);

  return (
    <div className="comparar-portada">
      <div className="comparar-portada__selector" role="group" aria-label="Comparar portada">
        <span aria-hidden="true">Comparar portada</span>
        <button type="button" aria-pressed={!propuesta} onClick={() => setPropuesta(false)}>Actual</button>
        <button type="button" aria-pressed={propuesta} onClick={() => setPropuesta(true)}>Propuesta</button>
      </div>
      <PortadaNueva heroeAlternativo={propuesta && <HeroePropuesto />} rutaMarca="/comparar-portada" />
    </div>
  );
}
