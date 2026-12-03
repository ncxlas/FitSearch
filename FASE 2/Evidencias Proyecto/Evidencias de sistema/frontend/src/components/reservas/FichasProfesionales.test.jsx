// Fichas por profesional (SC-49, revisión del PO del 28-11-2026): el historial de Mis citas muestra una ficha por cada
// profesional, y cada ficha tiene las citas a la izquierda y la documentación a la derecha. El profesional ve la
// documentación con su cliente plegada en el historial del cliente.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { llamadasA, renderizarApp, SESION, SESION_PROFESIONAL, simularApi } from '../../tests/utilidades.jsx';

const JUANITO = { id: 14, nombre: 'Juanito Pérez', especialidad: 'Kinesiología', fotoUrl: null };
const FICHAS = {
  fichas: [{ profesional: JUANITO, totalCitas: 3, resumen: { realizadas: 2, proximas: 1, canceladas: 0, sinConfirmar: 0 }, totalDocumentos: 2, ultimoDocumento: '2026-11-25T12:00:00.000Z', proximaCita: { fecha: '2099-12-01', horaInicio: '10:00' }, ultimaCita: null }],
  otros: { totalDocumentos: 1 },
};
const GUARDADO = {
  clave: 'doc-7', fuente: 'guardado', fecha: '2026-11-25T00:00:00.000Z',
  documento: { id: 7, tipo: 'receta', tipoEtiqueta: 'Receta', titulo: 'Receta de antiinflamatorio', emisor: 'Juanito Pérez', profesional: JUANITO, fechaDocumento: '2026-11-25', nota: null, origen: 'chat', nombreArchivo: 'receta.pdf', mime: 'application/pdf', tamano: 900, fechaCreacion: '2026-11-25T12:00:00.000Z' },
};
const DEL_CHAT = { clave: 'chat-40', fuente: 'chat', chatId: 9, mensajeId: 40, tipo: 'licencia', tipoEtiqueta: 'Licencia médica', titulo: 'Licencia 3 días', nombreArchivo: 'licencia.pdf', mime: 'application/pdf', tamano: 800, enviadoPorMi: false, guardado: false, fecha: '2026-11-26T15:00:00.000Z' };
const DETALLE = {
  profesional: JUANITO, chatId: 9, resumen: { realizadas: 2, proximas: 1, canceladas: 0, sinConfirmar: 0 },
  citas: [
    { id: 3, estado: 'confirmada', mensaje: 'Control', horario: { fecha: '2099-12-01', horaInicio: '10:00', horaFin: '10:45' }, pasada: false, asistenciaConfirmada: true, lugar: { nombre: 'Consultorio', comuna: 'San Antonio', direccion: 'Litoral 1051' } },
    { id: 1, estado: 'confirmada', mensaje: 'Dolor de rodilla', horario: { fecha: '2026-11-02', horaInicio: '10:00', horaFin: '10:45' }, pasada: true, asistenciaConfirmada: false, lugar: null },
  ],
  documentos: [DEL_CHAT, GUARDADO],
};

