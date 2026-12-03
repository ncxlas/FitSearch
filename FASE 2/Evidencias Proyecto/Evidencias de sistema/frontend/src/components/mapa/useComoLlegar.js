import { useCallback, useRef, useState } from 'react';
import { calcularRuta } from '../../services/rutas.js';
import { obtenerUbicacion } from '../../services/ubicacion.js';

// «Cómo llegar» dentro de FitSearch (revisión del PO del 01-12-2026): en vez de abrir Google Maps, la ruta desde la
// ubicación de la persona se dibuja en el mapa de la página, con el tiempo, la distancia y las indicaciones paso a paso.
// La usan la ficha del gimnasio y el detalle bajo el mapa de los buscadores de gimnasios y de profesionales.
export const MODOS_RUTA = [
  { valor: 'auto', etiqueta: 'En auto', icono: 'auto' },
  { valor: 'pie', etiqueta: 'A pie', icono: 'persona' },
  { valor: 'bicicleta', etiqueta: 'En bicicleta', icono: 'actividad' },
];
const INICIAL = { fase: 'inactiva', destino: null, modo: 'auto', origen: null, ruta: null, error: '' };

// fase: inactiva | ubicando | calculando | lista | error. destino: { lat, lng, nombre, clave }.
export function useComoLlegar() {
  const [estado, setEstado] = useState(INICIAL);
  // Solo vale la última consulta: si la persona cambia de modo o de destino a mitad de camino, la anterior se descarta.
  const turno = useRef(0);

  const calcular = useCallback(async (destino, modo, origenConocido) => {
    const actual = turno.current + 1;
    turno.current = actual;
    let origen = origenConocido;
    if (!origen) {
      setEstado({ ...INICIAL, fase: 'ubicando', destino, modo });
      try {
        origen = await obtenerUbicacion();
      } catch (e) {
        if (turno.current === actual) setEstado({ ...INICIAL, fase: 'error', destino, modo, error: e.message });
        return;
      }
    }
    if (turno.current !== actual) return;
    setEstado({ ...INICIAL, fase: 'calculando', destino, modo, origen });
    try {
      const { ruta } = await calcularRuta(origen, destino, modo);
      if (turno.current === actual) setEstado({ ...INICIAL, fase: 'lista', destino, modo, origen, ruta });
    } catch (e) {
      if (turno.current === actual) setEstado({ ...INICIAL, fase: 'error', destino, modo, origen, error: e.message });
    }
  }, []);

  const trazar = useCallback((destino, modo) => calcular(destino, modo ?? estado.modo, estado.origen), [calcular, estado.modo, estado.origen]);
  const cambiarModo = useCallback((modo) => { if (estado.destino) calcular(estado.destino, modo, estado.origen); }, [calcular, estado.destino, estado.origen]);
  const reintentar = useCallback(() => { if (estado.destino) calcular(estado.destino, estado.modo, null); }, [calcular, estado.destino, estado.modo]);
  const quitar = useCallback(() => { turno.current += 1; setEstado((anterior) => ({ ...INICIAL, modo: anterior.modo })); }, []);

  return {
    ...estado, activa: estado.fase !== 'inactiva', trazar, cambiarModo, reintentar, quitar,
    // Lo que dibuja el mapa: la línea de la ruta (el primer punto es el origen).
    lineaEnMapa: estado.fase === 'lista' ? estado.ruta.coordenadas : null,
  };
}
