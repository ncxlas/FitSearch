// Contenido del administrador (FS-HU-30): especialidades, alimentos y gimnasios (los establecimientos; solo gimnasios y
// con ficha completa desde el 30-11-2026, SC-50).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { llamadasA, renderizarApp, SESION, simularApi } from '../../tests/utilidades.jsx';

// En jsdom no hay lienzo para achicar fotos: se simula la copia achicada que el navegador subiría.
const { FOTO_ACHICADA } = vi.hoisted(() => ({ FOTO_ACHICADA: new Blob(['achicada'], { type: 'image/jpeg' }) }));
vi.mock('./fichaGimnasio.js', async (importar) => ({ ...(await importar()), prepararFotoGimnasio: vi.fn(async () => FOTO_ACHICADA) }));

const pagina = (resultados) => ({ resultados, total: resultados.length, pagina: 1, totalPaginas: 1 });
const KINE = { id: 2, nombre: 'Kinesiología', activo: true, enUso: 3 };
const YOGA = { id: 9, nombre: 'Yoga terapéutico', activo: true, enUso: 0 };
const ARROZ = { id: 17, nombre: 'Arroz blanco cocido', sinonimos: 'arroz', calorias: 130, proteinasG: 2.7, carbohidratosG: 28.2, grasasG: 0.3, activo: false, enUso: 12 };
const RUTA = '/api/administrador/contenido';
const metodoDe = (llamada) => llamada[1].method ?? 'GET';
const cuerpoDe = (llamada) => JSON.parse(llamada[1].body);

beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify({ ...SESION, usuario: { ...SESION.usuario, rol: 'administrador' } })));

