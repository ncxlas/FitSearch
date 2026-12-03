import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { actualizarSesionGuardada, ErrorApi, guardarSesion, leerSesionGuardada, registrarManejadorSesionExpirada, sesionRecordada } from '../services/api.js';
import * as authService from '../services/auth.service.js';
import { guardarCuenta, leerCuentas, olvidarCuentas, quitarCuenta } from '../services/cuentasGuardadas.js';
import { primerNombre } from '../services/formato.js';
import { olvidarFotoCuenta } from '../services/fotoCuenta.js';
import { ELEGIR_PERFIL, inicioDe } from '../services/navegacion.js';
import { olvidarUbicacion } from '../services/ubicacion.js';

const SesionContext = createContext(null);

// Cuentas guardadas al cargar: una sesión iniciada antes de poder cambiar de cuenta (SC-49) entra a la lista.
function cuentasIniciales() {
  const lista = leerCuentas();
  const actual = leerSesionGuardada();
  if (actual?.usuario && !lista.some((c) => c.usuario.id === actual.usuario.id)) return guardarCuenta(actual, sesionRecordada());
  return lista;
}

export function SesionProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesionGuardada);
  // SC-49 (feedback de usuaria): otras cuentas guardadas en este navegador para cambiar sin cerrar sesión.
  const [cuentas, setCuentas] = useState(cuentasIniciales);
  // Aviso breve que se muestra tras iniciar o cerrar sesión, o cuando el token expira.
  const [aviso, setAviso] = useState(null);

  const establecer = useCallback((nuevaSesion, recordar = false) => {
    guardarSesion(nuevaSesion, recordar);
    setSesion(nuevaSesion);
    if (nuevaSesion) setCuentas(guardarCuenta(nuevaSesion, recordar));
  }, []);

  useEffect(() => {
    registrarManejadorSesionExpirada(() => {
      const vencida = leerSesionGuardada();
      if (vencida?.usuario) setCuentas(quitarCuenta(vencida.usuario.id));
      establecer(null);
      olvidarUbicacion();
      olvidarFotoCuenta();
      setAviso({ tipo: 'info', texto: 'Tu sesión expiró. Inicia sesión nuevamente.' });
    });
  }, [establecer]);

  const limpiarAviso = useCallback(() => setAviso(null), []);

  // Comprueba con su propio token que una cuenta guardada siga con la sesión vigente; si expiró, la quita de la lista.
  const comprobar = useCallback(async (entrada) => {
    try {
      return (await authService.comprobarSesion(entrada.token)).usuario;
    } catch (error) {
      if (error.estado === 401) {
        setCuentas(quitarCuenta(entrada.usuario.id));
        throw new ErrorApi(401, `La sesión de ${entrada.usuario.nombre} expiró. Vuelve a agregar esa cuenta.`);
      }
      throw error;
    }
  }, []);
  // Deja activa otra cuenta guardada. El aviso es el mismo de un inicio de sesión: la ventana de bienvenida (28-11-2026).
  const activar = useCallback((entrada, usuario) => {
    olvidarFotoCuenta();
    olvidarUbicacion();
    establecer({ token: entrada.token, usuario }, entrada.recordar);
    setAviso({ tipo: 'exito', origen: 'ingreso', destino: inicioDe(usuario), texto: `Sesión iniciada como ${usuario.nombre}.` });
    return usuario;
  }, [establecer]);

  const valor = useMemo(() => ({
    sesion,
    aviso,
    limpiarAviso,
    cuentas,
    registrar: async (datos) => {
      establecer(await authService.registrar(datos));
      // "destino": una cuenta nueva parte eligiendo cómo usar FitSearch (App lo usa al salir de las pantallas de acceso).
      setAviso({ tipo: 'exito', texto: 'Tu cuenta fue creada y la sesión está iniciada.', destino: ELEGIR_PERFIL });
    },
    iniciarSesion: async (datos) => {
      const nuevaSesion = await authService.iniciarSesion(datos);
      establecer(nuevaSesion, Boolean(datos.recordar));
      setAviso({ tipo: 'exito', origen: 'ingreso', texto: `Sesión iniciada como ${nuevaSesion.usuario.nombre}.` });
      return nuevaSesion;
    },
    iniciarSesionConGoogle: async ({ credencial, recordar = false }) => {
      const { token, usuario, cuentaNueva } = await authService.iniciarSesionConGoogle({ credencial, recordar });
      establecer({ token, usuario }, recordar);
      setAviso({
        tipo: 'exito',
        ...(cuentaNueva ? { destino: ELEGIR_PERFIL } : {}),
        ...(!cuentaNueva ? { origen: 'ingreso' } : {}),
        texto: cuentaNueva
          ? `Tu cuenta fue creada con Google y la sesión está iniciada como ${usuario.nombre}.`
          : `Sesión iniciada como ${usuario.nombre}.`,
      });
      return { cuentaNueva, usuario };
    },
    // Aviso que se muestra en la próxima pantalla con el diseño de la aplicación (por ejemplo, al elegir el perfil).
    mostrarAviso: setAviso,
    // El servidor indica que la cuenta aún no elige su perfil (sesión guardada antes de D25 o desactualizada):
    // se corrige la sesión y RutaProtegida la lleva a "Elegir perfil".
    marcarRolPendiente: () => {
      if (!sesion || sesion.usuario.rolConfirmado === false) return;
      const nuevaSesion = { ...sesion, usuario: { ...sesion.usuario, rolConfirmado: false } };
      actualizarSesionGuardada(nuevaSesion);
      setSesion(nuevaSesion);
      setCuentas(guardarCuenta(nuevaSesion, sesionRecordada()));
    },
    // El rol viaja dentro del token: al elegir el perfil se reemplaza la sesión guardada.
    actualizarSesion: (nuevaSesion) => {
      actualizarSesionGuardada(nuevaSesion);
      setSesion(nuevaSesion);
      setCuentas(guardarCuenta(nuevaSesion, sesionRecordada()));
    },
    // SC-49: pasa a otra cuenta guardada sin cerrar ninguna sesión. Devuelve la cuenta activa nueva. Desde el 28-11-2026
    // muestra la misma bienvenida que un inicio de sesión, en vez del aviso verde.
    cambiarCuenta: async (usuarioId) => {
      const entrada = cuentas.find((c) => c.usuario.id === usuarioId);
      if (!entrada || usuarioId === sesion?.usuario.id) return sesion?.usuario ?? null;
      return activar(entrada, await comprobar(entrada));
    },
    // SC-49: olvida una cuenta guardada en este navegador (no la de la sesión activa: esa se cierra con «Cerrar sesión»).
    quitarCuenta: (usuarioId) => {
      if (usuarioId === sesion?.usuario.id) return;
      setCuentas(quitarCuenta(usuarioId));
    },
    // Cierra la sesión activa (28-11-2026). Si quedan otras cuentas guardadas, la persona elige antes en la ventana
    // «Cerrar sesión» (SalirDeCuenta): seguir con una de ellas ("continuarCon", que se comprueba antes de cerrar nada) o
    // iniciar sesión con otra ("otraCuenta", que lleva al inicio de sesión). Sin opciones, vuelve a la portada y despide.
    cerrarSesion: async ({ continuarCon, otraCuenta = false } = {}) => {
      const nombre = sesion ? primerNombre(sesion.usuario.nombre) : '';
      const entrada = continuarCon ? cuentas.find((c) => c.usuario.id === continuarCon && c.usuario.id !== sesion?.usuario.id) : null;
      if (continuarCon && !entrada) throw new ErrorApi(404, 'Esa cuenta ya no está guardada en este equipo.');
      const siguiente = entrada ? await comprobar(entrada) : null;
      try {
        await authService.cerrarSesion();
      } catch {
        // El token se descarta igual en el cliente aunque el servidor no responda.
      }
      setCuentas(sesion ? quitarCuenta(sesion.usuario.id) : leerCuentas());
      olvidarUbicacion();
      olvidarFotoCuenta();
      if (siguiente) return activar(entrada, siguiente);
      establecer(null);
      // "otraCuenta" le indica a RutaProtegida que vaya al inicio de sesión; "cierre", que la salida fue voluntaria y debe
      // volver a la portada ("nombre" lo usa la despedida).
      setAviso(otraCuenta ? { origen: 'otraCuenta' } : { tipo: 'exito', texto: 'Cerraste sesión correctamente.', origen: 'cierre', nombre });
      return null;
    },
    // SC-49: cierra todas las sesiones guardadas en este navegador.
    cerrarTodas: async () => {
      const nombre = sesion ? primerNombre(sesion.usuario.nombre) : '';
      try { await authService.cerrarSesion(); } catch { /* Se descartan igual en el cliente. */ }
      olvidarCuentas();
      setCuentas([]);
      establecer(null);
      olvidarUbicacion();
      olvidarFotoCuenta();
      setAviso({ tipo: 'exito', texto: 'Cerraste todas las sesiones de este equipo.', origen: 'cierre', nombre });
    },
    // La cuenta ya se eliminó en el servidor (SC-42): se olvida todo lo guardado en este navegador y la portada despide.
    cuentaEliminada: () => {
      if (sesion) setCuentas(quitarCuenta(sesion.usuario.id));
      establecer(null);
      olvidarUbicacion();
      olvidarFotoCuenta();
      setAviso({ tipo: 'exito', origen: 'cierre', eliminada: true, texto: 'Borramos tus datos personales y cerramos tus sesiones. Gracias por haber usado FitSearch.' });
    },
  }), [sesion, aviso, cuentas, establecer, limpiarAviso, comprobar, activar]);

  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSesion() {
  const contexto = useContext(SesionContext);
  if (!contexto) throw new Error('useSesion debe usarse dentro de SesionProvider');
  return contexto;
}
