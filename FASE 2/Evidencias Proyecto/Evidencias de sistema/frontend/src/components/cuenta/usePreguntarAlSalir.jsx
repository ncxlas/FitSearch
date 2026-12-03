import { useState } from 'react';
import { useSesion } from '../../context/SesionContext.jsx';
import SalirDeCuenta from './SalirDeCuenta.jsx';

// «Cerrar sesión» (SC-49, 28-11-2026): con otras cuentas iniciadas en el equipo, primero pregunta con cuál seguir; con una
// sola, cierra como siempre y vuelve a la portada. Devuelve la acción y la ventana que hay que dibujar.
export default function usePreguntarAlSalir() {
  const { sesion, cuentas, cerrarSesion } = useSesion();
  const [preguntando, setPreguntando] = useState(false);
  const hayOtras = cuentas.some(({ usuario }) => usuario.id !== sesion?.usuario.id);
  const salir = () => (hayOtras ? setPreguntando(true) : cerrarSesion());
  const ventana = preguntando ? <SalirDeCuenta onCerrar={() => setPreguntando(false)} /> : null;
  return [salir, ventana];
}
