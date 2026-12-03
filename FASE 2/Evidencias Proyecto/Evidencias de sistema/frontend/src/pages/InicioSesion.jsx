import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Alerta from '../components/Alerta.jsx';
import BotonGoogle from '../components/BotonGoogle.jsx';
import CampoFormulario from '../components/CampoFormulario.jsx';
import Icono from '../components/Icono.jsx';
import PantallaAcceso from '../components/PantallaAcceso.jsx';
import { useSesion } from '../context/SesionContext.jsx';
import { destinoTrasIngreso } from '../services/navegacion.js';
import { validarInicioSesion } from '../services/validaciones.js';

export default function InicioSesion() {
  const { iniciarSesion, aviso, limpiarAviso, sesion } = useSesion();
  const navegar = useNavigate();
  const { state } = useLocation();
  const [datos, setDatos] = useState({ correo: '', password: '', recordar: false });
  const [errores, setErrores] = useState({});
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (evento) => {
    const { name, type, checked, value } = evento.target;
    setDatos({ ...datos, [name]: type === 'checkbox' ? checked : value });
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    setMensaje('');
    limpiarAviso();
    const erroresCliente = validarInicioSesion(datos);
    setErrores(erroresCliente);
    if (Object.keys(erroresCliente).length > 0) return;

    setEnviando(true);
    try {
      const { usuario } = await iniciarSesion(datos);
      navegar(destinoTrasIngreso(state, usuario), { replace: true });
    } catch (error) {
      setMensaje(error.message);
      setEnviando(false);
    }
  };

  return (
    <PantallaAcceso pestana="ingreso">
      <div className="acceso__encabezado">
        {/* SC-49: agregar otra cuenta sin cerrar la que está abierta. */}
        {sesion && state?.agregarCuenta ? <>
          <h1>Agrega otra cuenta</h1>
          <p className="texto-secundario">La sesión de {sesion.usuario.nombre} sigue abierta: podrás volver a ella desde «Cambiar de cuenta».</p>
        </> : <>
          <h1>Inicia sesión</h1>
          <p className="texto-secundario">Hola de nuevo, tu plan de bienestar te espera.</p>
        </>}
      </div>
      {aviso && <Alerta tipo={aviso.tipo}>{aviso.texto}</Alerta>}
      <Alerta>{mensaje}</Alerta>
      <form onSubmit={enviar} noValidate>
        <CampoFormulario id="correo" etiqueta="Correo electrónico" type="email" autoComplete="email" icono="usuario" etiquetaOculta
          value={datos.correo} onChange={cambiar} error={errores.correo} />
        <CampoFormulario id="password" etiqueta="Contraseña" type="password" autoComplete="current-password" icono="candado" etiquetaOculta
          value={datos.password} onChange={cambiar} error={errores.password} />
        <div className="fila-opciones">
          <label className="casilla">
            <input type="checkbox" name="recordar" checked={datos.recordar} onChange={cambiar} />
            Recordarme
          </label>
          <Link to="/recuperar-contrasena" className="enlace-acento">¿Olvidaste tu contraseña?</Link>
        </div>
        <button type="submit" className="boton boton--principal" disabled={enviando}>
          {enviando ? <><span className="boton__carga" aria-hidden="true" /> Ingresando…</> : <>Iniciar sesión <Icono nombre="flecha" /></>}
        </button>
      </form>
      <BotonGoogle recordar={datos.recordar} />
    </PantallaAcceso>
  );
}
