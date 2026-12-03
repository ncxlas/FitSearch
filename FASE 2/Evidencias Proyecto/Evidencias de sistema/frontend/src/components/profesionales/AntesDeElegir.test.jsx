// Ventana «Antes de elegir» al entrar a Profesionales (SC-49): «Entendido» la cierra; si además se marcó la casilla
// «No volver a mostrar», queda oculta para esa cuenta. El recuadro con los consejos sigue al final de la página.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { FILTROS, listado, renderizarApp, SESION, simularApi } from '../../tests/utilidades.jsx';

vi.mock('../../services/mapas.js', () => ({ cargarMapLibre: () => new Promise(() => {}), ESTILO_MAPA: 'https://estilo.prueba/style.json' }));

const CLAVE = 'fitsearch_antes_de_elegir_oculto_1';
beforeEach(() => {
  localStorage.removeItem(CLAVE);
  sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION));
  simularApi({ '/api/profesionales/filtros': FILTROS, '/api/profesionales': () => [200, listado()] });
});

test('se abre al entrar con los tres consejos y «Entendido» la cierra solo por esta vez', async () => {
  const { unmount } = renderizarApp('/profesionales');
  const ventana = await screen.findByRole('dialog', { name: 'Antes de elegir' });
  expect(within(ventana).getByText('Revisa la especialidad.')).toBeInTheDocument();
  expect(within(ventana).getByText('Lee las reseñas.')).toBeInTheDocument();
  expect(within(ventana).getByText('Confirma los detalles.')).toBeInTheDocument();
  await userEvent.click(within(ventana).getByRole('button', { name: 'Entendido' }));
  expect(screen.queryByRole('dialog', { name: 'Antes de elegir' })).not.toBeInTheDocument();
  // El recuadro de siempre queda al final de la página.
  expect(screen.getByRole('complementary', { name: 'Antes de elegir' })).toBeInTheDocument();
  expect(localStorage.getItem(CLAVE)).toBeNull();
  unmount();
  renderizarApp('/profesionales');
  expect(await screen.findByRole('dialog', { name: 'Antes de elegir' })).toBeInTheDocument();
});

test('la casilla «No volver a mostrar» se marca dentro de la ventana y se aplica con «Entendido»', async () => {
  const { unmount } = renderizarApp('/profesionales');
  const ventana = await screen.findByRole('dialog', { name: 'Antes de elegir' });
  expect(within(ventana).queryByRole('button', { name: 'No volver a mostrar' })).not.toBeInTheDocument();
  const casilla = within(ventana).getByRole('checkbox', { name: 'No volver a mostrar' });
  expect(casilla).not.toBeChecked();
  await userEvent.click(casilla);
  expect(casilla).toBeChecked();
  // Marcarla no cierra la ventana: falta presionar «Entendido».
  expect(localStorage.getItem(CLAVE)).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Antes de elegir' })).toBeInTheDocument();
  await userEvent.click(within(ventana).getByRole('button', { name: 'Entendido' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(localStorage.getItem(CLAVE)).toBe('1');
  unmount();
  renderizarApp('/profesionales');
  await screen.findByRole('heading', { name: 'Ana Demo' });
  expect(screen.queryByRole('dialog', { name: 'Antes de elegir' })).not.toBeInTheDocument();
  expect(screen.getByRole('complementary', { name: 'Antes de elegir' })).toBeInTheDocument();
});
