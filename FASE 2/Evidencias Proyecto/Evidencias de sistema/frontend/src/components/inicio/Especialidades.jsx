import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icono from '../Icono.jsx';
import Carrusel from '../Carrusel.jsx';
import { ESPECIALIDADES_INFO } from './especialidadesInfo.js';
import './Especialidades.css';

export default function Especialidades() {
  const idDetalle = useId();
  const [abierta, setAbierta] = useState(null);
  const botones = useRef({});

  useEffect(() => {
    if (!abierta) return undefined;
    const alTeclear = (evento) => {
      if (evento.key !== 'Escape') return;
      setAbierta(null);
      botones.current[abierta]?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierta]);

  return (
    <Carrusel className="especialidades especialidades--inicio" nombre="especialidades" siempre automatico={6000} pausado={Boolean(abierta)} alinearTarjetas>
      {ESPECIALIDADES_INFO.map(({ nombre, imagen, resumen, queHace, ayudaSi, queEsperar }, indice) => {
        const seleccionada = abierta === nombre;
        const id = `${idDetalle}-${indice}`;
        return (
          <article data-revelar data-revelar-retardo={indice * 90} key={nombre}
            className={`especialidad${seleccionada ? ' especialidad--seleccionada' : ''}`}>
            <img className="especialidad__foto" src={imagen} alt="" width={640} height={720} loading="lazy" decoding="async" />
            <div className="especialidad__contenido">
              <div className="especialidad__cabecera">
                <h3 id={`${id}-titulo`}>
                  <button ref={(boton) => { botones.current[nombre] = boton; }} type="button" className="especialidad__alternar"
                    aria-expanded={seleccionada} aria-controls={id} onClick={() => setAbierta(seleccionada ? null : nombre)}>
                    {nombre}
                  </button>
                </h3>
                {seleccionada && (
                  <button type="button" className="especialidad__cerrar" aria-label={`Cerrar la explicación de ${nombre}`}
                    onClick={() => { setAbierta(null); botones.current[nombre]?.focus({ preventScroll: true }); }}>
                    <Icono nombre="cerrar" tamano={17} />
                  </button>
                )}
              </div>
              {!seleccionada && <>
                <p>{resumen}</p>
                <span className="especialidad__enlace" aria-hidden="true">Qué hace <Icono nombre="mas" tamano={16} /></span>
              </>}
              <section id={id} className="especialidad__detalle" aria-labelledby={`${id}-titulo`} hidden={!seleccionada}>
                {seleccionada && <>
                  <div className="especialidad__lectura" role="group" aria-label={`Explicación de ${nombre}`} tabIndex={0}>
                    <p>{queHace}</p>
                    <details className="especialidad__mas">
                      <summary>Cuándo consultar y qué esperar</summary>
                      <ul>{ayudaSi.map((caso) => <li key={caso}>{caso}</li>)}</ul>
                      <p><strong>Qué esperar:</strong> {queEsperar}</p>
                    </details>
                  </div>
                  <Link to={`/profesionales?${new URLSearchParams({ especialidad: nombre })}`} className="especialidad__ver">
                    Ver profesionales de {nombre}
                  </Link>
                </>}
              </section>
            </div>
          </article>
        );
      })}
    </Carrusel>
  );
}
