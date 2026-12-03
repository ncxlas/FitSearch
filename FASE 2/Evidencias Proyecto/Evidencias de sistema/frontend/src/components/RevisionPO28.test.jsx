// Revisión del PO del 28-11-2026 (SC-49): carruseles del Inicio que avanzan solos y se pueden pausar, clima del lugar de
// atención del profesional y lugar de cada reserva con su filtro.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import Carrusel from './Carrusel.jsx';
import ClimaActual from './profesional/ClimaActual.jsx';
import { lugaresParaClima } from '../services/clima.service.js';
import { CLIMA, llamadasA, renderizarApp, SESION, SESION_PROFESIONAL, simularApi, simularUbicacion } from '../tests/utilidades.jsx';

describe('carrusel automático', () => {
  let visible;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    // Fila de 300 px con 5 tarjetas de 200 px: hay más contenido hacia la derecha.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 200, width: 200, top: 0, bottom: 100, height: 100 });
    globalThis.IntersectionObserver = class { constructor(alCambiar) { visible = () => alCambiar([{ isIntersecting: true }]); } observe() {} disconnect() {} };
    // Como en el navegador, el observador de tamaño mide al empezar a observar.
    globalThis.ResizeObserver = class { constructor(alCambiar) { this.alCambiar = alCambiar; } observe() { this.alCambiar(); } disconnect() {} };
    HTMLElement.prototype.scrollBy = vi.fn();
    // La medición se hace en el cuadro siguiente: aquí, de inmediato.
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((alDibujar) => { alDibujar(0); return 1; });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete globalThis.IntersectionObserver;
    delete globalThis.ResizeObserver;
    delete HTMLElement.prototype.scrollBy;
  });
  const dibujar = (props = {}) => render(
    <Carrusel nombre="especialidades" siempre automatico={5000} {...props}>{[1, 2, 3, 4, 5].map((n) => <div key={n}>Tarjeta {n}</div>)}</Carrusel>,
  );

  test('avanza una tarjeta cada 5 segundos mientras se ve y el botón lo pausa y lo reanuda', async () => {
    dibujar();
    act(() => { visible(); });

    act(() => { vi.advanceTimersByTime(5000); });
    expect(HTMLElement.prototype.scrollBy).toHaveBeenCalledWith({ left: 200, behavior: 'smooth' });
    const pausa = screen.getByRole('button', { name: 'Pausar el avance automático de especialidades' });
    act(() => { pausa.click(); });
    HTMLElement.prototype.scrollBy.mockClear();
    act(() => { vi.advanceTimersByTime(15000); });
    expect(HTMLElement.prototype.scrollBy).not.toHaveBeenCalled();
    act(() => { screen.getByRole('button', { name: 'Reanudar el avance automático de especialidades' }).click(); });
    act(() => { vi.advanceTimersByTime(5000); });
    expect(HTMLElement.prototype.scrollBy).toHaveBeenCalled();
  });

  test('no avanza con una tarjeta abierta (pausado) ni con «reducir movimiento»', () => {
    const { rerender } = dibujar({ pausado: true });
    act(() => { visible(); });
    act(() => { vi.advanceTimersByTime(20000); });
    expect(HTMLElement.prototype.scrollBy).not.toHaveBeenCalled();
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    rerender(<Carrusel key="otro" nombre="especialidades" siempre automatico={5000}>{[1, 2, 3].map((n) => <div key={n}>Tarjeta {n}</div>)}</Carrusel>);
    act(() => { visible(); });
    act(() => { vi.advanceTimersByTime(20000); });
    expect(HTMLElement.prototype.scrollBy).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Pausar el avance/ })).not.toBeInTheDocument();
    delete window.matchMedia;
  });
});

