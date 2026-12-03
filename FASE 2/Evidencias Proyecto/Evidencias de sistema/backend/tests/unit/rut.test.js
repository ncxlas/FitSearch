// SC-49 (feedback de usuaria, 27-11-2026): RUT con dígito verificador, guardado siempre sin puntos y con guion, y pedido
// al reservar la primera hora. El acceso a datos de la agenda se simula.
jest.mock('../../src/models/agenda.model');
jest.mock('../../src/services/chat.service');
jest.mock('../../src/services/aviso.service');
const { normalizarRut, rutValido, digitoVerificador } = require('../../src/utils/rut');
const modelo = require('../../src/models/agenda.model');
const servicio = require('../../src/services/agenda.service');

describe('normalizar y validar', () => {
  test.each([
    ['12.345.678-5', '12345678-5'],
    ['12345678-5', '12345678-5'],
    ['123456785', '12345678-5'],
    [' 12 345 678 - 5 ', '12345678-5'],
    ['7.654.321-6', '7654321-6'],
    ['10.000.013-k', '10000013-K'],
  ])('%s → %s', (entrada, esperado) => expect(normalizarRut(entrada)).toBe(esperado));

  test.each(['12.345.678-4', '1234-5', 'abc', '', null, '00000000-0'])('rechaza %p', (entrada) => {
    expect(normalizarRut(entrada)).toBeNull();
    expect(rutValido(entrada)).toBe(false);
  });

  test('calcula el dígito verificador con el módulo 11 (0 y K incluidos)', () => {
    expect(digitoVerificador('12345678')).toBe('5');
    expect(digitoVerificador('10000013')).toBe('K');
    expect(digitoVerificador('11111111')).toBe('1');
  });
});

describe('reservar con RUT', () => {
  const datos = { disponibilidadId: 2, mensaje: 'Necesito una evaluación inicial' };
  beforeEach(() => {
    jest.resetAllMocks();
    modelo.crearReserva.mockRejectedValue(Object.assign(new Error('detenida'), { estado: 499 }));
  });

  test('envía el RUT normalizado para guardarlo en la cuenta junto con la reserva', async () => {
    await expect(servicio.crearReserva(4, { ...datos, rut: '12.345.678-5' })).rejects.toMatchObject({ estado: 499 });
    expect(modelo.crearReserva).toHaveBeenCalledWith(4, expect.objectContaining({ rut: '12345678-5' }), servicio.esFuturo);
  });

  test('sin RUT deja que el modelo revise si la cuenta ya lo tiene', async () => {
    await expect(servicio.crearReserva(4, datos)).rejects.toMatchObject({ estado: 499 });
    expect(modelo.crearReserva.mock.calls[0][1].rut).toBeUndefined();
  });

  test('un RUT inválido responde 400 sin tocar la agenda', async () => {
    await expect(servicio.crearReserva(4, { ...datos, rut: '12.345.678-4' })).rejects.toMatchObject({ estado: 400, detalles: { rut: expect.any(String) } });
    expect(modelo.crearReserva).not.toHaveBeenCalled();
  });
});
