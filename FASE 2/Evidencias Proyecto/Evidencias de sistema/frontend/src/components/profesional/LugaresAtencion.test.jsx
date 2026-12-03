// Varios lugares de atención (SC-49, feedback de usuaria del 27-11-2026): la reserva tiene una agenda por lugar y el
// profesional agrega o quita lugares en su perfil.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fichaProfesional, llamadasA, renderizarApp, SESION, SESION_PROFESIONAL, simularApi } from '../../tests/utilidades.jsx';
import LugaresAtencion from './LugaresAtencion.jsx';
import TarjetaProfesional from '../profesionales/TarjetaProfesional.jsx';

// El mapa (MapLibre) no se carga en las pruebas: queda «Cargando mapa…».
vi.mock('../../services/mapas.js', () => ({ cargarMapLibre: () => new Promise(() => {}), ESTILO_MAPA: 'https://estilo.prueba/style.json' }));

const SAN_ANTONIO = { id: 8, nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500', ubicacionLat: -33.5927, ubicacionLng: -71.6127 };
const HORARIOS = [
  { id: 1, fecha: '2099-10-15', horaInicio: '09:00', horaFin: '10:00', ubicacionId: null },
  { id: 2, fecha: '2099-10-16', horaInicio: '11:00', horaFin: '12:00', ubicacionId: 8 },
];
const ficha = () => ({
  '/api/profesionales/3/disponibilidades': { horarios: HORARIOS },
  '/api/profesionales/3/resenas': { resenas: [], pagina: 1, total: 0, totalPaginas: 0 },
  '/api/profesionales/3': {
    profesional: fichaProfesional({ id: 3, nombre: 'Javiera Morales', modalidad: 'presencial', comuna: 'Melipilla', direccion: 'Ortúzar 450', establecimiento: null, lugares: [SAN_ANTONIO] }),
    resumenResenas: { promedio: null, total: 0, distribucion: [] }, miResena: null, puedeResenar: false,
  },
});

describe('reservar en un lugar', () => {
  beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION)));

  test('se elige el lugar y se ven solo sus horas', async () => {
    simularApi(ficha());
    renderizarApp('/profesionales/3');
    const lugares = await screen.findByRole('group', { name: '¿Dónde quieres atenderte?' });
    const melipilla = within(lugares).getByRole('button', { name: /Melipilla/ });
    expect(melipilla).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('button', { name: '09:00 a 10:00' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '11:00 a 12:00' })).not.toBeInTheDocument();
    await userEvent.click(within(lugares).getByRole('button', { name: /San Antonio/ }));
    expect(await screen.findByRole('button', { name: '11:00 a 12:00' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '09:00 a 10:00' })).not.toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Resumen de la reserva' })).toHaveTextContent('San Antonio · Consulta San Antonio · Av. Barros Luco 1500');
  });

  // Revisión del 28-11-2026: el perfil público muestra todas las direcciones y «Ver horas aquí» elige la agenda de cada una.
  test('el perfil muestra todos sus lugares de atención y «Ver horas aquí» cambia la agenda', async () => {
    simularApi(ficha());
    renderizarApp('/profesionales/3');
    await userEvent.click(await screen.findByRole('tab', { name: /Lugar de atención/ }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Atiende en 2 lugares, cada uno con su agenda.')).toBeInTheDocument();
    expect(within(panel).getByText('Ortúzar 450')).toBeInTheDocument();
    expect(within(panel).getByText('Consulta San Antonio')).toBeInTheDocument();
    expect(within(panel).getByText('Av. Barros Luco 1500, San Antonio')).toBeInTheDocument();
    expect(within(panel).getAllByRole('link', { name: /Google Maps/ })).toHaveLength(2);
    const lugares = screen.getByRole('group', { name: '¿Dónde quieres atenderte?' });
    expect(within(lugares).getByRole('button', { name: /Melipilla/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(panel).getAllByRole('link', { name: 'Ver horas aquí' })[1]);
    expect(within(lugares).getByRole('button', { name: /San Antonio/ })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('button', { name: '11:00 a 12:00' })).toBeInTheDocument();
  });

  test('desde «Ver horas en…» del mapa llega con el lugar elegido', async () => {
    simularApi(ficha());
    renderizarApp('/profesionales/3?lugar=8');
    const lugares = await screen.findByRole('group', { name: '¿Dónde quieres atenderte?' });
    expect(within(lugares).getByRole('button', { name: /San Antonio/ })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('button', { name: '11:00 a 12:00' })).toBeInTheDocument();
  });
});

describe('lugares del profesional', () => {
  beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION_PROFESIONAL)));
  const FICHA = { id: 3, modalidad: 'ambas', comuna: 'Melipilla', direccion: 'Ortúzar 450' };

  test('agrega un lugar con su nombre, comuna y dirección, y lo quita', async () => {
    let lugares = [];
    const fetch = simularApi({
      '/api/profesionales/mi-ficha/lugares/8': () => { lugares = []; return [200, { id: 8 }]; },
      '/api/profesionales/mi-ficha/lugares': (_url, opciones) => {
        if (opciones.method === 'POST') { lugares = [SAN_ANTONIO]; return [201, { lugar: { ...SAN_ANTONIO, precision: 'exacta' } }]; }
        return [200, { lugares }];
      },
    });
    render(<MemoryRouter><LugaresAtencion ficha={FICHA} /></MemoryRouter>);
    expect(await screen.findByText('Ortúzar 450, Melipilla')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nombre del lugar'), 'Consulta San Antonio');
    await userEvent.type(screen.getByLabelText('Comuna'), 'San Antonio');
    await userEvent.type(screen.getByLabelText('Dirección'), 'Av. Barros Luco 1500');
    await userEvent.click(screen.getByRole('button', { name: 'Agregar lugar' }));
    expect(await screen.findByText('Agregaste «Consulta San Antonio». Ya puedes publicar horarios en este lugar.')).toBeInTheDocument();
    const post = llamadasA(fetch, '/api/profesionales/mi-ficha/lugares').find(([, o]) => o.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({ nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500' });
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar Consulta San Antonio' }));
    expect(await screen.findByText('Quitaste «Consulta San Antonio».')).toBeInTheDocument();
  });

  // Revisión del 28-11-2026: el lugar también se busca o se marca en el mapa, y se envían sus coordenadas.
  test('«Buscar en el mapa» ubica la dirección escrita y el lugar se agrega con esas coordenadas', async () => {
    const fetch = simularApi({
      '/api/profesionales/mi-ficha/ubicacion': { lat: -33.5690796, lng: -71.6039526, precision: 'exacta' },
      '/api/profesionales/mi-ficha/lugares': (_url, opciones) => (opciones.method === 'POST'
        ? [201, { lugar: { id: 4, nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', precision: 'mapa' } }] : [200, { lugares: [] }]),
    });
    render(<MemoryRouter><LugaresAtencion ficha={{ ...FICHA, ubicacionLat: -33.68, ubicacionLng: -71.21 }} /></MemoryRouter>);
    await userEvent.type(await screen.findByLabelText('Nombre del lugar'), 'Consultorio');
    await userEvent.type(screen.getByLabelText('Comuna'), 'San Antonio');
    await userEvent.type(screen.getByLabelText('Dirección'), 'Litoral 1051');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar en el mapa' }));
    expect(await screen.findByText('Revisa que el marcador quede en la puerta; puedes moverlo.')).toBeInTheDocument();
    const [url] = llamadasA(fetch, '/api/profesionales/mi-ficha/ubicacion')[0];
    expect(Object.fromEntries(new URL(url, 'http://localhost').searchParams)).toEqual({ comuna: 'San Antonio', direccion: 'Litoral 1051' });
    await userEvent.click(screen.getByRole('button', { name: 'Agregar lugar' }));
    const post = llamadasA(fetch, '/api/profesionales/mi-ficha/lugares').find(([, o]) => o.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({ nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', ubicacionLat: -33.5690796, ubicacionLng: -71.6039526 });
  });

  test('«Marcar en el mapa» parte en el lugar principal y sin mover el marcador no envía coordenadas', async () => {
    const fetch = simularApi({
      '/api/profesionales/mi-ficha/lugares': (_url, opciones) => (opciones.method === 'POST'
        ? [201, { lugar: { id: 4, nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', precision: 'exacta' } }] : [200, { lugares: [] }]),
    });
    render(<MemoryRouter><LugaresAtencion ficha={{ ...FICHA, ubicacionLat: -33.68, ubicacionLng: -71.21 }} /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar en el mapa' }));
    expect(screen.getByText('Haz clic en el mapa donde atiendes o arrastra el marcador.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nombre del lugar'), 'Consultorio');
    await userEvent.type(screen.getByLabelText('Comuna'), 'San Antonio');
    await userEvent.type(screen.getByLabelText('Dirección'), 'Litoral 1051');
    await userEvent.click(screen.getByRole('button', { name: 'Agregar lugar' }));
    const post = llamadasA(fetch, '/api/profesionales/mi-ficha/lugares').find(([, o]) => o.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({ nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051' });
  });

  test('si atiende solo online no ofrece agregar lugares', () => {
    const { container } = render(<MemoryRouter><LugaresAtencion ficha={{ ...FICHA, modalidad: 'online' }} /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});

// Revisión del 28-11-2026: en el buscador, la tarjeta muestra una agenda por lugar y tocarla abre al profesional en el
// mapa; «Ver perfil» lleva a su ficha.
describe('tarjeta del buscador con varios lugares', () => {
  const profesional = fichaProfesional({
    id: 14, nombre: 'juanito', comuna: 'San Antonio', direccion: 'Los Papayos', lugares: [{ ...SAN_ANTONIO, id: 4, nombre: 'Consultorio', direccion: 'Litoral 1051' }],
    proximaHora: { fecha: '2099-10-15', horaInicio: '09:00' }, proximasHoras: [{ id: 1, fecha: '2099-10-15', horaInicio: '09:00', horaFin: '10:00' }],
    agendas: [
      { id: null, nombre: 'Lugar principal', comuna: 'San Antonio', direccion: 'Los Papayos', horas: [{ id: 1, fecha: '2099-10-15', horaInicio: '09:00', horaFin: '10:00' }] },
      { id: 4, nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051', horas: [] },
    ],
  });

  test('cada lugar con sus horas, y el nombre abre el mapa', async () => {
    const verEnMapa = vi.fn();
    render(<MemoryRouter><TarjetaProfesional profesional={profesional} variante="fila" onVerEnMapa={verEnMapa} /></MemoryRouter>);
    expect(screen.getByText('Atiende en 2 lugares, cada uno con su agenda')).toBeInTheDocument();
    const principal = screen.getByRole('list', { name: 'Horas disponibles con juanito en Los Papayos, San Antonio' });
    expect(within(principal).getByRole('link')).toHaveAttribute('href', '/profesionales/14?hora=1&lugar=principal');
    expect(screen.getByText('Sin horas próximas en este lugar')).toBeInTheDocument();
    expect(screen.getByText('Consultorio · Litoral 1051')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'juanito' }));
    expect(verEnMapa).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Ver perfil de juanito' })).toHaveAttribute('href', '/profesionales/14');
  });
});
