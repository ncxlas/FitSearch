// SC-49 (feedback de usuaria, 27-11-2026): accesos «Consultar / Confirmar / Anular hora» en el Inicio y la portada, y
// confirmación de la asistencia en Mis citas (la ve el profesional en sus reservas).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import { llamadasA, renderizarApp, SESION, SESION_PROFESIONAL, simularApi } from '../../tests/utilidades.jsx';

const horario = { id: 2, fecha: '2099-10-15', horaInicio: '09:00', horaFin: '10:00', ocupado: true };
const cita = (sobrescribir = {}) => ({
  id: 4, estado: 'confirmada', mensaje: 'Control de mi plan de alimentación', horario, asistenciaConfirmada: null,
  usuario: { id: 1, nombre: 'Ana Pérez' }, profesional: { id: 3, nombre: 'Camila Rojas' }, ...sobrescribir,
});

beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION)));

test('la portada ofrece consultar, confirmar y anular una hora (sin sesión, piden iniciar sesión)', async () => {
  sessionStorage.clear();
  simularApi({ '/api/especialidades': { especialidades: [] } });
  renderizarApp('/');
  const accesos = await screen.findByRole('navigation', { name: 'Tus horas' });
  expect(within(accesos).getByRole('link', { name: 'Consultar hora' })).toHaveAttribute('href', '/citas');
  expect(within(accesos).getByRole('link', { name: 'Confirmar hora' })).toHaveAttribute('href', '/citas?grupo=confirmar');
  await userEvent.click(within(accesos).getByRole('link', { name: 'Anular hora' }));
  expect(await screen.findByRole('heading', { name: /Inicia sesión|Bienvenido|Hola/i })).toBeInTheDocument();
});

test('«Confirmar hora» muestra las citas confirmadas que esperan la asistencia y la confirma con un toque', async () => {
  let confirmada = null;
  const fetch = simularApi({
    '/api/reservas/4/asistencia': () => { confirmada = '2099-10-14T12:00:00.000Z'; return [200, { reserva: cita({ asistenciaConfirmada: confirmada }) }]; },
    '/api/reservas': () => [200, { reservas: [cita({ asistenciaConfirmada: confirmada }), cita({ id: 5, estado: 'pendiente', profesional: { id: 6, nombre: 'Felipe Soto' } })] }],
  });
  renderizarApp('/citas?grupo=confirmar');
  expect(await screen.findByRole('button', { name: 'Confirmar asistencia', pressed: true })).toBeInTheDocument();
  // La pendiente no aparece: el profesional todavía no la confirma.
  expect(await screen.findByRole('heading', { name: 'Camila Rojas' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Felipe Soto' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar mi asistencia' }));
  expect(await screen.findByText('Confirmaste tu asistencia. Le avisamos a Camila Rojas.')).toBeInTheDocument();
  expect(llamadasA(fetch, '/api/reservas/4/asistencia')[0][1]).toMatchObject({ method: 'POST' });
  expect(await screen.findByText('No tienes citas que esperen tu confirmación de asistencia')).toBeInTheDocument();
  // En Próximas queda marcada como confirmada.
  await userEvent.click(screen.getByRole('button', { name: 'Próximas' }));
  expect(await screen.findByText('Asistencia confirmada')).toBeInTheDocument();
});

test('«Anular hora» explica dónde se cancela la cita', async () => {
  simularApi({ '/api/reservas': { reservas: [cita()] } });
  renderizarApp('/citas?grupo=proximas&accion=anular');
  expect(await screen.findByRole('note')).toHaveTextContent('Para anular una hora, busca la cita y presiona «Cancelar cita»');
  expect(await screen.findByRole('button', { name: 'Cancelar cita' })).toBeInTheDocument();
});

test('el profesional ve en sus reservas qué personas confirmaron su asistencia', async () => {
  sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION_PROFESIONAL));
  simularApi({ '/api/reservas': { reservas: [cita({ asistenciaConfirmada: '2099-10-14T12:00:00.000Z' })] } });
  renderizarApp('/profesional/agenda?vista=reservas');
  const tarjeta = (await screen.findByRole('heading', { name: 'Ana Pérez' })).closest('article');
  expect(within(tarjeta).getByText('Asistencia confirmada')).toBeInTheDocument();
});
