import { Children, useCallback, useEffect, useRef, useState } from 'react';
import Icono from './Icono.jsx';
import './Carrusel.css';

const movimientoReducido = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const suave = () => (movimientoReducido() ? 'auto' : 'smooth');

function posicionDeTarjeta(fila, tarjeta) {
  const inicio = fila.getBoundingClientRect().left + fila.clientLeft + (parseFloat(getComputedStyle(fila).scrollPaddingLeft) || 0);
  const limite = Math.max(0, fila.scrollWidth - fila.clientWidth);
  return Math.min(limite, Math.max(0, fila.scrollLeft + tarjeta.getBoundingClientRect().left - inicio));
}

function distanciaEntreTarjetas(fila, direccion) {
  const posiciones = [...fila.children].map((tarjeta) => posicionDeTarjeta(fila, tarjeta));
  const destino = direccion > 0
    ? posiciones.find((x) => x > fila.scrollLeft + 1)
    : posiciones.findLast((x) => x < fila.scrollLeft - 1);
  return destino === undefined ? 0 : destino - fila.scrollLeft;
}

// Fila que se desliza con el dedo, el trackpad o la rueda del mouse y con las flechas de los costados (11-11-2026).
// Cada flecha aparece solo si hay más contenido hacia ese lado; si todo cabe (por ejemplo, en escritorio, donde la fila
// vuelve a ser una grilla), no se muestra ninguna. Con el teclado se recorren los elementos y cada uno entra en vista
// solo: por eso las flechas no están en el orden de tabulación (siguen disponibles para lectores de pantalla). Al tocar
// un elemento que se ve a medias, la fila se corre hasta mostrarlo entero.
// "nombre" va en plural y en minúsculas: «especialidades» → «Ver más especialidades». "tamano" compacto achica las
// flechas para una barra baja (por ejemplo, unas pestañas). El resto de las propiedades va a la fila (role, aria-label).
//
// SC-49 (revisión del 28-11-2026): "siempre" la deja como carrusel también en escritorio y "automatico" (milisegundos)
// la hace avanzar sola una tarjeta a la vez y volver al comienzo al llegar al final. Se detiene mientras el mouse está
// encima, mientras algo de adentro tiene el foco, por un rato después de que la persona la mueve, fuera de la pantalla, con
// la pestaña oculta, con "pausado" (por ejemplo, una tarjeta abierta) y siempre con «reducir movimiento». El botón de pausa
// permite detenerla del todo (WCAG 2.2.2), y los puntos muestran en qué tarjeta va.
export default function Carrusel({ como: Lista = 'div', className = '', nombre, tamano, siempre = false, automatico = 0, pausado = false, alinearTarjetas = false, children, ...resto }) {
  const lista = useRef(null);
  const contenedor = useRef(null);
  const [bordes, setBordes] = useState({ atras: false, adelante: false });
  const [actual, setActual] = useState(0);
  const [detenido, setDetenido] = useState(false);
  const [encima, setEncima] = useState(false);
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reducido, setReducido] = useState(movimientoReducido);
  const ultimoToque = useRef(0);
  const total = Children.count(children);

  const medir = useCallback(() => {
    const fila = lista.current;
    if (!fila) return;
    const atras = fila.scrollLeft > 4;
    const adelante = fila.scrollLeft + fila.clientWidth < fila.scrollWidth - 4;
    setBordes((previo) => (previo.atras === atras && previo.adelante === adelante ? previo : { atras, adelante }));
    // La tarjeta actual es la que está más cerca del borde izquierdo de la fila.
    const hijos = [...fila.children];
    if (hijos.length) {
      const inicio = fila.getBoundingClientRect().left;
      let cercana = 0;
      hijos.forEach((hijo, i) => {
        if (Math.abs(hijo.getBoundingClientRect().left - inicio) < Math.abs(hijos[cercana].getBoundingClientRect().left - inicio)) cercana = i;
      });
      setActual(adelante ? cercana : hijos.length - 1);
    }
  }, []);

  useEffect(() => {
    const fila = lista.current;
    if (!fila) return undefined;
    let cuadro = null;
    const alDesplazar = () => {
      if (cuadro === null) cuadro = requestAnimationFrame(() => { cuadro = null; medir(); });
    };
    fila.addEventListener('scroll', alDesplazar, { passive: true });
    // Mide al montarse y cada vez que cambia el tamaño (al girar el celular o al llegar las tarjetas de la API).
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(alDesplazar);
    observador?.observe(fila);
    return () => {
      fila.removeEventListener('scroll', alDesplazar);
      observador?.disconnect();
      if (cuadro !== null) cancelAnimationFrame(cuadro);
    };
  }, [medir]);

  // Solo avanza mientras se ve en la pantalla (sin IntersectionObserver, por ejemplo en las pruebas, no avanza).
  useEffect(() => {
    if (!automatico || typeof IntersectionObserver === 'undefined' || !contenedor.current) return undefined;
    const observador = new IntersectionObserver(([entrada]) => setVisible(entrada.isIntersecting), { threshold: 0.35 });
    observador.observe(contenedor.current);
    return () => observador.disconnect();
  }, [automatico]);

  useEffect(() => {
    const consulta = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!consulta?.addEventListener) return undefined;
    const cambiar = (evento) => setReducido(evento.matches);
    consulta.addEventListener('change', cambiar);
    return () => consulta.removeEventListener('change', cambiar);
  }, []);

  function desplazar(cuanto) {
    if (!cuanto) return;
    const fila = lista.current;
    if (fila.scrollBy) fila.scrollBy({ left: cuanto, behavior: suave() });
    else fila.scrollLeft += cuanto;
  }

  const mover = (direccion) => {
    ultimoToque.current = Date.now();
    const fila = lista.current;
    desplazar(alinearTarjetas ? distanciaEntreTarjetas(fila, direccion) : Math.max(fila.clientWidth * 0.8, 120) * direccion);
  };

  const hayMas = bordes.atras || bordes.adelante;
  const avanza = Boolean(automatico) && !reducido && total > 1;
  const activo = avanza && hayMas && visible && !detenido && !encima && !enfocado && !pausado;
  useEffect(() => {
    if (!activo) return undefined;
    const reloj = setInterval(() => {
      const fila = lista.current;
      if (!fila || document.visibilityState === 'hidden' || Date.now() - ultimoToque.current < automatico * 1.5) return;
      if (fila.scrollLeft + fila.clientWidth >= fila.scrollWidth - 4) {
        if (fila.scrollTo) fila.scrollTo({ left: 0, behavior: suave() });
        else fila.scrollLeft = 0;
        return;
      }
      if (alinearTarjetas) {
        desplazar(distanciaEntreTarjetas(fila, 1));
        return;
      }
      // Una tarjeta a la vez: su ancho más el espacio entre tarjetas.
      const primera = fila.firstElementChild;
      const espacio = parseFloat(getComputedStyle(fila).columnGap) || 0;
      desplazar((primera?.getBoundingClientRect().width ?? fila.clientWidth * 0.8) + espacio);
    }, automatico);
    return () => clearInterval(reloj);
  }, [activo, alinearTarjetas, automatico]);

  function mostrarEntero(evento) {
    const fila = lista.current;
    let elemento = evento.target;
    while (elemento && elemento.parentElement !== fila) elemento = elemento.parentElement;
    if (!elemento) return;
    const caja = fila.getBoundingClientRect();
    const propio = elemento.getBoundingClientRect();
    if (alinearTarjetas) {
      if (propio.left < caja.left || propio.right > caja.right) desplazar(posicionDeTarjeta(fila, elemento) - fila.scrollLeft);
      return;
    }
    if (propio.left < caja.left) desplazar(propio.left - caja.left - 8);
    else if (propio.right > caja.right) desplazar(propio.right - caja.right + 8);
  }

  const tocar = () => { ultimoToque.current = Date.now(); };
  const clases = ['carrusel', tamano === 'compacto' && 'carrusel--compacto', siempre && 'carrusel--siempre', avanza && 'carrusel--automatico'].filter(Boolean).join(' ');
  return (
    <div ref={contenedor} className={clases}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEncima(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setEncima(false); }}
      onPointerDown={tocar} onWheel={tocar}
      onFocus={() => setEnfocado(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setEnfocado(false); }}>
      <Lista ref={lista} className={`${className} carrusel-movil${siempre ? ' carrusel-siempre' : ''}`.trim()} onClick={mostrarEntero} {...resto}>{children}</Lista>
      <button type="button" className="carrusel__boton carrusel__boton--atras" tabIndex={alinearTarjetas ? undefined : -1} aria-label={`Ver ${nombre} anteriores`}
        disabled={!bordes.atras} onClick={() => mover(-1)}>
        <Icono nombre="chevronIzquierda" tamano={tamano === 'compacto' ? 18 : 22} />
      </button>
      <button type="button" className="carrusel__boton carrusel__boton--adelante" tabIndex={alinearTarjetas ? undefined : -1} aria-label={`Ver más ${nombre}`}
        disabled={!bordes.adelante} onClick={() => mover(1)}>
        <Icono nombre="chevronDerecha" tamano={tamano === 'compacto' ? 18 : 22} />
      </button>
      {avanza && hayMas && (
        <div className="carrusel__controles">
          <span className="carrusel__puntos" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => <span key={i} className={i === actual ? 'carrusel__punto carrusel__punto--actual' : 'carrusel__punto'} />)}
          </span>
          <button type="button" className="carrusel__pausa"
            aria-label={detenido ? `Reanudar el avance automático de ${nombre}` : `Pausar el avance automático de ${nombre}`}
            onClick={() => setDetenido(!detenido)}>
            <Icono nombre={detenido ? 'reproducir' : 'pausa'} tamano={16} />
          </button>
        </div>
      )}
    </div>
  );
}