describe('usuario', () => {
  beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION)));

  test('el historial muestra solo las fichas por profesional y «Otros documentos»', async () => {
    simularApi({ '/api/fichas': FICHAS });
    renderizarApp('/citas?grupo=historial');
    const fichas = (await screen.findByRole('heading', { name: 'Tus fichas por profesional' })).closest('section');
    const juanito = within(fichas).getByRole('link', { name: 'Abrir mi ficha con Juanito Pérez' });
    expect(juanito).toHaveAttribute('href', '/citas/profesional/14');
    expect(juanito).toHaveTextContent('3 citas · 2 realizadas');
    expect(juanito).toHaveTextContent('2 documentos');
    expect(within(fichas).getByRole('link', { name: 'Abrir otros documentos' })).toHaveAttribute('href', '/citas/otros-documentos');
    // Sin la lista de citas ni sus filtros.
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Lista de citas' })).not.toBeInTheDocument();
  });

  test('la ficha con el profesional tiene sus citas con el lugar y, al lado, la documentación ordenada por fecha', async () => {
    const fetch = simularApi({ '/api/fichas/14': DETALLE, '/api/chats/9/mensajes/40/guardar-documento': () => [201, { documento: { id: 8 } }] });
    renderizarApp('/citas/profesional/14');
    expect(await screen.findByRole('heading', { level: 1, name: 'Juanito Pérez' })).toBeInTheDocument();
    const citas = screen.getByRole('heading', { name: 'Tus citas con Juanito Pérez' }).closest('section');
    expect(within(citas).getAllByRole('listitem')).toHaveLength(2);
    expect(within(citas).getByText(/Consultorio · Litoral 1051, San Antonio/)).toBeInTheDocument();
    expect(within(citas).getByText('Asistencia confirmada')).toBeInTheDocument();
    const documentacion = screen.getByRole('complementary', { name: 'Documentación con Juanito Pérez' });
    const titulos = within(documentacion).getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);
    expect(titulos).toEqual(['Licencia 3 días', 'Receta de antiinflamatorio']);
    expect(within(documentacion).getByText(/Recibido de Juanito Pérez por el chat/)).toBeInTheDocument();
    await userEvent.click(within(documentacion).getByRole('button', { name: 'Guardar Licencia 3 días en tus documentos' }));
    expect(llamadasA(fetch, '/api/chats/9/mensajes/40/guardar-documento')[0][1].method).toBe('POST');
    expect(await screen.findByText('Guardaste «Licencia 3 días».')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Reservar otra hora/ })).toHaveAttribute('href', '/profesionales/14');
  });

  test('desde la ficha se sube un documento ya asociado a ese profesional o se le envía por el chat', async () => {
    const fetch = simularApi({
      '/api/fichas/14': { ...DETALLE, documentos: [] },
      '/api/documentos': (_u, o) => (o.method === 'POST' ? [201, { documento: GUARDADO.documento }] : [200, { documentos: [], profesionales: [] }]),
    });
    renderizarApp('/citas/profesional/14');
    const documentacion = await screen.findByRole('complementary', { name: 'Documentación con Juanito Pérez' });
    expect(within(documentacion).getByText('Aún no hay documentos')).toBeInTheDocument();
    await userEvent.click(within(documentacion).getByRole('button', { name: 'Subir documento' }));
    const ventana = await screen.findByRole('dialog', { name: 'Subir un documento' });
    expect(within(ventana).getByLabelText('¿Quién te lo entregó? (opcional)')).toHaveValue('14');
    await userEvent.upload(within(ventana).getByLabelText('Archivo'), new File(['%PDF-1.4'], 'examen.pdf', { type: 'application/pdf' }));
    await userEvent.click(within(ventana).getByRole('button', { name: 'Guardar documento' }));
    const [url] = llamadasA(fetch, '/api/documentos?').at(-1);
    expect(new URL(url, 'http://localhost').searchParams.get('profesionalId')).toBe('14');
    await userEvent.click(within(documentacion).getByRole('button', { name: 'Enviar a Juanito Pérez' }));
    expect(await screen.findByRole('dialog', { name: 'Enviar un documento a Juanito Pérez' })).toBeInTheDocument();
  });

  test('una ficha que no existe lo explica', async () => {
    simularApi({ '/api/fichas/99': () => [404, { error: 'No encontramos esta ficha' }] });
    renderizarApp('/citas/profesional/99');
    expect(await screen.findByRole('heading', { name: 'No encontramos esta ficha' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Volver al historial/ })).toHaveAttribute('href', '/citas?grupo=historial');
  });
});

describe('profesional', () => {
  beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION_PROFESIONAL)));
  const HISTORIAL = {
    cliente: { id: 22, nombre: 'Pedro Soto', fotoUrl: null, totalCitas: 1, primeraReserva: '2026-11-01T12:00:00.000Z', estados: { realizadas: 1, confirmadas: 0, pendientes: 0, canceladas: 0 } },
    citas: [{ id: 1, estado: 'confirmada', mensaje: 'Control', horario: { fecha: '2026-11-02', horaInicio: '10:00', horaFin: '10:45' }, pasada: true }],
    chatId: 9,
    documentos: [{ ...DEL_CHAT, enviadoPorMi: true }],
  };

  test('en el historial del cliente la documentación está plegada y se abre al presionarla', async () => {
    simularApi({ '/api/profesional/clientes/22': HISTORIAL, '/api/profesional/progreso/22': () => [404, { error: 'Sin progreso compartido' }] });
    renderizarApp('/profesional/clientes/22');
    const abrir = await screen.findByRole('button', { name: /Documentación.*1 documento con Pedro Soto/ });
    expect(abrir).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    await userEvent.click(abrir);
    expect(screen.getByRole('button', { name: /Documentación/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Enviado a Pedro Soto por el chat/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guardar Licencia/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enviar a Pedro Soto' }));
    expect(await screen.findByRole('dialog', { name: 'Enviar un documento a Pedro Soto' })).toBeInTheDocument();
  });
});
