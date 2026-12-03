// SC-49 (feedback de usuaria, 27-11-2026): registrar comidas en plato, porción, taza, cucharada, litros… además de gramos.
// Se ve a cuántos gramos equivale, se puede ajustar la medida y recordarla para ese alimento.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import RegistrarComida from './RegistrarComida.jsx';
import { llamadasA, SESION, simularApi } from '../../tests/utilidades.jsx';

beforeEach(() => sessionStorage.setItem('fitsearch_sesion', JSON.stringify(SESION)));

const ARROZ = {
  id: 17, nombre: 'Arroz blanco cocido', calorias: 130, proteinasG: 2.7, carbohidratosG: 28.2, grasasG: 0.3,
  medidas: { plato: { gramos: 200, origen: 'alimento' } },
};
const HOY = '2026-11-27';
function simular() {
  return simularApi({
    '/api/comidas/alimentos': () => [200, { alimentos: [ARROZ] }],
    '/api/comidas': (_url, { body }) => {
      const datos = JSON.parse(body);
      const porUnidad = datos.gramosPorUnidad ?? (datos.unidad === 'plato' ? 200 : 240);
      const gramos = datos.unidad ? datos.cantidad * porUnidad : datos.gramos;
      return [201, { registro: { id: 1, nombre: ARROZ.nombre, gramos, unidad: datos.unidad ?? null, cantidad: datos.cantidad ?? null } }];
    },
  });
}
const cuerpos = (fetch) => llamadasA(fetch, '/api/comidas').filter(([url, o]) => url === '/api/comidas' && o?.method === 'POST').map(([, o]) => JSON.parse(o.body));
async function elegirArroz() {
  render(<RegistrarComida fecha={HOY} momentoInicial="almuerzo" alGuardar={vi.fn()} alCerrar={() => {}} />);
  await userEvent.type(screen.getByLabelText('Alimento'), 'arroz');
  await userEvent.click(await screen.findByRole('button', { name: /Arroz blanco cocido/ }));
}

test('en platos usa la medida del alimento, muestra el equivalente y envía la unidad y la cantidad', async () => {
  const fetch = simular();
  await elegirArroz();
  await userEvent.selectOptions(screen.getByLabelText('Unidad'), 'plato');
  expect(screen.getByLabelText('Cantidad')).toHaveValue('1');
  expect(screen.getByText(/1 plato ≈/)).toHaveTextContent('1 plato ≈ 200 g · medida habitual de este alimento');
  await userEvent.clear(screen.getByLabelText('Cantidad'));
  await userEvent.type(screen.getByLabelText('Cantidad'), '1,5');
  expect(screen.getByText(/aportan/)).toHaveTextContent('1,5 platos (300 g) aportan 390 kcal');
  await userEvent.click(screen.getByRole('button', { name: 'Agregar a mis comidas' }));
  expect(await screen.findByText('Agregaste 1,5 platos (300 g) de arroz blanco cocido a tu almuerzo.')).toBeInTheDocument();
  expect(cuerpos(fetch)[0]).toEqual({ fecha: HOY, momento: 'almuerzo', alimentoId: 17, unidad: 'plato', cantidad: 1.5 });
});

test('sin medida propia del alimento rige la general, y una medida ajustada se puede recordar', async () => {
  const fetch = simular();
  await elegirArroz();
  await userEvent.selectOptions(screen.getByLabelText('Unidad'), 'taza');
  expect(screen.getByText(/1 taza ≈/)).toHaveTextContent('1 taza ≈ 240 g · medida general aproximada');
  await userEvent.click(screen.getByRole('button', { name: 'Ajustar medida' }));
  const porUnidad = screen.getByLabelText('1 taza de arroz blanco cocido =');
  await userEvent.clear(porUnidad);
  await userEvent.type(porUnidad, '160');
  expect(screen.getByRole('checkbox', { name: 'Recordar para este alimento' })).toBeChecked();
  await userEvent.click(screen.getByRole('button', { name: 'Agregar a mis comidas' }));
  expect(await screen.findByText(/Guardamos tu medida: 1 taza = 160 g\./)).toBeInTheDocument();
  expect(cuerpos(fetch)[0]).toMatchObject({ unidad: 'taza', cantidad: 1, gramosPorUnidad: 160, recordar: true });
});

test('en gramos todo sigue igual que antes', async () => {
  const fetch = simular();
  await elegirArroz();
  expect(screen.getByLabelText('Unidad')).toHaveValue('g');
  await userEvent.click(screen.getByRole('button', { name: 'Agregar a mis comidas' }));
  expect(await screen.findByText('Agregaste 100 g de arroz blanco cocido a tu almuerzo.')).toBeInTheDocument();
  expect(cuerpos(fetch)[0]).toEqual({ fecha: HOY, momento: 'almuerzo', alimentoId: 17, gramos: 100 });
});
