// «Mis documentos» (SC-49, feedback de usuaria del 27-11-2026): agrupados por quién los entregó, filtro por tipo, subir uno
// propio, recuadro en el Inicio y documentos por el chat que quien los recibe guarda con un botón.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { llamadasA, renderizarApp, respuestaPerfil, SESION, simularApi } from '../../tests/utilidades.jsx';

const doc = (sobrescribir) => ({
  id: 1, tipo: 'receta', tipoEtiqueta: 'Receta', titulo: 'Receta de vitamina D', emisor: 'Camila Rojas · Nutrición',
  profesional: { id: 3, nombre: 'Camila Rojas', especialidad: 'Nutrición' }, fechaDocumento: '2026-11-20', nota: null, origen: 'chat',
  nombreArchivo: 'receta.pdf', mime: 'application/pdf', tamano: 2048, fechaCreacion: '2026-11-21T12:00:00.000Z', ...sobrescribir,
});
const DOCUMENTOS = [
  doc(),
  doc({ id: 2, tipo: 'licencia', tipoEtiqueta: 'Licencia médica', titulo: 'Licencia 3 días', emisor: 'Clínica Central', profesional: null, origen: 'propio' }),
  doc({ id: 3, tipo: 'examen', tipoEtiqueta: 'Examen o resultado', titulo: 'Hemograma' }),
];
const PROFESIONALES = [{ id: 3, nombre: 'Camila Rojas', especialidad: 'Nutrición' }];

beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION)));

// Revisión del PO del 28-11-2026: los documentos de cada profesional están en su ficha del historial de Mis citas y
// «Otros documentos» guarda los de otros profesionales o instituciones. El menú ya no tiene «Mis documentos».
describe('Otros documentos', () => {
  test('muestra solo los que no son de un profesional de FitSearch, agrupados por quién los entregó, y busca por nombre', async () => {
    simularApi({ '/api/documentos': { documentos: [...DOCUMENTOS, doc({ id: 4, tipo: 'examen', tipoEtiqueta: 'Examen o resultado', titulo: 'Rayos X', emisor: 'Clínica Central', profesional: null, origen: 'propio' })], profesionales: PROFESIONALES } });
    renderizarApp('/citas/otros-documentos');
    expect(await screen.findByRole('heading', { level: 1, name: 'Otros documentos' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Documentos de Camila Rojas' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Documentos de Clínica Central' })).getAllByRole('article')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Examen o resultado' }));
    expect(screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent)).toEqual(['Rayos X']);
    await userEvent.click(screen.getByRole('button', { name: 'Todos' }));
    await userEvent.type(screen.getByLabelText('Buscar documentos'), 'licen');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Volver al historial/ })).toHaveAttribute('href', '/citas?grupo=historial');
  });

  test('sube un documento con quién lo entregó, el archivo binario, el tipo y el nombre', async () => {
    let lista = [];
    const fetch = simularApi({
      '/api/documentos': (url, opciones) => (opciones.method === 'POST'
        ? (lista = [doc({ id: 9, titulo: 'Receta magnesio', emisor: 'Clínica Central', profesional: null, origen: 'propio' })], [201, { documento: lista[0] }])
        : [200, { documentos: lista, profesionales: PROFESIONALES }]),
    });
    renderizarApp('/citas/otros-documentos');
    await userEvent.click((await screen.findAllByRole('button', { name: /Subir (un )?documento/ }))[0]);
    const ventana = await screen.findByRole('dialog', { name: 'Subir un documento' });
    const archivo = new File(['%PDF-1.4'], 'receta_magnesio.pdf', { type: 'application/pdf' });
    await userEvent.upload(within(ventana).getByLabelText('Archivo'), archivo);
    expect(within(ventana).getByLabelText('Nombre del documento')).toHaveValue('receta magnesio');
    await userEvent.type(within(ventana).getByLabelText('Profesional o institución'), 'Clínica Central');
    await userEvent.click(within(ventana).getByRole('button', { name: 'Guardar documento' }));
    expect(await screen.findByText('Guardaste «Receta magnesio» en tus documentos.')).toBeInTheDocument();
    const [url, opciones] = llamadasA(fetch, '/api/documentos?').at(-1);
    expect(Object.fromEntries(new URL(url, 'http://localhost').searchParams)).toEqual({ tipo: 'receta', titulo: 'receta magnesio', emisor: 'Clínica Central', nombre: 'receta_magnesio.pdf' });
    expect(opciones.headers['Content-Type']).toBe('application/octet-stream');
    expect(opciones.body).toBe(archivo);
  });

  test('la ruta antigua /documentos lleva al historial de Mis citas', async () => {
    simularApi({});
    renderizarApp('/documentos');
    expect(await screen.findByRole('heading', { name: 'Tus fichas por profesional' })).toBeInTheDocument();
  });

  test('no deja subir un archivo que no es PDF, JPG ni PNG', async () => {
    simularApi({ '/api/documentos': { documentos: [], profesionales: [] } });
    renderizarApp('/citas/otros-documentos');
    await userEvent.click(await screen.findByRole('button', { name: 'Subir un documento' }));
    const ventana = await screen.findByRole('dialog', { name: 'Subir un documento' });
    await userEvent.upload(within(ventana).getByLabelText('Archivo'), new File(['x'], 'nota.docx', { type: 'application/msword' }), { applyAccept: false });
    expect(await within(ventana).findByText('Elige un PDF, JPG o PNG')).toBeInTheDocument();
  });
});

