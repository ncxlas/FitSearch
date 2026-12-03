// La vitrina continúa con el cursor encima y pausa cuando recibe el foco.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import VitrinaObjetivos from './VitrinaObjetivos.jsx';

beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
afterEach(() => vi.unstubAllGlobals());

const vitrina = () => document.querySelector('.vitrina');
const avanza = () => vitrina().hasAttribute('data-avanza');

test('solo el foco pausa; al salir reanuda aunque el cursor siga dentro', () => {
  render(<MemoryRouter><VitrinaObjetivos /><button type="button">Fuera</button></MemoryRouter>);
  expect(avanza()).toBe(true);

  fireEvent.mouseEnter(vitrina());
  expect(avanza()).toBe(true);
  act(() => screen.getAllByRole('button', { pressed: false })[0].focus());
  expect(avanza()).toBe(false);

  act(() => screen.getByRole('button', { name: 'Fuera' }).focus());
  expect(avanza()).toBe(true);
});

test('entrar y salir con el cursor no detiene la rotación', () => {
  render(<MemoryRouter><VitrinaObjetivos /></MemoryRouter>);
  fireEvent.mouseEnter(vitrina());
  expect(avanza()).toBe(true);
  fireEvent.mouseLeave(vitrina());
  expect(avanza()).toBe(true);
});

test('la vitrina ampliada distingue un deslizamiento horizontal y espera a que se reanude la rotación', () => {
  render(<MemoryRouter><VitrinaObjetivos ampliada /></MemoryRouter>);
  const escenario = vitrina().querySelector('.vitrina__visual');
  const fila = screen.getByRole('list', { name: 'Objetivos' });
  Object.defineProperties(fila, { scrollWidth: { value: 900 }, clientWidth: { value: 200 } });
  vi.spyOn(fila, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 200 });
  vi.spyOn(fila.children[1], 'getBoundingClientRect').mockReturnValue({ left: 190, right: 380 });
  fila.scrollTo = vi.fn();

  const inicio = { identifier: 1, clientX: 200, clientY: 50 };
  const deslizarHasta = (clientX, clientY) => {
    fireEvent.touchStart(escenario, { touches: [inicio] });
    fireEvent.touchEnd(escenario, { changedTouches: [{ ...inicio, clientX, clientY }] });
  };
  // React usa el evento con prefijo en jsdom porque falta AnimationEvent.
  const completarProgreso = () => fireEvent(vitrina().querySelector('.vitrina__progreso'), new Event('webkitAnimationEnd', { bubbles: true }));

  deslizarHasta(185, 140);
  expect(screen.getByText('1 de 5')).toBeInTheDocument();
  expect(avanza()).toBe(true);

  deslizarHasta(110, 55);
  expect(screen.getByText('2 de 5')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Comer mejor sin dietas extremas' })).toBeInTheDocument();
  expect(fila.scrollTo).toHaveBeenCalledWith({ left: 190, behavior: 'smooth' });
  expect(avanza()).toBe(false);
  completarProgreso();
  expect(screen.getByText('2 de 5')).toBeInTheDocument();

  const reanudar = screen.getByRole('button', { name: 'Reanudar la rotación de objetivos' });
  act(() => reanudar.focus());
  fireEvent.click(reanudar);
  expect(avanza()).toBe(true);
  completarProgreso();
  expect(screen.getByText('3 de 5')).toBeInTheDocument();
});
