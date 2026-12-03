import { useRef, useState } from 'react';
import Dialogo from '../Dialogo.jsx';
import Icono from '../Icono.jsx';
import './AntesDeElegir.css';

// Consejos «Antes de elegir» (SC-49): los mismos en la ventana que se abre al entrar a Profesionales y en el recuadro fijo
// al final de la página.
const CONSEJOS = [
  { icono: 'medico', titulo: 'Revisa la especialidad.', texto: 'Busca un área relacionada con lo que necesitas.' },
  { icono: 'estrella', titulo: 'Lee las reseñas.', texto: 'Conoce la experiencia de otras personas con el profesional.' },
  { icono: 'chat', titulo: 'Confirma los detalles.', texto: 'Consulta directamente al profesional por horarios, valores y servicios.' },
];

// «No volver a mostrar» se recuerda por cuenta y en este navegador: si en el equipo hay varias cuentas (SC-49), cada una
// decide por sí misma. Sin almacenamiento disponible la ventana simplemente vuelve a aparecer.
const clave = (usuarioId) => `fitsearch_antes_de_elegir_oculto_${usuarioId}`;
function antesDeElegirOculto(usuarioId) {
  try { return localStorage.getItem(clave(usuarioId)) === '1'; } catch { return false; }
}
function ocultarParaSiempre(usuarioId) {
  try { localStorage.setItem(clave(usuarioId), '1'); } catch { /* Sin almacenamiento, la ventana vuelve la próxima vez. */ }
}

export function ListaConsejos() {
  return <ul className="antes-de-elegir__lista">
    {CONSEJOS.map(({ icono, titulo, texto }) => (
      <li key={titulo}>
        <span className="antes-de-elegir__icono" aria-hidden="true"><Icono nombre={icono} tamano={20} /></span>
        <span><strong>{titulo}</strong> {texto}</span>
      </li>
    ))}
  </ul>;
}

// Ventana que aparece al entrar a Profesionales mientras la persona no marque «No volver a mostrar». La casilla va dentro
// de la ventana y se aplica al presionar «Entendido» (o al cerrarla de otra forma): sin marcarla, la ventana vuelve en la
// próxima visita. Los consejos siguen abajo, en el recuadro de siempre.
export default function VentanaAntesDeElegir({ usuarioId }) {
  const [abierta, setAbierta] = useState(() => !antesDeElegirOculto(usuarioId));
  const [noVolver, setNoVolver] = useState(false);
  // El foco parte en «Entendido» (y no en la casilla), que es lo que la mayoría hará.
  const entendido = useRef(null);
  if (!abierta) return null;
  const cerrar = () => {
    if (noVolver) ocultarParaSiempre(usuarioId);
    setAbierta(false);
  };
  return (
    <Dialogo titulo="Antes de elegir" descripcion="Tres consejos para encontrar al profesional indicado para ti." onCerrar={cerrar}
      enfocarPrimero={entendido}>
      <div className="antes-de-elegir antes-de-elegir--ventana">
        <ListaConsejos />
        <p className="antes-de-elegir__nota">Siempre podrás volver a leerlos al final de esta página.</p>
        <div className="antes-de-elegir__acciones">
          <label className="casilla antes-de-elegir__casilla">
            <input type="checkbox" checked={noVolver} onChange={(evento) => setNoVolver(evento.target.checked)} />
            No volver a mostrar
          </label>
          <button ref={entendido} type="button" className="boton boton--principal" onClick={cerrar}>Entendido</button>
        </div>
      </div>
    </Dialogo>
  );
}
