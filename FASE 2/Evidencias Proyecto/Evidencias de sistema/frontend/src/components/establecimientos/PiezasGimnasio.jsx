import { useEffect, useState } from 'react';
import Dialogo from '../Dialogo.jsx';
import Icono from '../Icono.jsx';
import { formatearNumero, textoResenas } from '../../services/formato.js';
import { formatearPrecio, precioDesde, serviciosDe } from './gimnasio.js';
import { estadoHorario } from './horario.js';

// Piezas de la ficha del gimnasio (SC-50, 30-11-2026) que también usan la tarjeta de la lista y el detalle bajo el mapa.

// «Abierto · cierra a las 22:00» en verde o «Cerrado · abre mañana a las 06:00» en gris. Sin horario, nada.
export function EstadoHorario({ horario, ahora, className = '' }) {
  const estado = estadoHorario(horario, ahora);
  if (!estado) return null;
  return (
    <span className={`estado-horario estado-horario--${estado.abierto ? 'abierto' : 'cerrado'} ${className}`.trim()}>
      <span className="estado-horario__punto" aria-hidden="true" /> {estado.texto}
    </span>
  );
}

// Calificación del gimnasio en Google Maps (revisión del PO del 01-12-2026): «★ 4,6 (68) en Google». Sin reseñas lo dice;
// sin el dato (un gimnasio que agregó el administrador), nada.
export function CalificacionGoogle({ calificacion, resenas, className = '' }) {
  if (resenas === 0) return <span className={`calificacion calificacion--vacia ${className}`.trim()}>Sin reseñas en Google</span>;
  if (calificacion == null || !resenas) return null;
  return (
    <span className={`calificacion calificacion-google ${className}`.trim()} role="img"
      aria-label={`Calificación en Google: ${formatearNumero(calificacion)} de 5, ${textoResenas(resenas)}`}>
      <Icono nombre="estrella" tamano={16} relleno />
      <strong>{formatearNumero(calificacion)}</strong>
      <span>({formatearNumero(resenas)}) en Google</span>
    </span>
  );
}

// Calificación de las personas de FitSearch (revisión del PO del 01-12-2026): «★ 4,5 (3) en FitSearch».
export function CalificacionFitSearch({ calificacion }) {
  const { promedio, total } = calificacion;
  if (!total) return null;
  return (
    <span className="calificacion calificacion-fitsearch" role="img" aria-label={`Calificación en FitSearch: ${formatearNumero(promedio)} de 5, ${textoResenas(total)}`}>
      <Icono nombre="estrella" tamano={16} relleno />
      <strong>{formatearNumero(promedio)}</strong>
      <span>({formatearNumero(total)}) en FitSearch</span>
    </span>
  );
}

// Servicios con su ícono. Con `max`, los primeros y «+N más».
export function EtiquetasServicios({ servicios, max, titulo = 'Servicios' }) {
  const lista = serviciosDe(servicios);
  if (!lista.length) return null;
  const visibles = max ? lista.slice(0, max) : lista;
  const resto = lista.length - visibles.length;
  return (
    <ul className="etiquetas-servicios" aria-label={titulo}>
      {visibles.map(({ valor, etiqueta, icono }) => <li key={valor}><Icono nombre={icono} tamano={15} /> {etiqueta}</li>)}
      {resto > 0 && <li className="etiquetas-servicios__mas">+{resto} más</li>}
    </ul>
  );
}

// El plan más barato: «Desde $25.000».
export function PrecioDesde({ planes }) {
  const desde = precioDesde(planes);
  if (desde == null) return null;
  return <span className="precio-desde"><Icono nombre="billete" tamano={15} /> Desde {formatearPrecio(desde)}</span>;
}

// Fotos del gimnasio: miniaturas que abren un visor con anterior y siguiente (también con las flechas del teclado).
export function GaleriaFotos({ fotos, nombre }) {
  const [abierta, setAbierta] = useState(null);
  const total = fotos.length;
  const mover = (paso) => setAbierta((actual) => (actual + paso + total) % total);
  useEffect(() => {
    if (abierta === null || total < 2) return undefined;
    const alPresionar = (evento) => {
      if (evento.key === 'ArrowRight') mover(1);
      if (evento.key === 'ArrowLeft') mover(-1);
    };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
    // mover solo depende de total, que ya está en la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta, total]);
  return (
    <>
      <ul className="galeria-gimnasio">
        {fotos.map((foto, indice) => (
          <li key={foto.id}>
            <button type="button" className="galeria-gimnasio__miniatura" onClick={() => setAbierta(indice)}
              aria-label={`Ver la foto ${indice + 1} de ${total} de ${nombre}`}>
              <img src={foto.url} alt="" loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ul>
      {abierta !== null && (
        <Dialogo titulo={`Foto ${abierta + 1} de ${total}`} onCerrar={() => setAbierta(null)} ancho="ancho">
          <figure className="visor-fotos">
            <img src={fotos[abierta].url} alt={`Foto ${abierta + 1} de ${nombre}`} />
            {total > 1 && (
              <div className="visor-fotos__controles">
                <button type="button" className="boton boton--secundario boton--compacto" onClick={() => mover(-1)}>
                  <Icono nombre="chevronIzquierda" tamano={18} /> Anterior
                </button>
                <button type="button" className="boton boton--secundario boton--compacto" onClick={() => mover(1)}>
                  Siguiente <Icono nombre="chevronDerecha" tamano={18} />
                </button>
              </div>
            )}
          </figure>
        </Dialogo>
      )}
    </>
  );
}
