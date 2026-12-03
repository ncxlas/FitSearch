import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import {
  CLIMA, listado, llamadasA, MI_FICHA, parametrosDe, PERFIL_COMPLETO, renderizarApp, respuestaJson, respuestaPerfil, SESION,
  SESION_NUEVA, SESION_PROFESIONAL, simularApi,
} from '../tests/utilidades.jsx';

const API_CON_SESION = {
  '/api/auth/login': SESION,
  '/api/perfil': respuestaPerfil(PERFIL_COMPLETO),
  '/api/profesionales/filtros': { especialidades: [], comunas: [] },
  '/api/profesionales': listado([]),
};
const TITULO_INICIO = { level: 1, name: /¿Cómo quieres cuidarte hoy\?/ };

async function ingresar({ recordar = false } = {}) {
  await userEvent.type(screen.getByLabelText('Correo electrónico'), 'ana@correo.cl');
  await userEvent.type(screen.getByLabelText('Contraseña'), 'ClaveSegura123');
  if (recordar) await userEvent.click(screen.getByLabelText('Recordarme'));
  await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('Inicio de sesión (FS-HU-01)', () => {
  test('escenario 2: con credenciales incorrectas muestra un mensaje sin indicar cuál dato falló', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValue(respuestaJson(401, { error: 'Correo o contraseña incorrectos' }));
    renderizarApp('/iniciar-sesion');

    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'ana@correo.cl');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'incorrecta1');
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('Correo o contraseña incorrectos')).toBeInTheDocument();
    expect(localStorage.getItem('fitsearch_sesion')).toBeNull();
  });

  test('FS-HU-17 escenario 3: con "Recordarme" guarda la sesión en localStorage y llega al Inicio (FS-HU-21)', async () => {
    const fetch = simularApi(API_CON_SESION);
    renderizarApp('/iniciar-sesion');

    await ingresar({ recordar: true });

    expect(await screen.findByRole('heading', TITULO_INICIO)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menú principal' })).toBeInTheDocument();
    const bienvenida = await screen.findByRole('dialog', { name: 'Bienvenido, Ana' });
    expect(within(bienvenida).getByText(SESION.usuario.nombre)).toBeInTheDocument();
    expect(within(bienvenida).getByText(SESION.usuario.correo)).toBeInTheDocument();
    expect(screen.queryByText('Sesión iniciada como Ana Pérez.')).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('fitsearch_sesion')).token).toBe('token-de-prueba');
    expect(sessionStorage.getItem('fitsearch_sesion')).toBeNull();
    expect(JSON.parse(fetch.mock.calls[0][1].body).recordar).toBe(true);
  });

  test('sin "Recordarme" la sesión se guarda solo mientras el navegador esté abierto', async () => {
    simularApi(API_CON_SESION);
    renderizarApp('/iniciar-sesion');

    await ingresar();

    expect(await screen.findByRole('heading', TITULO_INICIO)).toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('fitsearch_sesion')).token).toBe('token-de-prueba');
    expect(localStorage.getItem('fitsearch_sesion')).toBeNull();
  });

  test('el botón del ojo muestra y oculta la contraseña', async () => {
    renderizarApp('/iniciar-sesion');
    const campo = screen.getByLabelText('Contraseña');

    expect(campo).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(campo).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(campo).toHaveAttribute('type', 'password');
  });

  test('no envía la petición si faltan datos', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderizarApp('/iniciar-sesion');

    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByText('El correo es obligatorio')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  test('sin sesión, la ruta de perfil redirige al inicio de sesión', () => {
    renderizarApp('/perfil');
    expect(screen.getByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
  });

  test('sin sesión, el Inicio también pide iniciar sesión y luego vuelve a él', async () => {
    simularApi(API_CON_SESION);
    renderizarApp('/inicio');
    expect(screen.getByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();

    await ingresar();
    expect(await screen.findByRole('heading', TITULO_INICIO)).toBeInTheDocument();
  });

  test('una búsqueda compartida se recupera con sus filtros después de iniciar sesión', async () => {
    const fetch = simularApi(API_CON_SESION);
    renderizarApp('/profesionales?q=nutri&modalidad=online');

    await ingresar();

    expect(await screen.findByRole('heading', { level: 1, name: 'Profesionales' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscar profesionales' })).toHaveValue('nutri');
    await vi.waitFor(() => expect(llamadasA(fetch, '/api/profesionales?').length).toBeGreaterThan(0));
    expect(parametrosDe(llamadasA(fetch, '/api/profesionales?').at(-1)[0])).toMatchObject({ q: 'nutri', modalidad: 'online' });
  });

  test('si aún no elige cómo usar FitSearch, va a "Elegir perfil" sin el aviso verde de sesión', async () => {
    simularApi({ ...API_CON_SESION, '/api/auth/login': SESION_NUEVA, '/api/perfil': respuestaPerfil({ tipoCuenta: false }) });
    renderizarApp('/iniciar-sesion');

    await ingresar();

    expect(await screen.findByRole('heading', { name: '¿Cómo quieres usar FitSearch?' })).toBeInTheDocument();
    // Sin el aviso verde en «Elegir perfil» (03-12-2026): el indicador de pasos ya marca «Tu cuenta» como lista.
    expect(screen.queryByText('Sesión iniciada como Ana Pérez.')).not.toBeInTheDocument();
  });

  test('una cuenta profesional entra a su propio Inicio (DAS, D25)', async () => {
    simularApi({ '/api/auth/login': SESION_PROFESIONAL, '/api/profesionales/mi-ficha': { ficha: MI_FICHA }, '/api/clima': CLIMA });
    renderizarApp('/iniciar-sesion');

    await ingresar();

    expect(await screen.findByRole('heading', { level: 1, name: '¡Hola, Matías!' })).toBeInTheDocument();
    const bienvenida = screen.getByRole('dialog', { name: 'Bienvenido, Matías' });
    expect(within(bienvenida).getByText(SESION_PROFESIONAL.usuario.correo)).toBeInTheDocument();
    expect(screen.queryByText('Sesión iniciada como Matías Rojas.')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', TITULO_INICIO)).not.toBeInTheDocument();
  });

  test('un profesional que había pedido una página del usuario entra igual a su Inicio', async () => {
    simularApi({ '/api/auth/login': SESION_PROFESIONAL, '/api/profesionales/mi-ficha': { ficha: MI_FICHA }, '/api/clima': CLIMA });
    renderizarApp('/favoritos');

    await ingresar();

    expect(await screen.findByRole('heading', { level: 1, name: '¡Hola, Matías!' })).toBeInTheDocument();
  });

  test('las pestañas cambian entre ingresar y crear cuenta', async () => {
    renderizarApp('/iniciar-sesion');
    const pestanas = screen.getByRole('navigation', { name: 'Elige cómo entrar' });
    expect(screen.getByRole('link', { name: 'Ingresar' })).toHaveAttribute('aria-current', 'page');
    expect(pestanas).toContainElement(screen.getByRole('link', { name: 'Crear cuenta' }));

    await userEvent.click(screen.getByRole('link', { name: 'Crear cuenta' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Crea tu cuenta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute('aria-current', 'page');
  });

  test('la bienvenida retiene el foco, se cierra con Continuar y no vuelve al navegar o recargar', async () => {
    simularApi(API_CON_SESION);
    const { unmount } = renderizarApp('/iniciar-sesion');
    await ingresar();
    const dialogo = await screen.findByRole('dialog', { name: 'Bienvenido, Ana' });
    const continuar = within(dialogo).getByRole('button', { name: 'Continuar' });
    const cerrar = within(dialogo).getByRole('button', { name: 'Cerrar bienvenida' });
    await waitFor(() => expect(continuar).toHaveFocus());
    expect(document.querySelector('.app').closest('[inert]')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');
    await userEvent.tab();
    expect(cerrar).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(continuar).toHaveFocus();
    await userEvent.click(continuar);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('.app').closest('[inert]')).toBeNull();
    expect(document.getElementById('contenido')).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Menú principal' })).getByRole('link', { name: 'Profesionales' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();
    renderizarApp('/inicio');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test.each(['Escape', 'cerrar'])('la bienvenida del profesional se puede cerrar con %s', async (accion) => {
    simularApi({ '/api/auth/login': SESION_PROFESIONAL, '/api/profesionales/mi-ficha': { ficha: MI_FICHA }, '/api/clima': CLIMA });
    renderizarApp('/iniciar-sesion');
    await ingresar();
    await screen.findByRole('dialog', { name: 'Bienvenido, Matías' });
    if (accion === 'Escape') await userEvent.keyboard('{Escape}');
    else await userEvent.click(screen.getByRole('button', { name: 'Cerrar bienvenida' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '¡Hola, Matías!' })).toBeInTheDocument();
  });
});
