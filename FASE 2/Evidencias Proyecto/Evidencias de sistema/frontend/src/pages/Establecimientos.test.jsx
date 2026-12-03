// Directorio de gimnasios (FS-HU-25; solo gimnasios y con ficha completa desde el 30-11-2026, SC-50): lista, filtros
// por comuna, distancia y servicio, estado vacío y la ficha con horario, contacto, servicios, planes y fotos.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fichaProfesional, listado, llamadasA, parametrosDe, renderizarApp, SESION, simularApi, simularUbicacion } from '../tests/utilidades.jsx';

// El mapa tiene sus propias pruebas (MapaProfesionales.test.jsx). Aquí MapLibre no termina de cargar, como en un
// navegador sin conexión a la CDN, para probar solo el directorio.
vi.mock('../services/mapas.js', () => ({ cargarMapLibre: () => new Promise(() => {}), ESTILO_MAPA: 'https://estilo.prueba/style.json' }));

beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION)));

const HORARIO = {
  lun: { abre: '06:00', cierra: '22:00' }, mar: { abre: '06:00', cierra: '22:00' }, mie: { abre: '06:00', cierra: '22:00' },
  jue: { abre: '06:00', cierra: '22:00' }, vie: { abre: '06:00', cierra: '21:00' }, sab: { abre: '09:00', cierra: '14:00' }, dom: null,
};
// Como la entrega la API: sin datos de la ficha, las listas vienen vacías.
const establecimiento = (sobrescribir = {}) => ({
  id: 3, nombre: 'Gimnasio Demo', comuna: 'Ñuñoa', direccion: 'Av. Irarrázaval 1000', instagram: null, telefono: null, whatsapp: null,
  horario: null, servicios: [], planes: [], portadaUrl: null,
  ubicacionLat: -33.454, ubicacionLng: -70.598, distanciaKm: null, totalProfesionales: 2, ...sobrescribir,
});
const pagina = (lista, total = lista.length) => ({ establecimientos: lista, pagina: 1, total, totalPaginas: Math.ceil(total / 12), hayMas: total > 12 });
const GIMNASIOS = [
  establecimiento({
    horario: HORARIO, servicios: ['musculacion', 'cardio', 'clases', 'piscina'], telefono: '+56912345678', whatsapp: '+56987654321',
    planes: [{ nombre: 'Mensual', precio: 25000, detalle: null }, { nombre: 'Pase diario', precio: 5000, detalle: null }],
    portadaUrl: '/api/establecimientos/fotos/41',
  }),
  establecimiento({ id: 4, nombre: 'Box Funcional', comuna: 'Providencia', direccion: 'Los Leones 50', totalProfesionales: 0 }),
];

// Ruta de «Cómo llegar» como la entrega GET /api/rutas (revisión del PO del 01-12-2026).
const RUTA = {
  modo: 'auto', distanciaM: 1115, duracionS: 892, coordenadas: [[-70.65, -33.437], [-70.62, -33.45], [-70.598, -33.454]],
  pasos: [{ instruccion: 'Avanza por 3 Sur', distanciaM: 66 }, { instruccion: 'Gira a la derecha hacia José Freire Medina', distanciaM: 204 }, { instruccion: 'Llegas a tu destino', distanciaM: 0 }],
};
function simular({ listado: lista = () => pagina(GIMNASIOS), ficha, profesionales = listado([]), ruta = RUTA } = {}) {
  return simularApi({
    '/api/rutas': (url) => [200, { ruta: { ...ruta, modo: parametrosDe(url).modo } }],
    // Revisión del PO del 01-12-2026: la ficha busca profesionales de FitSearch cerca del gimnasio.
    '/api/profesionales': profesionales,
    '/api/establecimientos/filtros': {
      regiones: [{ nombre: 'Valparaíso', comunas: ['San Antonio'] }, { nombre: 'Metropolitana', comunas: ['Ñuñoa', 'Providencia'] }],
      comunas: ['Ñuñoa', 'Providencia', 'San Antonio'],
    },
    '/api/establecimientos': (url) => (/^\/api\/establecimientos\/\d+/.test(url) && ficha ? ficha(url) : [200, lista(url)]),
  });
}
const consultas = (fetch) => llamadasA(fetch, '/api/establecimientos').filter(([url]) => /^\/api\/establecimientos(\?|$)/.test(url));
const ultimaConsulta = (fetch) => parametrosDe(consultas(fetch).at(-1)?.[0] || '/');
const esperarConsulta = (fetch, esperado) => waitFor(() => expect(ultimaConsulta(fetch)).toEqual(esperado));

// «Abierto ahora» depende de la hora de Chile: se fija el lunes 30-11-2026 a las 10:00 (13:00 UTC, horario de verano).
const LUNES_10 = new Date('2026-11-30T13:00:00Z');
afterEach(() => vi.useRealTimers());
const fijarHora = (fecha = LUNES_10) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(fecha); };

