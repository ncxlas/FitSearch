// Fichas por profesional del historial de Mis citas (SC-49, revisión del 28-11-2026): solo la cuenta de usuario y con un
// id válido. El servicio se simula.
jest.mock('../../src/services/fichaPaciente.service');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const servicio = require('../../src/services/fichaPaciente.service');

const firmar = (rol = 'usuario', sub = '4') => jwt.sign({ rol }, process.env.JWT_SECRET, { subject: sub, expiresIn: '1h' });
const consulta = (ruta, rol) => request(app).get(ruta).set('Authorization', `Bearer ${firmar(rol)}`);
beforeEach(() => jest.clearAllMocks());

test('la lista y el detalle son de la cuenta de usuario que consulta', async () => {
  servicio.listar.mockResolvedValue({ fichas: [], otros: { totalDocumentos: 0 } });
  servicio.detalle.mockResolvedValue({ profesional: { id: 14 }, citas: [], documentos: [] });
  expect((await consulta('/api/fichas')).body).toEqual({ fichas: [], otros: { totalDocumentos: 0 } });
  expect(servicio.listar).toHaveBeenCalledWith(expect.objectContaining({ id: 4, rol: 'usuario' }));
  expect((await consulta('/api/fichas/14')).status).toBe(200);
  expect(servicio.detalle).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }), 14);
});

test.each(['profesional', 'administrador'])('una cuenta %s no tiene fichas de paciente', async (rol) => {
  expect((await consulta('/api/fichas', rol)).status).toBe(403);
  expect(servicio.listar).not.toHaveBeenCalled();
});

test('sin sesión responde 401 y un id inválido 400', async () => {
  expect((await request(app).get('/api/fichas')).status).toBe(401);
  expect((await consulta('/api/fichas/abc')).status).toBe(400);
  expect(servicio.detalle).not.toHaveBeenCalled();
});
