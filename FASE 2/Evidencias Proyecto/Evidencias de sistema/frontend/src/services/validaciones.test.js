import { describe, expect, test } from 'vitest';
import { normalizarRut, rutVisible, validarInicioSesion, validarPerfil, validarRegistro, validarRestablecer } from './validaciones.js';

describe('validaciones', () => {
  test('registro válido no tiene errores', () => {
    expect(validarRegistro({ nombre: 'Ana Pérez', correo: 'ana@correo.cl', password: 'ClaveSegura123', confirmacion: 'ClaveSegura123' })).toEqual({});
  });

  test('registro con contraseña corta y correo inválido marca ambos campos', () => {
    const errores = validarRegistro({ nombre: 'Ana', correo: 'ana@', password: '123', confirmacion: '123' });
    expect(Object.keys(errores).sort()).toEqual(['correo', 'password']);
  });

  test('FS-HU-17: registro con contraseñas distintas', () => {
    const errores = validarRegistro({ nombre: 'Ana Pérez', correo: 'ana@correo.cl', password: 'ClaveSegura123', confirmacion: 'OtraClave123' });
    expect(errores).toEqual({ confirmacion: 'Las contraseñas no coinciden' });
  });

  test('FS-HU-15: restablecer exige contraseña válida y confirmación igual', () => {
    expect(validarRestablecer({ password: 'NuevaClave456', confirmacion: 'NuevaClave456' })).toEqual({});
    expect(validarRestablecer({ password: 'corta', confirmacion: '' })).toEqual({
      password: 'La contraseña debe tener entre 8 y 72 caracteres', confirmacion: 'Confirma tu contraseña' });
  });

  test('inicio de sesión exige correo y contraseña', () => {
    expect(Object.keys(validarInicioSesion({ correo: '', password: '' })).sort()).toEqual(['correo', 'password']);
  });

  test('perfil incompleto señala cada campo faltante', () => {
    const errores = validarPerfil({ pesoKg: '70', alturaCm: '', edad: '', sexo: '', actividadFisica: '' });
    expect(Object.keys(errores).sort()).toEqual(['actividadFisica', 'alturaCm', 'edad', 'sexo']);
    expect(errores.alturaCm).toBe('La altura es obligatoria');
  });

  test('perfil fuera de rango o con edad decimal es inválido', () => {
    const errores = validarPerfil({ pesoKg: '5', alturaCm: '300', edad: '25.5', sexo: 'otro', actividadFisica: 'extrema' });
    expect(Object.keys(errores).sort()).toEqual(['actividadFisica', 'alturaCm', 'edad', 'pesoKg', 'sexo']);
  });

  test('perfil completo y válido no tiene errores', () => {
    expect(validarPerfil({ pesoKg: '70.5', alturaCm: '175', edad: '30', sexo: 'femenino', actividadFisica: 'moderada' })).toEqual({});
  });
});

// SC-49: RUT con el mismo cálculo que el backend (módulo 11), guardado sin puntos y con guion.
describe('RUT', () => {
  test.each([['12.345.678-5', '12345678-5'], ['123456785', '12345678-5'], ['10.000.013-k', '10000013-K']])('%s → %s', (entrada, esperado) => {
    expect(normalizarRut(entrada)).toBe(esperado);
  });
  test.each(['12.345.678-4', '1-9', '', 'abc'])('rechaza %p', (entrada) => expect(normalizarRut(entrada)).toBeNull());
  test('lo muestra con puntos', () => expect(rutVisible('12345678-5')).toBe('12.345.678-5'));
});
