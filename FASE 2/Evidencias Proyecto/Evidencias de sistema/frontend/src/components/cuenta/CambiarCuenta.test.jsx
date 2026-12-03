// Cambiar de cuenta sin cerrar sesión (SC-49, feedback de usuaria del 27-11-2026): varias cuentas guardadas en el mismo
// navegador (la propia de usuario, la profesional, la de un familiar), con el menú «Más» en celular y escritorio.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { CLIMA, llamadasA, MI_FICHA, renderizarApp, respuestaPerfil, SESION, SESION_PROFESIONAL, simularApi } from '../../tests/utilidades.jsx';
import { guardarCuenta, leerCuentas, quitarCuenta } from '../../services/cuentasGuardadas.js';

const MAMA = { token: 'token-de-mama', usuario: { id: 9, nombre: 'Rosa Pérez', correo: 'rosa@correo.cl', rol: 'usuario', rolConfirmado: true } };

describe('cuentas guardadas', () => {
  test('cada cuenta queda donde corresponde a su sesión (Recordarme o no) y no se repite', () => {
    guardarCuenta(SESION, false);
    guardarCuenta(SESION_PROFESIONAL, true);
    guardarCuenta({ ...SESION, usuario: { ...SESION.usuario, nombre: 'Ana P.' } }, true);
    expect(leerCuentas().map((c) => [c.usuario.id, c.usuario.nombre, c.recordar])).toEqual([[7, 'Matías Rojas', true], [1, 'Ana P.', true]]);
    expect(JSON.parse(sessionStorage.getItem('fitsearch_cuentas') || '[]')).toEqual([]);
    expect(quitarCuenta(7).map((c) => c.usuario.id)).toEqual([1]);
  });
});