test('el menú del administrador lleva a Contenido y lista cada catálogo con su uso y su estado', async () => {
  const fetch = simularApi({
    [`${RUTA}/especialidades`]: pagina([KINE, YOGA]),
    [`${RUTA}/alimentos`]: pagina([ARROZ]),
  });
  renderizarApp('/admin/dashboard');
  await userEvent.click(screen.getByRole('link', { name: 'Contenido' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Contenido' })).toBeInTheDocument();

  const lista = await screen.findByRole('list', { name: 'Especialidades' });
  const kine = within(lista).getByRole('heading', { name: 'Kinesiología' }).closest('li');
  expect(kine).toHaveTextContent('La usan las fichas de 3 profesionales');
  expect(kine).toHaveTextContent('Activa');
  expect(within(lista).getByRole('heading', { name: 'Yoga terapéutico' }).closest('li')).toHaveTextContent('Sin uso todavía');

  await userEvent.click(screen.getByRole('button', { name: 'Alimentos' }));
  const arroz = (await screen.findByRole('heading', { name: 'Arroz blanco cocido' })).closest('li');
  expect(arroz).toHaveTextContent('130 kcal · 2,7 g de proteínas · 28,2 g de carbohidratos · 0,3 g de grasas, por 100 g');
  expect(arroz).toHaveTextContent('Aparece en 12 registros de comidas');
  expect(arroz).toHaveTextContent('Inactivo');
  expect(within(arroz).getByRole('button', { name: 'Reactivar Arroz blanco cocido' })).toBeInTheDocument();
  expect(llamadasA(fetch, `${RUTA}/alimentos?`)).toHaveLength(1);
});

describe('agregar y editar', () => {
  test('agrega una especialidad y muestra en su campo el error que devuelve la API', async () => {
    let intento = 0;
    const fetch = simularApi({
      [`${RUTA}/especialidades`]: (url, { method }) => {
        if (method !== 'POST') return [200, pagina([KINE])];
        intento += 1;
        return intento === 1
          ? [409, { error: 'Ya existe una especialidad con ese nombre', detalles: { nombre: 'Ya existe una especialidad con ese nombre' } }]
          : [201, { elemento: YOGA }];
      },
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: /Agregar especialidad/ }));
    const formulario = screen.getByRole('form', { name: 'Agregar especialidad' });
    await userEvent.type(within(formulario).getByLabelText('Nombre'), 'Kinesiologia');
    await userEvent.click(within(formulario).getByRole('button', { name: 'Guardar' }));
    expect(await within(formulario).findByText('Ya existe una especialidad con ese nombre', { selector: 'small' })).toBeInTheDocument();
    expect(within(formulario).getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true');

    await userEvent.clear(within(formulario).getByLabelText('Nombre'));
    await userEvent.type(within(formulario).getByLabelText('Nombre'), 'Yoga terapéutico');
    await userEvent.click(within(formulario).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('«Yoga terapéutico» quedó agregada.')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Agregar especialidad' })).not.toBeInTheDocument();
    const envios = fetch.mock.calls.filter((llamada) => metodoDe(llamada) === 'POST');
    expect(cuerpoDe(envios.at(-1))).toEqual({ nombre: 'Yoga terapéutico' });
  });

  test('edita un alimento: los decimales con coma se envían como número', async () => {
    const fetch = simularApi({
      [`${RUTA}/alimentos`]: pagina([{ ...ARROZ, activo: true }]),
      [`${RUTA}/alimentos/17`]: (url, { method }) => [200, { elemento: { ...ARROZ, calorias: 131, activo: true, method } }],
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Alimentos' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Arroz blanco cocido' }));
    const formulario = screen.getByRole('form', { name: 'Editar alimento' });
    expect(within(formulario).getByLabelText('Proteínas (g por 100 g)')).toHaveValue('2,7');
    await userEvent.clear(within(formulario).getByLabelText('Calorías (kcal por 100 g)'));
    await userEvent.type(within(formulario).getByLabelText('Calorías (kcal por 100 g)'), '130,5');
    await userEvent.click(within(formulario).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('«Arroz blanco cocido» quedó actualizado.')).toBeInTheDocument();
    const envio = fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'PUT');
    expect(envio[0]).toBe(`${RUTA}/alimentos/17`);
    expect(cuerpoDe(envio)).toEqual({ nombre: 'Arroz blanco cocido', sinonimos: 'arroz', calorias: 130.5, proteinasG: 2.7, carbohidratosG: 28.2, grasasG: 0.3 });
  });

  // Desde el 30-11-2026 (SC-50) el catálogo es de gimnasios: sin categoría y con la ficha completa.
  test('un gimnasio busca su ubicación con la comuna y la dirección y la guarda, sin categoría', async () => {
    const fetch = simularApi({
      [`${RUTA}/establecimientos/ubicacion`]: { lat: -33.4569, lng: -70.5976, precision: 'exacta', encontrada: 'Avenida Irarrázaval 3000, Ñuñoa' },
      [`${RUTA}/establecimientos`]: (url, { method }) => (method === 'POST'
        ? [201, { elemento: { id: 3, ...JSON.parse(fetch.mock.calls.at(-1)[1].body), fotos: [], activo: true, enUso: 0 } }]
        : [200, pagina([])]),
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Gimnasios' }));
    expect(await screen.findByText('No hay gimnasios para estos filtros.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Agregar gimnasio/ }));
    const formulario = screen.getByRole('form', { name: 'Agregar gimnasio' });
    expect(within(formulario).queryByLabelText('Categoría')).not.toBeInTheDocument();
    // Las fotos se suben cuando el gimnasio ya existe.
    expect(within(formulario).getByText('Guarda el gimnasio para subir sus fotos.')).toBeInTheDocument();
    await userEvent.type(within(formulario).getByLabelText('Nombre'), 'Gimnasio Demo Ñuñoa');
    await userEvent.type(within(formulario).getByLabelText('Comuna'), 'Ñuñoa');
    await userEvent.type(within(formulario).getByLabelText('Dirección'), 'Av. Irarrázaval 3000');
    await userEvent.click(within(formulario).getByRole('button', { name: /Buscar la ubicación/ }));
    expect(await within(formulario).findByText('Encontramos Avenida Irarrázaval 3000, Ñuñoa.')).toBeInTheDocument();
    expect(within(formulario).getByLabelText('Latitud')).toHaveValue('-33,4569');
    expect(new URL(llamadasA(fetch, `${RUTA}/establecimientos/ubicacion`)[0][0], 'http://localhost').searchParams.get('direccion')).toBe('Av. Irarrázaval 3000');
    await userEvent.click(within(formulario).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('«Gimnasio Demo Ñuñoa» quedó agregado.')).toBeInTheDocument();
    expect(cuerpoDe(fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'POST'))).toEqual({
      nombre: 'Gimnasio Demo Ñuñoa', comuna: 'Ñuñoa', direccion: 'Av. Irarrázaval 3000', ubicacionLat: -33.4569, ubicacionLng: -70.5976,
      descripcion: '', telefono: '', whatsapp: '', sitioWeb: '', instagram: '', facebook: '', tiktok: '',
      horario: null, horarioNota: '', servicios: [], planes: [],
    });
  });

  test('la ficha del gimnasio guarda el contacto, el horario por día, los servicios y los planes', async () => {
    const PACIFIC = {
      id: 5, nombre: 'Gimnasio Pacific', comuna: 'San Antonio', direccion: 'Centenario 396', ubicacionLat: -33.577, ubicacionLng: -71.604,
      instagram: 'pacific_sanantonio', descripcion: null, telefono: null, whatsapp: null, sitioWeb: null, facebook: null, tiktok: null,
      horario: null, horarioNota: null, servicios: [], planes: [], fotos: [], activo: true, enUso: 0,
    };
    const fetch = simularApi({
      [`${RUTA}/establecimientos`]: (url, { method }) => (method === 'PUT'
        ? [200, { elemento: { ...PACIFIC, ...JSON.parse(fetch.mock.calls.at(-1)[1].body) } }]
        : [200, pagina([PACIFIC])]),
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Gimnasios' }));
    const fila = (await screen.findByRole('heading', { name: 'Gimnasio Pacific' })).closest('li');
    expect(fila).toHaveTextContent('San Antonio · Centenario 396 · sin horario · sin fotos');
    await userEvent.click(within(fila).getByRole('button', { name: 'Editar Gimnasio Pacific' }));
    const formulario = screen.getByRole('form', { name: 'Editar gimnasio' });

    await userEvent.type(within(formulario).getByLabelText('Teléfono (opcional)'), '9 1234 5678');
    await userEvent.type(within(formulario).getByLabelText('Sitio web (opcional)'), 'www.pacific.cl');
    // El horario se informa a propósito: parte con uno típico que se revisa día por día.
    await userEvent.click(within(formulario).getByRole('checkbox', { name: 'Informar el horario del gimnasio' }));
    const viernes = within(formulario).getByRole('group', { name: 'Viernes' });
    await userEvent.clear(within(viernes).getByLabelText('Viernes: cierra'));
    await userEvent.type(within(viernes).getByLabelText('Viernes: cierra'), '01:00');
    await userEvent.selectOptions(within(formulario).getByLabelText('Sábado: abierto, 24 horas o cerrado'), '24h');
    await userEvent.type(within(formulario).getByLabelText('Nota del horario (opcional)'), 'Festivos cerrado');
    await userEvent.click(within(formulario).getByRole('checkbox', { name: 'Piscina' }));
    await userEvent.click(within(formulario).getByRole('checkbox', { name: 'Máquinas y pesas' }));
    await userEvent.click(within(formulario).getByRole('button', { name: 'Agregar un plan' }));
    await userEvent.type(within(formulario).getByLabelText('Plan 1: nombre'), 'Mensual');
    await userEvent.type(within(formulario).getByLabelText('Plan 1: precio en pesos'), '25.000');
    await userEvent.click(within(formulario).getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('«Gimnasio Pacific» quedó actualizado.')).toBeInTheDocument();
    const envio = fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'PUT');
    expect(envio[0]).toBe(`${RUTA}/establecimientos/5`);
    expect(cuerpoDe(envio)).toMatchObject({
      telefono: '9 1234 5678', sitioWeb: 'www.pacific.cl', instagram: 'pacific_sanantonio',
      horario: {
        lun: { abre: '07:00', cierra: '22:00' }, mar: { abre: '07:00', cierra: '22:00' }, mie: { abre: '07:00', cierra: '22:00' },
        jue: { abre: '07:00', cierra: '22:00' }, vie: { abre: '07:00', cierra: '01:00' }, sab: { todoElDia: true }, dom: null,
      },
      horarioNota: 'Festivos cerrado',
      servicios: ['piscina', 'musculacion'],
      planes: [{ nombre: 'Mensual', precio: 25000, detalle: null }],
    });
  }, 15000); // Escribe muchos campos: con toda la suite en paralelo puede pasar de los 5 s por defecto.

  test('un error de la API en el horario o los planes se muestra en su sección', async () => {
    const PACIFIC = { id: 5, nombre: 'Gimnasio Pacific', comuna: 'San Antonio', direccion: 'Centenario 396', ubicacionLat: -33.577, ubicacionLng: -71.604, servicios: [], planes: [], fotos: [], activo: true, enUso: 0 };
    simularApi({
      [`${RUTA}/establecimientos`]: (url, { method }) => (method === 'PUT'
        ? [400, { error: 'Revisa los datos', detalles: { planes: 'Escribe el precio del plan 1 en pesos, sin puntos ni decimales (hasta 2.000.000)' } }]
        : [200, pagina([PACIFIC])]),
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Gimnasios' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Gimnasio Pacific' }));
    const formulario = screen.getByRole('form', { name: 'Editar gimnasio' });
    await userEvent.click(within(formulario).getByRole('button', { name: 'Agregar un plan' }));
    await userEvent.type(within(formulario).getByLabelText('Plan 1: nombre'), 'Mensual');
    await userEvent.click(within(formulario).getByRole('button', { name: 'Guardar' }));
    const planes = within(formulario).getByRole('group', { name: 'Planes y precios' });
    expect(await within(planes).findByText('Escribe el precio del plan 1 en pesos, sin puntos ni decimales (hasta 2.000.000)')).toBeInTheDocument();
  });

  test('las fotos del gimnasio se suben achicadas, se elige la portada y se quitan', async () => {
    const PACIFIC = {
      id: 5, nombre: 'Gimnasio Pacific', comuna: 'San Antonio', direccion: 'Centenario 396', ubicacionLat: -33.577, ubicacionLng: -71.604,
      servicios: [], planes: [], fotos: [{ id: 41, url: '/api/establecimientos/fotos/41' }], activo: true, enUso: 0,
    };
    const DOS = [{ id: 41, url: '/api/establecimientos/fotos/41' }, { id: 42, url: '/api/establecimientos/fotos/42' }];
    const fetch = simularApi({
      [`${RUTA}/establecimientos`]: pagina([PACIFIC]),
      [`${RUTA}/establecimientos/5/fotos`]: (url, { method }) => {
        if (method === 'POST') return [201, { fotos: DOS }];
        if (method === 'PUT') return [200, { fotos: [DOS[1], DOS[0]] }];
        return [200, { fotos: [DOS[1]] }];
      },
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Gimnasios' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Gimnasio Pacific' }));
    const fotos = within(screen.getByRole('form', { name: 'Editar gimnasio' })).getByRole('group', { name: 'Fotos (1 de 6)' });
    expect(within(fotos).getByRole('img', { name: 'Foto 1 (portada)' })).toHaveAttribute('src', '/api/establecimientos/fotos/41');

    await userEvent.upload(within(fotos).getByLabelText(/Subir fotos/), new File(['foto'], 'sala.jpg', { type: 'image/jpeg' }));
    expect(await within(fotos).findByText('Foto agregada.')).toBeInTheDocument();
    const subida = fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'POST');
    expect(subida[0]).toBe(`${RUTA}/establecimientos/5/fotos`);
    // Lo que se sube es la copia achicada en el navegador, como la imagen misma.
    expect(subida[1].body).toBe(FOTO_ACHICADA);
    expect(subida[1].headers['Content-Type']).toBe('application/octet-stream');

    const grupo = screen.getByRole('group', { name: 'Fotos (2 de 6)' });
    await userEvent.click(within(grupo).getByRole('button', { name: 'Usar de portada' }));
    expect(await within(grupo).findByText('Portada actualizada.')).toBeInTheDocument();
    expect(cuerpoDe(fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'PUT'))).toEqual({ ids: [42, 41] });
    expect(within(grupo).getByRole('img', { name: 'Foto 1 (portada)' })).toHaveAttribute('src', '/api/establecimientos/fotos/42');

    await userEvent.click(within(grupo).getByRole('button', { name: 'Quitar la foto 2' }));
    expect(await screen.findByText('Foto quitada.')).toBeInTheDocument();
    expect(fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'DELETE')[0]).toBe(`${RUTA}/establecimientos/5/fotos/41`);
    expect(screen.getByRole('group', { name: 'Fotos (1 de 6)' })).toBeInTheDocument();
  });
});

describe('desactivar y eliminar', () => {
  test('lo que está en uso no se elimina: ofrece desactivarlo y no llama a DELETE', async () => {
    const fetch = simularApi({
      [`${RUTA}/especialidades`]: pagina([KINE]),
      [`${RUTA}/especialidades/2/estado`]: { elemento: { ...KINE, activo: false } },
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar Kinesiología' }));
    expect(screen.getByRole('heading', { name: 'No se puede eliminar «Kinesiología»' })).toBeInTheDocument();
    expect(screen.getByText(/La usan las fichas de 3 profesionales\. Si la eliminas se perdería ese historial\. Puedes desactivarla/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar especialidad' }));
    expect(await screen.findByText('«Kinesiología» quedó inactiva.')).toBeInTheDocument();
    const cambio = fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'PATCH');
    expect(cambio[0]).toBe(`${RUTA}/especialidades/2/estado`);
    expect(cuerpoDe(cambio)).toEqual({ activo: false });
    expect(fetch.mock.calls.some((llamada) => metodoDe(llamada) === 'DELETE')).toBe(false);
  });

  test('lo que nadie usa se elimina después de confirmar', async () => {
    const fetch = simularApi({
      [`${RUTA}/especialidades`]: pagina([YOGA]),
      [`${RUTA}/especialidades/9`]: () => [204],
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar Yoga terapéutico' }));
    expect(screen.getByText('Nadie la usa todavía. Esta acción no se puede deshacer.')).toBeInTheDocument();
    expect(fetch.mock.calls.some((llamada) => metodoDe(llamada) === 'DELETE')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
    expect(await screen.findByText('«Yoga terapéutico» se eliminó.')).toBeInTheDocument();
    expect(fetch.mock.calls.find((llamada) => metodoDe(llamada) === 'DELETE')[0]).toBe(`${RUTA}/especialidades/9`);
  });

  test('si la API responde que ahora está en uso, muestra su motivo y ofrece desactivarlo', async () => {
    simularApi({
      [`${RUTA}/especialidades`]: pagina([YOGA]),
      [`${RUTA}/especialidades/9`]: () => [409, { error: 'No se puede eliminar «Yoga terapéutico»: la usa la ficha de 1 profesional. Puedes desactivarla para que no aparezca en fichas nuevas.', detalles: { enUso: 1 } }],
    });
    renderizarApp('/admin/contenido');
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar Yoga terapéutico' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
    expect(await screen.findByText(/la usa la ficha de 1 profesional/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desactivar especialidad' })).toBeInTheDocument();
  });
});
