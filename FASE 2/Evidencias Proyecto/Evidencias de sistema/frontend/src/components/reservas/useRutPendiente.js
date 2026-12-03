import { useEffect, useState } from 'react';
import { solicitar } from '../../services/api.js';

// SC-49 (feedback de usuaria, 27-11-2026): el RUT se pide una sola vez, al reservar la primera hora. Este hook averigua si
// la cuenta ya lo tiene; si la consulta falla, la reserva sigue y, si la API lo pide (motivo «rut_requerido»), el campo
// aparece en ese momento.
export default function useRutPendiente() {
  const [pendiente, setPendiente] = useState(false);
  useEffect(() => {
    let activo = true;
    solicitar('/perfil/cuenta')
      .then(({ cuenta }) => activo && setPendiente(!cuenta?.rut))
      .catch(() => {});
    return () => { activo = false; };
  }, []);
  return [pendiente, setPendiente];
}