describe('cambiar de cuenta', () => {
  beforeEach(() => {
    sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION));
    guardarCuenta(SESION, false);
    guardarCuenta(SESION_PROFESIONAL, false);
    guardarCuenta(MAMA, false);
  });
  const api = (extra = {}) => simularApi({
    '/api/perfil': respuestaPerfil(),
    '/api/profesionales/mi-ficha': { profesional: MI_FICHA },
    '/api/clima': CLIMA,
    '/api/auth/sesion': (_url, opciones) => (opciones.headers.Authorization === 'Bearer token-de-profesional'
      ? [200, { usuario: SESION_PROFESIONAL.usuario }] : [401, { error: 'La sesión ya no está disponible' }]),
    ...extra,
  });
  async function abrirVentana() {
    await userEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
    await userEvent.click(screen.getByRole('button', { name: /Cambiar de cuenta/ }));
    return screen.findByRole('dialog', { name: 'Cambiar de cuenta' });
  }

  test('el menú «Más» muestra cuántas cuentas hay y la ventana las lista con la activa marcada', async () => {
    api();
    renderizarApp('/inicio');
    await userEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
    expect(screen.getByLabelText('3 cuentas guardadas')).toHaveTextContent('3');
    await userEvent.click(screen.getByRole('button', { name: /Cambiar de cuenta/ }));
    const ventana = await screen.findByRole('dialog', { name: 'Cambiar de cuenta' });
    const filas = within(ventana).getAllByRole('listitem');
    expect(filas[0]).toHaveTextContent('Ana Pérez');
    expect(filas[0]).toHaveTextContent('Sesión actual');
    expect(within(ventana).getByText(/Cuenta profesional · matias@correo.cl/)).toBeInTheDocument();
    expect(within(ventana).getByRole('button', { name: 'Cambiar a la cuenta de Rosa Pérez' })).toBeInTheDocument();
  });

  test('pasa a la cuenta profesional sin cerrar sesión: comprueba su token y lleva a su Inicio', async () => {
    const fetch = api();
    renderizarApp('/inicio');
    const ventana = await abrirVentana();
    await userEvent.click(within(ventana).getByRole('button', { name: 'Cambiar a la cuenta de Matías Rojas' }));
    await waitFor(() => expect(JSON.parse(sessionStorage.getItem('fitsearch_sesion')).usuario.id).toBe(7));
    expect(llamadasA(fetch, '/api/auth/sesion')[0][1].headers.Authorization).toBe('Bearer token-de-profesional');
    // Revisión del 28-11-2026: como un inicio de sesión normal, aparece la ventana de bienvenida y no el aviso verde.
    const bienvenida = await screen.findByRole('dialog', { name: 'Bienvenido, Matías' });
    expect(within(bienvenida).getByText('matias@correo.cl')).toBeInTheDocument();
    expect(screen.queryByText(/Ahora estás en la cuenta de/)).not.toBeInTheDocument();
    // La cuenta anterior sigue guardada para volver a ella.
    expect(leerCuentas().map((c) => c.usuario.id).sort()).toEqual([1, 7, 9]);
  });

  test('si la sesión guardada expiró, la quita y lo explica', async () => {
    api();
    renderizarApp('/inicio');
    const ventana = await abrirVentana();
    await userEvent.click(within(ventana).getByRole('button', { name: 'Cambiar a la cuenta de Rosa Pérez' }));
    expect(await within(ventana).findByText('La sesión de Rosa Pérez expiró. Vuelve a agregar esa cuenta.')).toBeInTheDocument();
    expect(within(ventana).queryByText('Rosa Pérez')).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('fitsearch_sesion')).usuario.id).toBe(1);
  });

  test('«Quitar» olvida una cuenta de este equipo y «Agregar otra cuenta» abre el inicio de sesión sin cerrar la actual', async () => {
    api();
    renderizarApp('/inicio');
    const ventana = await abrirVentana();
    await userEvent.click(within(ventana).getByRole('button', { name: 'Quitar la cuenta de Rosa Pérez de este equipo' }));
    expect(leerCuentas().map((c) => c.usuario.id)).toEqual([1, 7]);
    await userEvent.click(within(ventana).getByRole('button', { name: 'Agregar otra cuenta' }));
    expect(await screen.findByRole('heading', { name: 'Agrega otra cuenta' })).toBeInTheDocument();
    expect(screen.getByText(/La sesión de Ana Pérez sigue abierta/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Volver a mi cuenta/ })).toBeInTheDocument();
  });

  // Revisión del 28-11-2026: con otras cuentas iniciadas, «Cerrar sesión» primero pregunta con cuál seguir.
  async function cerrarSesion() {
    await userEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    return screen.findByRole('dialog', { name: 'Cerrar la sesión de Ana' });
  }

  test('con otras cuentas guardadas, «Cerrar sesión» pregunta con cuál seguir y cierra solo la actual', async () => {
    const fetch = api({ '/api/auth/logout': () => [204, null] });
    renderizarApp('/inicio');
    const ventana = await cerrarSesion();
    // Todavía no se cerró nada: la sesión de Ana sigue activa mientras elige.
    expect(llamadasA(fetch, '/api/auth/logout')).toHaveLength(0);
    expect(within(ventana).getByRole('button', { name: 'Seguir con la cuenta de Rosa Pérez' })).toBeInTheDocument();
    await userEvent.click(within(ventana).getByRole('button', { name: 'Seguir con la cuenta de Matías Rojas' }));
    await waitFor(() => expect(JSON.parse(sessionStorage.getItem('fitsearch_sesion')).usuario.id).toBe(7));
    expect(llamadasA(fetch, '/api/auth/logout')).toHaveLength(1);
    expect(await screen.findByRole('dialog', { name: 'Bienvenido, Matías' })).toBeInTheDocument();
    // Solo se cerró la cuenta de Ana: la de Matías (ahora activa) y la de Rosa siguen guardadas.
    expect(leerCuentas().map((c) => c.usuario.id).sort()).toEqual([7, 9]);
  });

  test('«Iniciar sesión con otra cuenta» cierra la actual y lleva al inicio de sesión; «Cancelar» no cierra nada', async () => {
    const fetch = api({ '/api/auth/logout': () => [204, null] });
    renderizarApp('/inicio');
    let ventana = await cerrarSesion();
    await userEvent.click(within(ventana).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog', { name: 'Cerrar la sesión de Ana' })).not.toBeInTheDocument();
    expect(llamadasA(fetch, '/api/auth/logout')).toHaveLength(0);
    expect(JSON.parse(sessionStorage.getItem('fitsearch_sesion')).usuario.id).toBe(1);

    ventana = await cerrarSesion();
    await userEvent.click(within(ventana).getByRole('button', { name: /Iniciar sesión con otra cuenta/ }));
    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    expect(llamadasA(fetch, '/api/auth/logout')).toHaveLength(1);
    expect(leerCuentas().map((c) => c.usuario.id).sort()).toEqual([7, 9]);
  });

  test('si la cuenta elegida al salir ya expiró, no cierra la actual y lo explica', async () => {
    const fetch = api({ '/api/auth/logout': () => [204, null] });
    renderizarApp('/inicio');
    const ventana = await cerrarSesion();
    await userEvent.click(within(ventana).getByRole('button', { name: 'Seguir con la cuenta de Rosa Pérez' }));
    expect(await within(ventana).findByText('La sesión de Rosa Pérez expiró. Vuelve a agregar esa cuenta.')).toBeInTheDocument();
    expect(llamadasA(fetch, '/api/auth/logout')).toHaveLength(0);
    expect(JSON.parse(sessionStorage.getItem('fitsearch_sesion')).usuario.id).toBe(1);
  });
});