describe('Lista', () => {
  test('muestra los gimnasios con su dirección, si están abiertos, sus servicios principales y el precio desde', async () => {
    fijarHora();
    const fetch = simular();
    renderizarApp('/gimnasios');

    expect(screen.getByRole('heading', { level: 1, name: 'Gimnasios' })).toBeInTheDocument();
    const demo = (await screen.findByRole('heading', { name: 'Gimnasio Demo' })).closest('article');
    expect(within(demo).getByText('Av. Irarrázaval 1000, Ñuñoa')).toBeInTheDocument();
    expect(within(demo).getByText(/Abierto · cierra a las 22:00/)).toBeInTheDocument();
    expect(within(demo).getByText(/Desde \$5\.000/)).toBeInTheDocument();
    const servicios = within(demo).getByRole('list', { name: 'Servicios de Gimnasio Demo' });
    expect(within(servicios).getAllByRole('listitem').map((item) => item.textContent.trim())).toEqual(['Máquinas y pesas', 'Zona de cardio', 'Clases grupales', '+1 más']);
    expect(demo.querySelector('.tarjeta-establecimiento__portada')).toHaveAttribute('src', '/api/establecimientos/fotos/41');
    expect(within(demo).getByRole('link', { name: 'Gimnasio Demo' })).toHaveAttribute('href', '/gimnasios/3');
    // Sin datos de la ficha no se inventa nada: ni horario, ni servicios, ni precio, y el ícono en vez de la portada.
    const box = screen.getByRole('heading', { name: 'Box Funcional' }).closest('article');
    expect(within(box).getByText('Los Leones 50, Providencia')).toBeInTheDocument();
    expect(within(box).queryByText(/Abierto|Cerrado|Desde/)).not.toBeInTheDocument();
    expect(within(box).queryByRole('list')).not.toBeInTheDocument();
    expect(box.querySelector('.tarjeta-establecimiento__portada')).toBeNull();
    // La lista no muestra cuántos profesionales atienden en cada uno (decisión del PO).
    expect(screen.queryByText(/profesionales? asociados?/)).not.toBeInTheDocument();
    expect(screen.getByText('2 gimnasios encontrados')).toBeInTheDocument();
    // Ya no se envía categoría: el directorio es solo de gimnasios.
    expect(ultimaConsulta(fetch)).toEqual({});
    expect(llamadasA(fetch, '/api/establecimientos/filtros').at(-1)[0]).toBe('/api/establecimientos/filtros');
  });

  test('cerrado, dice cuándo vuelve a abrir', async () => {
    fijarHora(new Date('2026-12-05T20:00:00Z')); // sábado 5 de diciembre a las 17:00 en Chile
    simular();
    renderizarApp('/gimnasios');
    const demo = (await screen.findByRole('heading', { name: 'Gimnasio Demo' })).closest('article');
    expect(within(demo).getByText(/Cerrado · abre el lunes a las 06:00/)).toBeInTheDocument();
  });

  test('los centros de salud salieron de FitSearch: no están en el menú y su dirección lleva al Inicio', async () => {
    simular();
    renderizarApp('/centros-salud');
    expect(await screen.findByRole('heading', { name: 'Encuentra a tu profesional' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Centros de salud/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Menú principal' })).getByRole('link', { name: 'Gimnasios' })).toHaveAttribute('href', '/gimnasios');
  });

  // Revisión del PO del 01-12-2026: los filtros van en el mismo panel del buscador de profesionales («Filtros»).
  const abrirFiltros = async () => {
    await userEvent.click(screen.getByRole('button', { name: /^Filtros/ }));
    return screen.getByRole('dialog', { name: 'Filtros' });
  };

  test('filtra por comuna desde el panel y «Limpiar filtros» vuelve a la lista completa', async () => {
    const fetch = simular();
    renderizarApp('/gimnasios');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });

    const panel = await abrirFiltros();
    await userEvent.selectOptions(within(panel).getByLabelText('Comuna'), 'Providencia');
    await esperarConsulta(fetch, { comuna: 'Providencia' });
    expect(screen.getByRole('button', { name: /^Filtros \(1\)/ })).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: 'Limpiar filtros' }));
    await esperarConsulta(fetch, {});
    expect(within(panel).getByLabelText('Comuna')).toHaveValue('');
  });

  test('filtra por un servicio de la ficha, lo muestra como filtro aplicado y se quita con un toque', async () => {
    const fetch = simular();
    renderizarApp('/gimnasios');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });
    const panel = await abrirFiltros();
    const opciones = within(within(panel).getByLabelText('Servicio o comodidad')).getAllByRole('option').map((opcion) => opcion.textContent);
    expect(opciones).toContain('Piscina');
    expect(opciones[0]).toBe('Cualquiera');

    await userEvent.selectOptions(within(panel).getByLabelText('Servicio o comodidad'), 'Piscina');
    await esperarConsulta(fetch, { servicio: 'piscina' });
    await userEvent.click(within(panel).getByRole('button', { name: /Ver \d+ resultado/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro: Piscina' }));
    await esperarConsulta(fetch, {});
  });

  test('la región limita las comunas, se envía a la API y «Limpiar filtros» la quita (14-11-2026)', async () => {
    const fetch = simular();
    renderizarApp('/gimnasios');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });
    const panel = await abrirFiltros();
    const opciones = (etiqueta) => within(within(panel).getByLabelText(etiqueta)).getAllByRole('option').map((opcion) => opcion.textContent);
    await waitFor(() => expect(opciones('Región')).toEqual(['Todas', 'Valparaíso', 'Metropolitana']));

    await userEvent.selectOptions(within(panel).getByLabelText('Comuna'), 'Providencia');
    await userEvent.selectOptions(within(panel).getByLabelText('Región'), 'Valparaíso');
    expect(opciones('Comuna')).toEqual(['Todas', 'San Antonio']);
    expect(within(panel).getByLabelText('Comuna')).toHaveValue('');
    await esperarConsulta(fetch, { region: 'Valparaíso' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Limpiar filtros' }));
    await esperarConsulta(fetch, {});
    expect(within(panel).getByLabelText('Región')).toHaveValue('');
  });

  test('una distancia pide la ubicación y ordena del más cercano al más lejano', async () => {
    simularUbicacion();
    const fetch = simular({ listado: () => pagina(GIMNASIOS.map((g, i) => ({ ...g, distanciaKm: i ? 3.8 : 1.3 }))) });
    renderizarApp('/gimnasios');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });

    const panel = await abrirFiltros();
    await userEvent.selectOptions(within(panel).getByLabelText('Distancia máxima'), 'Hasta 5 km');
    await esperarConsulta(fetch, { lat: '-33.437', lng: '-70.65', orden: 'cercania', distanciaKm: '5' });
    expect(screen.getByRole('combobox', { name: 'Ordenar por' })).toHaveValue('cercania');
    expect(within(screen.getByRole('heading', { name: 'Gimnasio Demo' }).closest('article')).getByText('Av. Irarrázaval 1000, Ñuñoa · 1,3 km')).toBeInTheDocument();
  });

  test('busca por nombre, dirección, comuna o tipo, como el buscador de profesionales', async () => {
    const fetch = simular();
    renderizarApp('/gimnasios');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar gimnasios' }), 'boxeo');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await esperarConsulta(fetch, { q: 'boxeo' });
    expect(screen.getByRole('button', { name: 'Quitar filtro: “boxeo”' })).toBeInTheDocument();
  });

  test('«Ocultar mapa» deja la lista sola y se recuerda en la dirección', async () => {
    simular();
    renderizarApp('/gimnasios');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar mapa' }));
    expect(document.querySelector('.buscador__mapa')).toHaveAttribute('hidden');
    expect(screen.getByRole('button', { name: 'Mostrar mapa' })).toBeInTheDocument();
  });

  test('el mapa recibe todos los gimnasios de la búsqueda, no solo los de la página, con los mismos filtros', async () => {
    const fetch = simular();
    renderizarApp('/gimnasios?comuna=San%20Antonio&pagina=2');
    await screen.findByRole('heading', { name: 'Gimnasio Demo' });
    await waitFor(() => expect(llamadasA(fetch, '/api/establecimientos/mapa').length).toBeGreaterThan(0));
    expect(parametrosDe(llamadasA(fetch, '/api/establecimientos/mapa').at(-1)[0])).toEqual({ comuna: 'San Antonio' });
  });

  test('sin permiso de ubicación avisa, ofrece la comuna y no envía la distancia', async () => {
    simularUbicacion({ error: 1 });
    const fetch = simular();
    renderizarApp('/gimnasios?distancia=5');
    expect(await screen.findByText(/No tenemos permiso para usar tu ubicación\. Actívalo en tu navegador o elige una comuna\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument();
    await esperarConsulta(fetch, {});
  });

  test('sin resultados con filtros lo indica y ofrece limpiarlos, sin inventar datos', async () => {
    const fetch = simular({ listado: (url) => (parametrosDe(url).comuna ? pagina([]) : pagina(GIMNASIOS)) });
    renderizarApp('/gimnasios?comuna=Lo%20Barnechea');
    expect(await screen.findByRole('heading', { name: 'No encontramos gimnasios con esos filtros' })).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    // La comuna de la URL se ve como filtro aplicado aunque ya no tenga gimnasios.
    expect(screen.getByRole('button', { name: 'Quitar filtro: Lo Barnechea' })).toBeInTheDocument();
    const [vacio] = screen.getAllByRole('button', { name: 'Limpiar filtros' }).filter((boton) => boton.closest('.estado-vacio'));
    await userEvent.click(vacio);
    expect(await screen.findByRole('heading', { name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(ultimaConsulta(fetch)).toEqual({});
  });

  test('sin gimnasios registrados lo dice sin mostrar un mapa vacío', async () => {
    simular({ listado: () => pagina([]) });
    renderizarApp('/gimnasios');
    expect(await screen.findByRole('heading', { name: 'Aún no hay gimnasios para mostrar' })).toBeInTheDocument();
    expect(document.querySelector('.buscador__mapa')).toHaveAttribute('hidden');
  });

  test('si la API falla muestra el error y permite reintentar', async () => {
    let fallar = true;
    simularApi({
      '/api/establecimientos/filtros': { comunas: [] },
      '/api/establecimientos': () => (fallar ? [500, { error: 'Ocurrió un error inesperado' }] : [200, pagina(GIMNASIOS)]),
    });
    renderizarApp('/gimnasios');
    expect(await screen.findByText('Ocurrió un error inesperado')).toBeInTheDocument();
    fallar = false;
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Gimnasio Demo' })).toBeInTheDocument();
  });

  test('«Ver en el mapa» marca la tarjeta y muestra bajo el mapa si está abierto, cómo contactarlo y cómo llegar', async () => {
    fijarHora();
    simular();
    renderizarApp('/gimnasios');
    const demo = (await screen.findByRole('heading', { name: 'Gimnasio Demo' })).closest('article');
    await userEvent.click(within(demo).getByRole('button', { name: 'Ver Gimnasio Demo en el mapa' }));
    expect(within(demo).getByRole('button', { name: 'Viendo en el mapa · Gimnasio Demo' })).toHaveAttribute('aria-pressed', 'true');
    expect(demo).toHaveClass('tarjeta-profesional--seleccionada');
    const detalle = screen.getByRole('region', { name: 'Gimnasio Demo' });
    expect(within(detalle).getByText('Av. Irarrázaval 1000, Ñuñoa')).toBeInTheDocument();
    expect(within(detalle).getByText(/Abierto · cierra a las 22:00/)).toBeInTheDocument();
    expect(within(detalle).getByRole('link', { name: '+56 9 1234 5678' })).toHaveAttribute('href', 'tel:+56912345678');
    expect(within(detalle).getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/56987654321');
    expect(within(detalle).getByRole('list', { name: 'Servicios de Gimnasio Demo' })).toBeInTheDocument();
    expect(within(detalle).queryByText(/profesionales? asociados?/)).not.toBeInTheDocument();
    expect(within(detalle).getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', '/gimnasios/3');
    // «Cómo llegar» ya no abre Google Maps: traza la ruta en este mapa (revisión del PO del 01-12-2026).
    expect(within(detalle).getByRole('button', { name: 'Cómo llegar' })).toBeInTheDocument();
    expect(within(detalle).queryByRole('link', { name: /Cómo llegar/ })).not.toBeInTheDocument();
    await userEvent.click(within(detalle).getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByRole('region', { name: 'Gimnasio Demo' })).not.toBeInTheDocument();
    expect(demo).not.toHaveClass('tarjeta-profesional--seleccionada');
  });

  // Revisión del PO del 01-12-2026: al cambiar de página solo cambia la lista; el mapa y lo elegido en él se quedan.
  test('al cambiar de página cambia solo la lista: el mapa no se vuelve a pedir y el gimnasio elegido sigue abierto', async () => {
    const otros = Array.from({ length: 12 }, (_, i) => establecimiento({ id: 100 + i, nombre: `Gimnasio ${i + 1}` }));
    const fetch = simular({
      listado: (url) => (parametrosDe(url).pagina === '2'
        ? { ...pagina([GIMNASIOS[1]], 13), pagina: 2, hayMas: false }
        : { ...pagina([GIMNASIOS[0], ...otros.slice(0, 11)], 13), pagina: 1, hayMas: true }),
    });
    renderizarApp('/gimnasios');
    const demo = (await screen.findByRole('heading', { name: 'Gimnasio Demo' })).closest('article');
    await waitFor(() => expect(llamadasA(fetch, '/api/establecimientos/mapa').length).toBeGreaterThan(0));
    const pedidosDelMapa = llamadasA(fetch, '/api/establecimientos/mapa').length;
    await userEvent.click(within(demo).getByRole('button', { name: 'Ver Gimnasio Demo en el mapa' }));
    expect(screen.getByRole('region', { name: 'Gimnasio Demo' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByRole('heading', { name: 'Box Funcional' })).toBeInTheDocument();
    // El detalle del gimnasio elegido sigue bajo el mapa y el mapa no pidió de nuevo sus gimnasios.
    expect(screen.getByRole('region', { name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Gimnasio Demo' })).toHaveClass('tarjeta-profesional--seleccionada');
    expect(llamadasA(fetch, '/api/establecimientos/mapa')).toHaveLength(pedidosDelMapa);
  });

  test('«Cómo llegar» pide la ubicación, calcula la ruta en FitSearch y muestra tiempo, distancia e indicaciones', async () => {
    simularUbicacion();
    const fetch = simular({ ruta: RUTA });
    renderizarApp('/gimnasios');
    const demo = (await screen.findByRole('heading', { name: 'Gimnasio Demo' })).closest('article');
    await userEvent.click(within(demo).getByRole('button', { name: 'Ver Gimnasio Demo en el mapa' }));
    const detalle = screen.getByRole('region', { name: 'Gimnasio Demo' });
    await userEvent.click(within(detalle).getByRole('button', { name: 'Cómo llegar' }));
    const ruta = await within(detalle).findByRole('region', { name: 'Cómo llegar a Gimnasio Demo' });
    expect(await within(ruta).findByText('15 min')).toBeInTheDocument();
    expect(within(ruta).getByText('1,1 km')).toBeInTheDocument();
    expect(within(ruta).getByText('Gira a la derecha hacia José Freire Medina')).toBeInTheDocument();
    expect(parametrosDe(llamadasA(fetch, '/api/rutas').at(-1)[0]))
      .toEqual({ origenLat: '-33.437', origenLng: '-70.65', destinoLat: '-33.454', destinoLng: '-70.598', modo: 'auto' });
    await userEvent.click(within(ruta).getByRole('button', { name: /A pie/ }));
    await waitFor(() => expect(parametrosDe(llamadasA(fetch, '/api/rutas').at(-1)[0]).modo).toBe('pie'));
    await userEvent.click(within(ruta).getByRole('button', { name: 'Quitar la ruta' }));
    expect(within(detalle).queryByRole('region', { name: /Cómo llegar a/ })).not.toBeInTheDocument();
  });
});

describe('Ficha', () => {
  const FICHA = {
    establecimiento: {
      ...establecimiento(), totalProfesionales: 0, profesionales: [],
      descripcion: null, sitioWeb: null, facebook: null, tiktok: null, horarioNota: null, fotos: [],
    },
  };
  const COMPLETA = {
    establecimiento: {
      ...FICHA.establecimiento,
      descripcion: 'Sala de máquinas, cardio y clases todos los días.',
      telefono: '+56912345678', whatsapp: '+56987654321', sitioWeb: 'https://www.gimnasiodemo.cl',
      instagram: 'gimnasio_demo', facebook: 'gimnasiodemo', tiktok: 'gimnasio.demo',
      horario: HORARIO, horarioNota: 'Festivos de 9:00 a 14:00',
      servicios: ['musculacion', 'piscina', 'accesible'],
      planes: [{ nombre: 'Mensual', precio: 25000, detalle: 'Sala y clases' }, { nombre: 'Pase diario', precio: 5000, detalle: null }],
      portadaUrl: '/api/establecimientos/fotos/41',
      fotos: [{ id: 41, url: '/api/establecimientos/fotos/41' }, { id: 42, url: '/api/establecimientos/fotos/42' }],
    },
  };
  const CON_PROFESIONALES = {
    establecimiento: {
      ...FICHA.establecimiento, totalProfesionales: 2,
      profesionales: [
        { id: 8, nombre: 'Ana Demo', especialidad: 'Entrenamiento personal', modalidad: 'presencial', verificado: true },
        { id: 9, nombre: 'Luis Prueba', especialidad: 'Kinesiología', modalidad: 'ambas', verificado: false },
      ],
    },
  };

  test('muestra la ficha completa: portada, horario de hoy, accesos de contacto, servicios, planes, redes y ubicación', async () => {
    fijarHora();
    simular({ ficha: () => [200, COMPLETA] });
    renderizarApp('/gimnasios/3');
    expect(await screen.findByRole('heading', { level: 1, name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Portada de Gimnasio Demo' })).toHaveAttribute('src', '/api/establecimientos/fotos/41');
    expect(screen.getAllByText(/Abierto · cierra a las 22:00/).length).toBeGreaterThan(0);

    const acciones = screen.getByRole('navigation', { name: 'Contactar a Gimnasio Demo' });
    expect(within(acciones).getByRole('link', { name: /Llamar/ })).toHaveAttribute('href', 'tel:+56912345678');
    expect(within(acciones).getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/56987654321');
    expect(within(acciones).getByRole('link', { name: /Sitio web/ })).toHaveAttribute('href', 'https://www.gimnasiodemo.cl');
    // Un solo «Cómo llegar», que traza la ruta en el mapa de la ficha (revisión del PO del 01-12-2026).
    expect(within(acciones).getByRole('button', { name: 'Cómo llegar' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cómo llegar' })).toHaveLength(1);
    expect(screen.queryByRole('link', { name: /Cómo llegar/ })).not.toBeInTheDocument();

    expect(screen.getByText('Sala de máquinas, cardio y clases todos los días.')).toBeInTheDocument();
    const servicios = screen.getByRole('list', { name: 'Servicios y comodidades de Gimnasio Demo' });
    expect(within(servicios).getAllByRole('listitem').map((item) => item.textContent.trim())).toEqual(['Máquinas y pesas', 'Piscina', 'Acceso para silla de ruedas']);

    const planes = screen.getByRole('heading', { name: 'Planes y precios' }).closest('section');
    expect(within(planes).getByText('Mensual')).toBeInTheDocument();
    expect(within(planes).getByText('Sala y clases')).toBeInTheDocument();
    expect(within(planes).getByText('$25.000')).toBeInTheDocument();
    expect(within(planes).getByText(/Precios de referencia/)).toBeInTheDocument();

    // El horario de la semana marca el día de hoy (lunes) y muestra los días cerrados.
    const horario = screen.getByRole('table', { name: 'Horario de Gimnasio Demo por día' });
    const hoy = within(horario).getByRole('row', { current: 'date' });
    expect(within(hoy).getByRole('rowheader')).toHaveTextContent('Lunes · hoy');
    expect(within(hoy).getByRole('cell')).toHaveTextContent('06:00 a 22:00');
    expect(within(within(horario).getByRole('rowheader', { name: 'Domingo' }).closest('tr')).getByRole('cell')).toHaveTextContent('Cerrado');
    expect(screen.getByText('Festivos de 9:00 a 14:00')).toBeInTheDocument();

    const contacto = screen.getByRole('heading', { name: 'Contacto y redes' }).closest('section');
    expect(within(contacto).getByRole('link', { name: /@gimnasio_demo/ })).toHaveAttribute('href', 'https://www.instagram.com/gimnasio_demo/');
    expect(within(contacto).getByRole('link', { name: /^gimnasiodemo/ })).toHaveAttribute('href', 'https://www.facebook.com/gimnasiodemo');
    expect(within(contacto).getByRole('link', { name: /@gimnasio\.demo/ })).toHaveAttribute('href', 'https://www.tiktok.com/@gimnasio.demo');
    expect(within(contacto).getByRole('link', { name: /www\.gimnasiodemo\.cl/ })).toHaveAttribute('target', '_blank');

    expect(screen.getByRole('region', { name: 'Ubicación de Gimnasio Demo en el mapa' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Ver en Google Maps/ }))
      .toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=Gimnasio%20Demo%2C%20Av.%20Irarr%C3%A1zaval%201000%2C%20%C3%91u%C3%B1oa');
    // Sin profesionales asociados la sección no aparece (decisión del 30-11-2026).
    expect(screen.queryByRole('heading', { name: 'Profesionales que atienden aquí' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a gimnasios' })).toHaveAttribute('href', '/gimnasios');
  });

  test('las fotos se abren en un visor con anterior y siguiente, también con las flechas del teclado', async () => {
    simular({ ficha: () => [200, COMPLETA] });
    renderizarApp('/gimnasios/3');
    await userEvent.click(await screen.findByRole('button', { name: 'Ver la foto 1 de 2 de Gimnasio Demo' }));
    const visor = screen.getByRole('dialog', { name: 'Foto 1 de 2' });
    expect(within(visor).getByRole('img', { name: 'Foto 1 de Gimnasio Demo' })).toHaveAttribute('src', '/api/establecimientos/fotos/41');
    await userEvent.click(within(visor).getByRole('button', { name: /Siguiente/ }));
    expect(screen.getByRole('dialog', { name: 'Foto 2 de 2' })).toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('dialog', { name: 'Foto 1 de 2' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('sin datos de la ficha no inventa nada y ofrece ver sus reseñas y fotos en Google Maps', async () => {
    simular({ ficha: () => [200, FICHA] });
    renderizarApp('/gimnasios/3');
    expect(await screen.findByRole('heading', { level: 1, name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(screen.getByText('Gimnasio', { selector: '.ficha-establecimiento__categoria' })).toBeInTheDocument();
    // Revisión del PO del 01-12-2026: el horario y el contacto siempre están y dicen que falta el dato.
    expect(screen.getByText(/todavía no informa su horario\. Te recomendamos llamar o escribirle/)).toBeInTheDocument();
    expect(screen.getByText(/Sin teléfono ni redes informados/)).toBeInTheDocument();
    expect(screen.getByText(/todavía no informa sus servicios, planes ni fotos/)).toBeInTheDocument();
    expect(screen.getByText('Sin calificación informada.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Ver en Google Maps/ })).toBeInTheDocument();
    for (const titulo of ['Servicios y comodidades', 'Planes y precios', 'Fotos', 'Sobre el gimnasio', 'Profesionales cerca de este gimnasio']) {
      expect(screen.queryByRole('heading', { name: titulo })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('link', { name: /Llamar/ })).not.toBeInTheDocument();
    // «Cómo llegar» siempre está: la ubicación es obligatoria.
    expect(within(screen.getByRole('navigation', { name: 'Contactar a Gimnasio Demo' })).getByRole('button', { name: 'Cómo llegar' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Portada/ })).not.toBeInTheDocument();
  });

  // Revisión del PO del 01-12-2026: la columna principal tiene el resumen con la calificación en Google y cómo está hoy,
  // y al final los profesionales de FitSearch más cercanos al gimnasio.
  test('muestra la calificación en Google, el tipo de lugar, cómo está hoy y los profesionales cercanos', async () => {
    fijarHora();
    const fetch = simular({
      ficha: () => [200, { establecimiento: {
        ...COMPLETA.establecimiento, tipo: 'Centro deportivo', calificacionGoogle: 4.6, resenasGoogle: 68, googleRevisado: '2026-12-01',
      } }],
      profesionales: listado([fichaProfesional({ id: 12, nombre: 'Marta Cerca', especialidad: 'Entrenamiento personal', distanciaKm: 1.2 })]),
    });
    renderizarApp('/gimnasios/3');
    expect(await screen.findByRole('heading', { level: 1, name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(screen.getByText('Centro deportivo', { selector: '.ficha-establecimiento__categoria' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Calificación en Google: 4,6 de 5, 68 reseñas' })).toBeInTheDocument();
    const resumen = screen.getByRole('region', { name: 'Resumen de Gimnasio Demo' });
    expect(within(resumen).getByText('4,6')).toBeInTheDocument();
    expect(within(resumen).getByText('68 reseñas en Google')).toBeInTheDocument();
    expect(within(resumen).getByText(/06:00 a 22:00/)).toHaveTextContent('06:00 a 22:00 · abierto ahora');
    expect(within(resumen).getByRole('link', { name: /Leer sus reseñas en Google Maps/ })).toHaveAttribute('target', '_blank');
    expect(within(resumen).getByText(/Datos de Google revisados el/)).toBeInTheDocument();

    const cerca = (await screen.findByRole('heading', { name: 'Profesionales cerca de este gimnasio' })).closest('section');
    expect(within(cerca).getByRole('link', { name: /Marta Cerca/ })).toHaveAttribute('href', '/profesionales/12');
    expect(within(cerca).getByText(/Entrenamiento personal · a 1,2 km/)).toBeInTheDocument();
    // Se buscan con las coordenadas del gimnasio, a menos de 10 km.
    expect(parametrosDe(llamadasA(fetch, '/api/profesionales?').at(-1)[0])).toMatchObject({ orden: 'cercania', distanciaKm: '10', lat: '-33.454', lng: '-70.598' });
  });

  // Revisión del PO del 01-12-2026: reseñas de FitSearch como las de los profesionales, y acceso a las de Google.
  test('las personas califican el gimnasio como a un profesional y pueden ir a ver las reseñas de Google', async () => {
    const vacio = { promedio: null, total: 0, distribucion: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } };
    const cuerpos = [];
    simularApi({
      '/api/profesionales': listado([]),
      '/api/establecimientos': (url, { method = 'GET', body } = {}) => {
        if (url.includes('/resenas')) {
          if (method === 'PUT') {
            cuerpos.push(JSON.parse(body));
            return [201, { resena: { id: 9, autor: 'Ana P.', puntaje: 5, comentario: 'Muy buenas máquinas y buen ambiente.', verificada: false, fecha: '2026-12-01T12:00:00.000Z', propia: true },
              resumenResenas: { promedio: 5, total: 1, distribucion: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 } } }];
          }
          return [200, { resenas: [], pagina: 1, total: 0, totalPaginas: 0 }];
        }
        return [200, { establecimiento: { ...COMPLETA.establecimiento, calificacionGoogle: 4.6, resenasGoogle: 68 }, resumenResenas: vacio, miResena: null, puedeResenar: true }];
      },
    });
    renderizarApp('/gimnasios/3');
    const resenas = (await screen.findByRole('heading', { name: 'Calificaciones y reseñas' })).closest('section');
    expect(await within(resenas).findByText('Este gimnasio aún no tiene reseñas en FitSearch')).toBeInTheDocument();
    expect(within(resenas).getByText(/En Google tiene/)).toHaveTextContent('En Google tiene 4,6 estrellas con 68 reseñas.');
    expect(within(resenas).getByRole('link', { name: /Ver las reseñas en Google/ }))
      .toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=Gimnasio%20Demo%2C%20Av.%20Irarr%C3%A1zaval%201000%2C%20%C3%91u%C3%B1oa');

    await userEvent.click(within(resenas).getByRole('radio', { name: /5 estrellas/ }));
    await userEvent.type(within(resenas).getByRole('textbox'), 'Muy buenas máquinas y buen ambiente.');
    await userEvent.click(within(resenas).getByRole('button', { name: /Publicar/ }));
    expect(await screen.findByText('¡Gracias! Tu reseña fue publicada.')).toBeInTheDocument();
    expect(cuerpos).toEqual([{ puntaje: 5, comentario: 'Muy buenas máquinas y buen ambiente.' }]);
    expect(within(resenas).getByText('Tu reseña', { selector: '.resena__etiqueta' })).toBeInTheDocument();
  });

  test('con profesionales de FitSearch asociados, los muestra al final con su enlace', async () => {
    simular({ ficha: () => [200, CON_PROFESIONALES] });
    renderizarApp('/gimnasios/3');
    const asociados = (await screen.findByRole('heading', { name: 'Profesionales que atienden aquí' })).closest('section');
    const ana = within(asociados).getByRole('link', { name: /Ana Demo/ });
    expect(ana).toHaveAttribute('href', '/profesionales/8');
    expect(within(ana).getByText('Verificado')).toBeInTheDocument();
    expect(within(within(asociados).getByRole('link', { name: /Luis Prueba/ })).queryByText('Verificado')).not.toBeInTheDocument();
  });

  // Gimnasios de San Antonio (11-11-2026): los que tienen Instagram lo muestran en su tarjeta y en su ficha.
  test('el Instagram del gimnasio aparece en la tarjeta y abre su perfil en otra pestaña', async () => {
    simular({
      listado: () => pagina([establecimiento({ id: 7, nombre: 'Gimnasio Pacific San Antonio', comuna: 'San Antonio', direccion: 'Centenario 396', instagram: 'pacific_sanantonio' }), GIMNASIOS[1]]),
    });
    renderizarApp('/gimnasios');
    const pacific = (await screen.findByRole('heading', { name: 'Gimnasio Pacific San Antonio' })).closest('article');
    const enlace = within(pacific).getByRole('link', { name: 'Instagram de Gimnasio Pacific San Antonio: @pacific_sanantonio (se abre en otra pestaña)' });
    expect(enlace).toHaveAttribute('href', 'https://www.instagram.com/pacific_sanantonio/');
    expect(enlace).toHaveAttribute('target', '_blank');
    expect(enlace).toHaveAttribute('rel', 'noopener noreferrer');
    // Sin cuenta de Instagram no se muestra el enlace.
    expect(within(screen.getByRole('heading', { name: 'Box Funcional' }).closest('article')).queryByRole('link', { name: /Instagram/ })).not.toBeInTheDocument();
  });

  test('un gimnasio que no existe o se desactivó muestra un aviso con el camino de vuelta', async () => {
    simular({ ficha: () => [404, { error: 'No encontramos ese gimnasio' }] });
    renderizarApp('/gimnasios/99');
    expect(await screen.findByRole('heading', { name: 'No encontramos este gimnasio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver gimnasios' })).toHaveAttribute('href', '/gimnasios');
  });

  test('desde la lista filtrada, «Volver» regresa a la misma búsqueda', async () => {
    simular({ ficha: () => [200, FICHA] });
    renderizarApp('/gimnasios?comuna=%C3%91u%C3%B1oa');
    await userEvent.click(await screen.findByRole('link', { name: 'Gimnasio Demo' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a gimnasios' })).toHaveAttribute('href', '/gimnasios?comuna=%C3%91u%C3%B1oa');
  });

  // Revisión del PR #47: el recorrido lista → gimnasio → profesional → «Volver» → gimnasio → «Volver».
  test('desde la ficha de un gimnasio, el profesional vuelve al gimnasio y este a la búsqueda filtrada', async () => {
    simularApi({
      '/api/establecimientos/filtros': { comunas: ['Ñuñoa'] },
      '/api/establecimientos': (url) => [200, /^\/api\/establecimientos\/\d+/.test(url) ? CON_PROFESIONALES : pagina(GIMNASIOS)],
      '/api/profesionales/8/resenas': { resenas: [], pagina: 1, total: 0, totalPaginas: 0 },
      '/api/profesionales/8': {
        profesional: fichaProfesional({ id: 8, nombre: 'Ana Demo', especialidad: 'Entrenamiento personal' }),
        resumenResenas: { promedio: null, total: 0, distribucion: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } }, miResena: null, puedeResenar: true,
      },
    });
    renderizarApp('/gimnasios?comuna=%C3%91u%C3%B1oa');
    await userEvent.click(await screen.findByRole('link', { name: 'Gimnasio Demo' }));
    await userEvent.click(await screen.findByRole('link', { name: /Ana Demo/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Ana Demo' })).toBeInTheDocument();

    const volverAlGimnasio = screen.getByRole('link', { name: 'Volver a Gimnasio Demo' });
    expect(volverAlGimnasio).toHaveAttribute('href', '/gimnasios/3');
    await userEvent.click(volverAlGimnasio);
    expect(await screen.findByRole('heading', { level: 1, name: 'Gimnasio Demo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a gimnasios' })).toHaveAttribute('href', '/gimnasios?comuna=%C3%91u%C3%B1oa');
  });
});

// Revisión del PO del 01-12-2026: gimnasios reales de Google Maps con su calificación, y el orden «Mejor evaluados».
describe('calificación en Google', () => {
  test('la tarjeta muestra la calificación y el tipo de lugar, y «Mejor evaluados» ordena por ella', async () => {
    const fetch = simular({
      listado: () => pagina([
        establecimiento({ id: 7, nombre: 'Mambo Fitness Center', tipo: 'Gimnasio', calificacionGoogle: 4.7, resenasGoogle: 51 }),
        establecimiento({ id: 8, nombre: 'Gimnasio Nuevo', tipo: 'Centro deportivo', calificacionGoogle: null, resenasGoogle: 0 }),
      ]),
    });
    renderizarApp('/gimnasios');
    const mambo = (await screen.findByRole('heading', { name: 'Mambo Fitness Center' })).closest('article');
    expect(within(mambo).getByRole('img', { name: 'Calificación en Google: 4,7 de 5, 51 reseñas' })).toBeInTheDocument();
    expect(within(mambo).getByText('Gimnasio')).toBeInTheDocument();
    const nuevo = screen.getByRole('heading', { name: 'Gimnasio Nuevo' }).closest('article');
    expect(within(nuevo).getByText('Sin reseñas en Google')).toBeInTheDocument();
    expect(within(nuevo).getByText('Centro deportivo')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'Mejor calificados');
    await esperarConsulta(fetch, { orden: 'calificacion' });
  });
});
