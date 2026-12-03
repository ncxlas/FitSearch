import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { renderizarApp, respuestaJson, respuestaPerfil, SESION_NUEVA } from '../tests/utilidades.jsx';

async function completarFormulario({ confirmacion = 'ClaveSegura123' } = {}) {
  await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
  await userEvent.type(screen.getByLabelText('Correo electrónico'), 'ana@correo.cl');
  await userEvent.type(screen.getByLabelText('Contraseña (mínimo 8 caracteres)'), 'ClaveSegura123');
  await userEvent.type(screen.getByLabelText('Confirmar contraseña'), confirmacion);
}

describe('Registro (FS-HU-01 y FS-HU-17)', () => {
  test('mientras se escribe muestra la seguridad de la contraseña y avisa cuando ambas coinciden', async () => {
    renderizarApp('/registro');
    await userEvent.type(screen.getByLabelText('Contraseña (mínimo 8 caracteres)'), 'ClaveSegura123');
    expect(screen.getByText('Seguridad: media')).toBeInTheDocument();
    expect(screen.queryByText('Las contraseñas coinciden')).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Confirmar contraseña'), 'ClaveSegura12');
    expect(screen.queryByText('Las contraseñas coinciden')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Confirmar contraseña'), '3');
    expect(screen.getByText('Las contraseñas coinciden')).toBeInTheDocument();
  });

  test('la presentación invita a empezar, no a volver', () => {
    renderizarApp('/registro');
    expect(screen.getByText(/Empieza tu/)).toHaveTextContent('Empieza tu camino de bienestar.');
    expect(screen.queryByText(/Vuelve a tu/)).not.toBeInTheDocument();
    expect(screen.getByText('Calorías y macros del día')).toBeInTheDocument();
    expect(screen.queryByText('Planes a tu ritmo')).not.toBeInTheDocument();
  });

  // El registro no pregunta el rol: se elige justo después, en "Elegir perfil" (DAS, D25).
  test('FS-HU-17 escenario 1: registra la cuenta y lleva a elegir cómo usar FitSearch', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => (url === '/api/auth/registro'
      ? respuestaJson(201, SESION_NUEVA)
      : respuestaJson(200, respuestaPerfil({ tipoCuenta: false }))));
    renderizarApp('/registro');

    await completarFormulario();
    await userEvent.click(screen.getByRole('button', { name: 'Registrarse' }));

    expect(await screen.findByRole('heading', { name: '¿Cómo quieres usar FitSearch?' })).toBeInTheDocument();
    // Sin el aviso verde de cuenta creada (03-12-2026): el indicador de pasos ya marca «Tu cuenta» como lista.
    expect(screen.queryByText('Tu cuenta fue creada y la sesión está iniciada.')).not.toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      nombre: 'Ana Pérez', correo: 'ana@correo.cl', password: 'ClaveSegura123' });
  });

  test('el registro no pide elegir el rol', async () => {
    renderizarApp('/registro');

    expect(screen.queryByText('¿Cuál es tu rol?')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Profesional/ })).not.toBeInTheDocument();
  });

  test('FS-HU-17 escenario 2: con contraseñas distintas no envía el registro', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderizarApp('/registro');

    await completarFormulario({ confirmacion: 'OtraClave999' });
    await userEvent.click(screen.getByRole('button', { name: 'Registrarse' }));

    expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  test('no muestra términos ni la opción de Apple', () => {
    renderizarApp('/registro');

    expect(screen.queryByText(/Términos/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Apple/i)).not.toBeInTheDocument();
  });
});
