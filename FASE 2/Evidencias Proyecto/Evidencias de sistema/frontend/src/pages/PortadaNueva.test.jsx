// Contenido y navegación de la portada pública de FitSearch.
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { renderizarApp, simularApi } from '../tests/utilidades.jsx';

test('presenta FitSearch en Chile y muestra el producto en móvil y escritorio', async () => {
  simularApi({});
  renderizarApp('/');
  const nombre = 'FitSearch: salud, deporte y bienestar en Chile';
  expect(await screen.findByRole('heading', { level: 1, name: nombre })).toBeInTheDocument();
  const heroe = within(screen.getByRole('region', { name: nombre }));
  expect(heroe.getByRole('img', { name: 'Profesionales de FitSearch en el computador' })).toBeInTheDocument();
  expect(heroe.getByRole('img', { name: 'Agenda de FitSearch en el celular' })).toBeInTheDocument();
  expect(heroe.getByRole('img', { name: 'Inicio de FitSearch en el celular' })).toBeInTheDocument();
  expect(heroe.getByText('Salud, deporte y bienestar en Chile.')).toBeInTheDocument();
  expect(screen.queryByText(/San Antonio|Melipilla/)).not.toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'Crear cuenta' }).every((enlace) => enlace.getAttribute('href') === '/registro')).toBe(true);
  expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/iniciar-sesion');
});

test('el enlace de la vista previa sigue abriendo la sección solicitada en la portada pública', async () => {
  const desplazamientoAnterior = HTMLElement.prototype.scrollIntoView;
  const desplazar = vi.fn();
  HTMLElement.prototype.scrollIntoView = desplazar;
  try {
    simularApi({});
    const { container } = renderizarApp('/portada-nueva#especialidades');
    await screen.findByRole('heading', { name: 'Encuentra apoyo para tu objetivo' });
    expect(desplazar.mock.contexts).toContain(container.querySelector('#especialidades'));
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'FitSearch, ir al comienzo' })).toHaveAttribute('href', '/');
  } finally {
    if (desplazamientoAnterior) HTMLElement.prototype.scrollIntoView = desplazamientoAnterior;
    else delete HTMLElement.prototype.scrollIntoView;
  }
});

test('el logo y el nombre de la barra desplazan la portada al comienzo', async () => {
  const usuario = userEvent.setup();
  const desplazar = vi.spyOn(window, 'scrollTo');
  simularApi({});
  renderizarApp('/#especialidades');
  const encabezado = within(await screen.findByRole('banner'));
  const marca = encabezado.getByRole('link', { name: 'FitSearch, ir al comienzo' });

  for (const parte of [within(marca).getByText('FitSearch'), marca.querySelector('img')]) {
    desplazar.mockClear();
    await usuario.click(parte);
    expect(desplazar).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    expect(screen.getByRole('main')).toHaveFocus();
  }
});

test('el botón de menú de la barra abre las secciones y se cierra al elegir una, con Escape o al tocar fuera', async () => {
  const usuario = userEvent.setup();
  simularApi({});
  renderizarApp('/');
  const encabezado = within(await screen.findByRole('banner'));
  const abrir = encabezado.getByRole('button', { name: 'Abrir el menú de secciones' });
  expect(abrir).toHaveAttribute('aria-expanded', 'false');
  expect(abrir).toHaveAttribute('aria-controls', 'pn-secciones');

  await usuario.click(abrir);
  const cerrar = encabezado.getByRole('button', { name: 'Cerrar el menú de secciones' });
  expect(cerrar).toHaveAttribute('aria-expanded', 'true');
  const secciones = within(encabezado.getByRole('navigation', { name: 'Secciones de la portada' }));
  await usuario.click(secciones.getByRole('link', { name: 'Asistente IA' }));
  expect(abrir).toHaveAttribute('aria-expanded', 'false');

  await usuario.click(abrir);
  await usuario.keyboard('{Escape}');
  expect(abrir).toHaveAttribute('aria-expanded', 'false');
  expect(abrir).toHaveFocus();

  await usuario.click(abrir);
  await usuario.click(screen.getByRole('heading', { name: 'FitSearch por dentro' }));
  expect(abrir).toHaveAttribute('aria-expanded', 'false');
});