test('el Inicio muestra los últimos documentos bajo las próximas citas', async () => {
  simularApi({ '/api/perfil': respuestaPerfil(), '/api/documentos': { documentos: DOCUMENTOS, profesionales: [] } });
  renderizarApp('/inicio');
  const recuadro = (await screen.findByRole('heading', { name: 'Mis documentos' })).closest('section');
  await waitFor(() => expect(within(recuadro).getAllByRole('article')).toHaveLength(3));
  expect(within(recuadro).getByRole('link', { name: 'Ver todos tus documentos' })).toHaveAttribute('href', '/citas?grupo=historial');
  expect(within(recuadro).getByRole('button', { name: 'Subir documento' })).toBeInTheDocument();
});

describe('documentos por el chat', () => {
  const chat = (adjunto) => ({
    chat: { id: 5, con: { nombre: 'Camila Rojas', detalle: 'Nutrición', profesionalId: 3 }, reservas: [] },
    mensajes: [{ id: 30, texto: 'Te envié un documento: «Receta» (receta).', fecha: '2026-11-27T12:00:00.000Z', propio: false, leido: true, adjunto }],
  });
  const ADJUNTO = { tipo: 'documento', automatico: true, guardadoEn: null, documento: { nombre: 'receta.pdf', titulo: 'Receta', tipo: 'receta', tipoEtiqueta: 'Receta', mime: 'application/pdf', tamano: 2048 } };

  test('quien recibe el documento lo guarda en sus documentos con un botón', async () => {
    let guardado = null;
    const fetch = simularApi({
      '/api/chats/5/mensajes/30/guardar-documento': () => { guardado = '2026-11-27T12:05:00.000Z'; return [201, { documento: { id: 4 } }]; },
      '/api/chats/5': () => [200, chat({ ...ADJUNTO, guardadoEn: guardado })],
      '/api/chats': { chats: [] },
    });
    renderizarApp('/mensajes/5');
    expect(await screen.findByText('Receta')).toBeInTheDocument();
    // El texto automático no se repite: la tarjeta ya dice qué es.
    expect(screen.queryByText('Te envié un documento: «Receta» (receta).')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar en mis documentos' }));
    expect(llamadasA(fetch, '/api/chats/5/mensajes/30/guardar-documento')[0][1].method).toBe('POST');
    // Lo guardado queda en la ficha con ese profesional (revisión del 28-11-2026).
    expect(await screen.findByRole('link', { name: 'tus documentos' })).toHaveAttribute('href', '/citas/profesional/3');
  });

  test('el chat tiene un botón para enviar un documento', async () => {
    simularApi({ '/api/chats/5': chat(null), '/api/chats': { chats: [] } });
    renderizarApp('/mensajes/5');
    await userEvent.click(await screen.findByRole('button', { name: 'Enviar un documento' }));
    expect(await screen.findByRole('dialog', { name: 'Enviar un documento a Camila Rojas' })).toBeInTheDocument();
  });
});
