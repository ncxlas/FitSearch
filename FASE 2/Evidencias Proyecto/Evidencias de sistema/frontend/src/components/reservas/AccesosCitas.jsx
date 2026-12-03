import { Link } from 'react-router-dom';
import Icono from '../Icono.jsx';
import './AccesosCitas.css';

// Accesos directos a las citas (SC-49, feedback de usuaria del 27-11-2026): consultar, confirmar la asistencia y anular una
// hora. Van en el Inicio del usuario y en la portada; sin sesión, Mis citas pide iniciar sesión y vuelve a la opción elegida.
const ACCESOS_CITAS = [
  { clave: 'consultar', texto: 'Consultar hora', icono: 'calendarioBuscar', ruta: '/citas' },
  { clave: 'confirmar', texto: 'Confirmar hora', icono: 'calendarioCheck', ruta: '/citas?grupo=confirmar' },
  { clave: 'anular', texto: 'Anular hora', icono: 'calendarioX', ruta: '/citas?grupo=proximas&accion=anular' },
];

export default function AccesosCitas({ variante = 'inicio' }) {
  return (
    <nav className={`accesos-citas accesos-citas--${variante}`} aria-label="Tus horas">
      <ul>
        {ACCESOS_CITAS.map(({ clave, texto, icono, ruta }) => (
          <li key={clave}>
            <Link to={ruta} className="accesos-citas__enlace"><Icono nombre={icono} tamano={20} /> <span>{texto}</span></Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