test('el pie enlaza a las secciones de la portada y a la cuenta', async () => {
  simularApi({});
  renderizarApp('/');
  const pie = within(await screen.findByRole('contentinfo'));
  const navegacion = within(pie.getByRole('navigation', { name: 'Enlaces del pie de página' }));
  for (const [nombre, id] of [
    ['Vistas', 'vistas'],
    ['Especialidades', 'especialidades'],
    ['Asistente IA', 'asistente-portada'],
    ['Para profesionales', 'para-profesionales'],
  ]) {
    expect(navegacion.getByRole('link', { name: nombre })).toHaveAttribute('href', `#${id}`);
    expect(document.getElementById(id)).toBeInTheDocument();
  }
  expect(navegacion.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/iniciar-sesion');
  expect(navegacion.getByRole('link', { name: 'Registrarse' })).toHaveAttribute('href', '/registro');
  expect(pie.getByText(/Proyecto Capstone · Duoc UC/)).toBeInTheDocument();
  expect(pie.getByText(/datos de OpenStreetMap/)).toBeInTheDocument();
});

test('muestra la vitrina, el asistente y el espacio profesional de la portada original', async () => {
  const usuario = userEvent.setup();
  simularApi({ '/api/especialidades': { especialidades: [] } });
  renderizarApp('/');

  const vitrina = within(await screen.findByRole('region', { name: 'Encuentra apoyo para tu objetivo' }));
  expect(vitrina.getByRole('list', { name: 'Objetivos' }).children).toHaveLength(5);
  expect(vitrina.getByRole('heading', { name: 'Volver a trotar sin dolor de rodilla' })).toBeInTheDocument();
  const controles = within(vitrina.getByRole('group', { name: 'Navegación de objetivos' }));
  await usuario.click(controles.getByRole('button', { name: 'Objetivo anterior' }));
  expect(controles.getByText('5 de 5')).toBeInTheDocument();
  expect(vitrina.getByRole('heading', { name: 'Mantener la motivación y la constancia' })).toBeInTheDocument();
  await usuario.keyboard('{ArrowRight}');
  expect(controles.getByText('1 de 5')).toBeInTheDocument();
  expect(vitrina.getByRole('heading', { name: 'Volver a trotar sin dolor de rodilla' })).toBeInTheDocument();

  const nutricion = vitrina.getByRole('button', { name: /^Nutrición/ });
  await usuario.click(nutricion);
  expect(nutricion).toHaveAttribute('aria-pressed', 'true');
  expect(controles.getByText('2 de 5')).toBeInTheDocument();
  expect(vitrina.getByRole('link', { name: 'Ver profesionales de Nutrición' })).toHaveAttribute('href', '/profesionales?especialidad=Nutrici%C3%B3n');

  const asistente = within(screen.getByRole('region', { name: /Pregunta como hablas/ }));
  expect(asistente.getByRole('link', { name: 'Conoce al asistente IA' })).toHaveAttribute('href', '/asistente');
  const conversacion = within(asistente.getByRole('figure', { name: 'Ejemplo de conversación con el asistente' }));
  expect(conversacion.getByRole('link', { name: 'Ver profesionales de Kinesiología' })).toHaveAttribute('href', '/profesionales?especialidad=Kinesiolog%C3%ADa');
  expect(conversacion.getByText(/Agregado a tus comidas de hoy: avena, 150 g/)).toBeInTheDocument();

  const profesionales = within(screen.getByRole('region', { name: /¿Eres profesional\?/ }));
  expect(profesionales.getByRole('figure', { name: 'Ejemplo del espacio de un profesional en FitSearch' })).toBeInTheDocument();
  expect(profesionales.getByRole('link', { name: 'Únete como profesional' })).toHaveAttribute('href', '/registro');
});

test('la galería cambia las dos capturas al elegir un perfil y una vista', async () => {
  const usuario = userEvent.setup();
  simularApi({});
  renderizarApp('/');
  const galeria = within(await screen.findByRole('region', { name: 'FitSearch por dentro' }));
  expect(galeria.getByRole('img', { name: 'Inicio de FitSearch en el computador' })).toBeInTheDocument();

  for (const nombre of ['Profesionales', 'Gimnasios', 'Ficha del gimnasio', 'Asistente IA', 'Comidas', 'Mis citas']) {
    await usuario.click(galeria.getByRole('button', { name: new RegExp(`^${nombre}`) }));
    expect(galeria.getByRole('img', { name: `${nombre} de FitSearch en el computador` })).toBeInTheDocument();
    expect(galeria.getByRole('img', { name: `${nombre} de FitSearch en el celular` })).toBeInTheDocument();
    expect(galeria.queryByRole('link')).toBeNull();
  }

  await usuario.click(galeria.getByRole('button', { name: 'Para profesionales' }));
  expect(galeria.getByRole('button', { name: 'Para profesionales', pressed: true })).toBeInTheDocument();
  await usuario.click(galeria.getByRole('button', { name: /^Reportes/ }));
  expect(galeria.getByRole('img', { name: 'Reportes de FitSearch en el computador' })).toBeInTheDocument();
  expect(galeria.getByRole('img', { name: 'Reportes de FitSearch en el celular' })).toBeInTheDocument();
  expect(galeria.queryByRole('img', { name: 'Inicio de FitSearch en el computador' })).toBeNull();
});

test('las vistas de la portada rotan y pueden pausarse', async () => {
  vi.useFakeTimers();
  try {
    simularApi({});
    await act(async () => renderizarApp('/'));
    const heroe = within(screen.getByRole('region', { name: /^FitSearch: salud/ }));
    expect(heroe.getByRole('img', { name: 'Profesionales de FitSearch en el computador' })).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(4200));
    expect(heroe.getByRole('img', { name: 'Agenda de FitSearch en el computador' })).toBeInTheDocument();

    fireEvent.click(heroe.getByRole('button', { name: 'Pausar vistas' }));
    await act(() => vi.advanceTimersByTimeAsync(8400));
    expect(heroe.getByRole('img', { name: 'Agenda de FitSearch en el computador' })).toBeInTheDocument();

    fireEvent.click(heroe.getByRole('button', { name: 'Reanudar vistas' }));
    await act(() => vi.advanceTimersByTimeAsync(4200));
    expect(heroe.getByRole('img', { name: 'Gimnasios de FitSearch en el computador' })).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('la cabecera y la galería mantienen el diseño de la portada', async () => {
  simularApi({});
  renderizarApp('/');
  await screen.findByRole('heading', { level: 1 });
  const pagina = document.querySelector('.pn');
  for (const parte of pagina.querySelectorAll('.pn-barra, .pn-heroe, .pn-galeria')) {
    expect(parte.textContent).not.toMatch(/[·—→]|\b0[1-9]\b/);
    // El único ícono permitido es el del botón de menú de la barra (pedido del PO para navegar en el celular).
    const adornos = [...parte.querySelectorAll('svg, [data-revelar], em, i')].filter((nodo) => !nodo.closest('.pn-barra__menu'));
    expect(adornos).toHaveLength(0);
  }
  // Una sola superficie de vidrio: la barra.
  expect(pagina.querySelectorAll('header')).toHaveLength(1);
});