describe('clima del lugar de atención', () => {
  const lugares = lugaresParaClima(
    { comuna: 'San Antonio', ubicacionLat: -33.5834651, ubicacionLng: -71.6102937 },
    [{ id: 4, nombre: 'Consultorio', comuna: 'Cartagena', ubicacionLat: -33.5531, ubicacionLng: -71.6066 }],
  );
  beforeEach(() => localStorage.clear());

  test('parte en el lugar principal sin pedir la ubicación del navegador', async () => {
    const geo = simularUbicacion({ lat: -33.69, lng: -71.21 });
    const fetch = simularApi({ '/api/clima': { ...CLIMA, lugar: 'Melipilla' } });
    render(<ClimaActual usuarioId={30} lugares={lugares} />);
    expect(await screen.findByRole('group', { name: 'Clima en San Antonio: 18 grados, Despejado' })).toBeInTheDocument();
    expect(JSON.parse(llamadasA(fetch, '/api/clima')[0][1].body)).toEqual({ lat: -33.58, lng: -71.61 });
    expect(geo).not.toHaveBeenCalled();
    expect(screen.getByText('Tu lugar de atención')).toBeInTheDocument();
  });

  test('se elige otro lugar o la ubicación actual, y la elección se recuerda para esa cuenta', async () => {
    const geo = simularUbicacion({ lat: -33.69, lng: -71.21 });
    const fetch = simularApi({ '/api/clima': (_u, o) => [200, { ...CLIMA, lugar: JSON.parse(o.body).lng === -71.21 ? 'Melipilla' : 'X' }] });
    const { unmount } = render(<ClimaActual usuarioId={30} lugares={lugares} />);
    await screen.findByRole('group', { name: /Clima en San Antonio/ });
    await userEvent.selectOptions(screen.getByLabelText('Ver el clima de'), 'lugar-4');
    expect(await screen.findByRole('group', { name: /Clima en Cartagena/ })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Ver el clima de'), 'actual');
    expect(await screen.findByRole('group', { name: /Clima en Melipilla/ })).toBeInTheDocument();
    expect(geo).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ubicación actual aproximada')).toBeInTheDocument();
    unmount();
    render(<ClimaActual usuarioId={30} lugares={lugares} />);
    expect(await screen.findByRole('group', { name: /Clima en Melipilla/ })).toBeInTheDocument();
    expect(llamadasA(fetch, '/api/clima').length).toBeGreaterThanOrEqual(3);
  });

  test('sin lugares con coordenadas (solo online) usa la ubicación actual como antes', () => {
    expect(lugaresParaClima({ comuna: '', ubicacionLat: null, ubicacionLng: null })).toEqual([]);
    expect(lugaresParaClima(null)).toEqual([]);
  });
});

describe('lugar de cada reserva', () => {
  const reserva = (id, nombre, lugarCita, fecha = '2099-10-15') => ({
    id, estado: 'confirmada', mensaje: 'Control', fechaCreacion: '2099-10-01T12:00:00.000Z', horario: { id, fecha, horaInicio: '09:00', horaFin: '10:00', ubicacionId: lugarCita?.id ?? null },
    profesional: { id: 3, nombre: 'Juanito' }, usuario: { id: 4, nombre }, modalidad: null, primeraVisita: null, canceladaPor: null, asistenciaConfirmada: null, lugarCita, mensajesNoLeidos: 0,
  });
  const PRINCIPAL = { id: null, nombre: 'Lugar principal', comuna: 'San Antonio', direccion: 'Los Papayos', principal: true };
  const CONSULTORIO = { id: 4, nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', principal: false };

  test('el profesional ve el lugar de cada reserva y las filtra por lugar', async () => {
    sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION_PROFESIONAL));
    simularApi({ '/api/reservas': { reservas: [reserva(1, 'Ana', PRINCIPAL), reserva(2, 'Pedro', CONSULTORIO, '2099-10-16')] } });
    renderizarApp('/profesional/agenda?vista=reservas');
    expect(await screen.findByText('Consultorio · Litoral 1051, San Antonio')).toBeInTheDocument();
    expect(screen.getByText('Lugar principal · Los Papayos, San Antonio')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Todas/ }));
    await userEvent.selectOptions(screen.getByLabelText('Lugar'), '4');
    const lista = screen.getByRole('region', { name: 'Lista de reservas' });
    expect(within(lista).getAllByRole('article').map((a) => within(a).getByRole('heading').textContent)).toEqual(['Pedro']);
  });

  test('la persona ve la dirección de su cita en Mis citas', async () => {
    sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION));
    simularApi({ '/api/reservas': { reservas: [reserva(1, 'Ana', PRINCIPAL), reserva(2, 'Ana', CONSULTORIO, '2099-10-16')] } });
    renderizarApp('/citas');
    expect(await screen.findByText('Los Papayos, San Antonio')).toBeInTheDocument();
    expect(screen.getByText('Consultorio · Litoral 1051, San Antonio')).toBeInTheDocument();
    // La persona no filtra por lugar: solo el profesional.
    expect(screen.queryByLabelText('Lugar')).not.toBeInTheDocument();
  });
});
