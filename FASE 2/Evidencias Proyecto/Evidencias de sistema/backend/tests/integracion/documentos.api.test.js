// API de «Mis documentos» y documentos por el chat (SC-49). El servicio se simula.
jest.mock('../../src/services/documentoUsuario.service');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const servicio = require('../../src/services/documentoUsuario.service');

const token = (rol, id = '4') => jwt.sign({ rol }, process.env.JWT_SECRET, { subject: id });
const PDF = Buffer.from('%PDF-1.4 receta');
beforeEach(() => jest.resetAllMocks());

test('exige sesión de usuario o profesional', async () => {
  expect((await request(app).get('/api/documentos')).status).toBe(401);
  expect((await request(app).get('/api/documentos').set('Authorization', `Bearer ${token('administrador')}`)).status).toBe(403);
  servicio.listar.mockResolvedValue({ documentos: [], profesionales: [] });
  expect((await request(app).get('/api/documentos').set('Authorization', `Bearer ${token('profesional', '20')}`)).status).toBe(200);
  expect(servicio.listar).toHaveBeenCalledWith(expect.objectContaining({ id: 20, rol: 'profesional' }));
});

test('sube el archivo binario con sus datos de la consulta y usa la cuenta de la sesión', async () => {
  servicio.subir.mockResolvedValue({ documento: { id: 1 } });
  const res = await request(app).post('/api/documentos?tipo=receta&titulo=Receta&emisor=Dr.%20Soto&profesionalId=3&usuarioId=99')
    .set('Authorization', `Bearer ${token('usuario')}`).set('Content-Type', 'application/octet-stream').send(PDF);
  expect(res.status).toBe(201);
  const [usuario, datos, cuerpo] = servicio.subir.mock.calls[0];
  expect(usuario).toMatchObject({ id: 4, rol: 'usuario' });
  expect(datos).toEqual({ tipo: 'receta', titulo: 'Receta', emisor: 'Dr. Soto', profesionalId: 3 });
  expect(Buffer.compare(cuerpo, PDF)).toBe(0);
});

test('descarga el archivo propio con su tipo y sin caché', async () => {
  servicio.descargar.mockResolvedValue({ documento: { id: 1, mime: 'application/pdf', nombreArchivo: 'receta.pdf' }, buffer: PDF });
  const res = await request(app).get('/api/documentos/1/archivo').set('Authorization', `Bearer ${token('usuario')}`);
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toBe('application/pdf');
  expect(res.headers['cache-control']).toBe('private, no-store');
  expect(res.headers['content-disposition']).toContain("filename*=UTF-8''receta.pdf");
  expect((await request(app).get('/api/documentos/abc/archivo').set('Authorization', `Bearer ${token('usuario')}`)).status).toBe(400);
});

test('por el chat: enviar, descargar y guardar en mis documentos', async () => {
  servicio.enviarPorChat.mockResolvedValue({ mensaje: { id: 30 } });
  servicio.descargarDeChat.mockResolvedValue({ documento: { id: 30, mime: 'image/png', nombre: 'examen.png' }, buffer: Buffer.from([137, 80, 78, 71]) });
  servicio.guardarDesdeChat.mockResolvedValue({ documento: { id: 2 } });
  const auth = { Authorization: `Bearer ${token('profesional', '20')}` };
  const enviado = await request(app).post('/api/chats/5/documentos?tipo=examen&titulo=Hemograma&nombre=examen.png').set(auth).set('Content-Type', 'image/png').send(Buffer.from([137, 80, 78, 71]));
  expect(enviado.status).toBe(201);
  expect(servicio.enviarPorChat).toHaveBeenCalledWith(expect.objectContaining({ id: 20 }), 5, { tipo: 'examen', titulo: 'Hemograma', nombre: 'examen.png' }, expect.any(Buffer));
  const archivo = await request(app).get('/api/chats/5/mensajes/30/archivo').set(auth);
  expect(archivo.headers['content-type']).toBe('image/png');
  expect((await request(app).post('/api/chats/5/mensajes/30/guardar-documento').set('Authorization', `Bearer ${token('usuario')}`)).status).toBe(201);
  expect(servicio.guardarDesdeChat).toHaveBeenCalledWith(expect.objectContaining({ id: 4, rol: 'usuario' }), 5, 30);
});
