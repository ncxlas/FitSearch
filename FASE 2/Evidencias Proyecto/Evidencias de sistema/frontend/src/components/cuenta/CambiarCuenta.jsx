import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSesion } from '../../context/SesionContext.jsx';
import { MAX_CUENTAS } from '../../services/cuentasGuardadas.js';
import { iniciales } from '../../services/formato.js';
import { inicioDe } from '../../services/navegacion.js';
import Alerta from '../Alerta.jsx';
import Dialogo from '../Dialogo.jsx';
import Icono from '../Icono.jsx';
import { tipoDeCuenta as tipoDe } from './tipoDeCuenta.js';
import './CambiarCuenta.css';


// «Cambiar de cuenta» (SC-49, feedback de usuaria del 27-11-2026): las cuentas guardadas en este navegador (por ejemplo,
// la propia de usuario, la profesional y la de un familiar), la activa marcada, cambiar a otra sin cerrar sesión, agregar
// otra cuenta, quitar una de este equipo o cerrar todas las sesiones. Se abre desde el menú «Más» (celular y escritorio)
// y desde el buscador del Inicio.
export default function CambiarCuenta({ onCerrar }) {
  const { sesion, cuentas, cambiarCuenta, quitarCuenta, cerrarTodas } = useSesion();
  const navegar = useNavigate();
  const [estado, setEstado] = useState({ ocupado: null, error: '' });
  const activa = sesion?.usuario.id;
  const ordenadas = [...cuentas].sort((a, b) => (a.usuario.id === activa ? -1 : b.usuario.id === activa ? 1 : 0));

  async function cambiar(id) {
    setEstado({ ocupado: id, error: '' });
    try {
      const usuario = await cambiarCuenta(id);
      onCerrar();
      navegar(inicioDe(usuario), { replace: true });
    } catch (error) {
      setEstado({ ocupado: null, error: error.message });
    }
  }
  function agregar() {
    onCerrar();
    navegar('/iniciar-sesion', { state: { agregarCuenta: true } });
  }
  async function cerrarTodo() {
    setEstado({ ocupado: 'todas', error: '' });
    await cerrarTodas();
    onCerrar();
  }

  return (
    <Dialogo titulo="Cambiar de cuenta" descripcion="Pasa de una cuenta a otra sin cerrar sesión. Las cuentas quedan guardadas solo en este navegador."
      onCerrar={onCerrar} ocupado={Boolean(estado.ocupado)}>
      <Alerta>{estado.error}</Alerta>
      <ul className="cambiar-cuenta__lista">
        {ordenadas.map(({ usuario }) => {
          const esActiva = usuario.id === activa;
          return (
            <li key={usuario.id} className={`cambiar-cuenta__cuenta${esActiva ? ' cambiar-cuenta__cuenta--activa' : ''}`}>
              <span className="avatar cambiar-cuenta__avatar" aria-hidden="true">{iniciales(usuario.nombre)}</span>
              <span className="cambiar-cuenta__datos">
                <strong>{usuario.nombre}</strong>
                <span>{tipoDe(usuario)} · {usuario.correo}</span>
              </span>
              {esActiva ? (
                <span className="cambiar-cuenta__actual"><Icono nombre="check" tamano={16} /> Sesión actual</span>
              ) : (
                <span className="cambiar-cuenta__acciones">
                  <button type="button" className="boton boton--principal boton--compacto" disabled={Boolean(estado.ocupado)}
                    aria-label={`Cambiar a la cuenta de ${usuario.nombre}`} onClick={() => cambiar(usuario.id)}>
                    {estado.ocupado === usuario.id ? 'Cambiando…' : 'Cambiar'}
                  </button>
                  <button type="button" className="boton-texto" disabled={Boolean(estado.ocupado)}
                    aria-label={`Quitar la cuenta de ${usuario.nombre} de este equipo`} onClick={() => quitarCuenta(usuario.id)}>
                    Quitar
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="cambiar-cuenta__pie">
        {cuentas.length < MAX_CUENTAS
          ? <button type="button" className="boton boton--secundario" onClick={agregar}><Icono nombre="mas" tamano={18} /> Agregar otra cuenta</button>
          : <p className="texto-secundario">Puedes guardar hasta {MAX_CUENTAS} cuentas en este equipo. Quita una para agregar otra.</p>}
        <button type="button" className="boton-texto" disabled={Boolean(estado.ocupado)} onClick={cerrarTodo}>Cerrar todas las sesiones</button>
      </div>
      <p className="cambiar-cuenta__nota"><Icono nombre="candadoCerrado" tamano={14} /> En un equipo compartido, cierra todas las sesiones al terminar.</p>
    </Dialogo>
  );
}
