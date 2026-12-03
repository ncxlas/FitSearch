import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSesion } from '../../context/SesionContext.jsx';
import { iniciales, primerNombre } from '../../services/formato.js';
import { inicioDe } from '../../services/navegacion.js';
import Alerta from '../Alerta.jsx';
import Dialogo from '../Dialogo.jsx';
import Icono from '../Icono.jsx';
import { tipoDeCuenta } from './tipoDeCuenta.js';
import './CambiarCuenta.css';

// «Cerrar sesión» con otras cuentas iniciadas en el equipo (SC-49, revisión del 28-11-2026): en vez de pasar sola a la
// siguiente, la ventana pregunta con cuál seguir o si se inicia sesión con otra cuenta. «Cancelar» no cierra nada.
export default function SalirDeCuenta({ onCerrar }) {
  const { sesion, cuentas, cerrarSesion } = useSesion();
  const navegar = useNavigate();
  const [estado, setEstado] = useState({ ocupado: null, error: '' });
  const otras = cuentas.filter(({ usuario }) => usuario.id !== sesion?.usuario.id);
  const nombre = sesion ? primerNombre(sesion.usuario.nombre) : '';

  async function seguirCon(id) {
    setEstado({ ocupado: id, error: '' });
    try {
      const usuario = await cerrarSesion({ continuarCon: id });
      onCerrar();
      if (usuario) navegar(inicioDe(usuario), { replace: true });
    } catch (error) {
      setEstado({ ocupado: null, error: error.message });
    }
  }
  async function otraCuenta() {
    setEstado({ ocupado: 'otra', error: '' });
    await cerrarSesion({ otraCuenta: true });
    onCerrar();
  }

  return (
    <Dialogo titulo={`Cerrar la sesión de ${nombre}`}
      descripcion="Tienes otras cuentas con la sesión iniciada en este equipo. ¿Cómo quieres seguir?"
      onCerrar={onCerrar} ocupado={Boolean(estado.ocupado)}>
      <Alerta>{estado.error}</Alerta>
      <ul className="cambiar-cuenta__lista salir-cuenta__lista">
        {otras.map(({ usuario }) => (
          <li key={usuario.id}>
            <button type="button" className="salir-cuenta__opcion" disabled={Boolean(estado.ocupado)} onClick={() => seguirCon(usuario.id)}
              aria-label={`Seguir con la cuenta de ${usuario.nombre}`}>
              <span className="avatar cambiar-cuenta__avatar" aria-hidden="true">{iniciales(usuario.nombre)}</span>
              <span className="cambiar-cuenta__datos">
                <strong>{usuario.nombre}</strong>
                <span>{tipoDeCuenta(usuario)} · {usuario.correo}</span>
              </span>
              <span className="salir-cuenta__accion">{estado.ocupado === usuario.id ? 'Entrando…' : 'Seguir con esta cuenta'}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="salir-cuenta__opcion salir-cuenta__opcion--otra" disabled={Boolean(estado.ocupado)} onClick={otraCuenta}>
            <span className="salir-cuenta__icono" aria-hidden="true"><Icono nombre="usuario" tamano={20} /></span>
            <span className="cambiar-cuenta__datos">
              <strong>Iniciar sesión con otra cuenta</strong>
              <span>Las cuentas de arriba siguen guardadas en este equipo.</span>
            </span>
          </button>
        </li>
      </ul>
      <div className="salir-cuenta__pie">
        <button type="button" className="boton boton--secundario" disabled={Boolean(estado.ocupado)} onClick={onCerrar}>Cancelar</button>
      </div>
    </Dialogo>
  );
}
