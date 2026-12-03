// API del contenido del administrador (FS-HU-30) y catálogo público de especialidades. El acceso a datos se simula.
jest.mock('../../src/models/contenido.model');
jest.mock('../../src/services/geocodificacion.service');
jest.mock('../../src/services/fotoGimnasio.service', () => ({
  ...jest.requireActual('../../src/services/fotoGimnasio.service'), agregar: jest.fn(), quitar: jest.fn(), ordenar: jest.fn(),
}));
const { Prisma } = require('@prisma/client');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const modelo = require('../../src/models/contenido.model');
const geocodificacion = require('../../src/services/geocodificacion.service');
const fotos = require('../../src/services/fotoGimnasio.service');
const ErrorHttp = require('../../src/utils/ErrorHttp');

const token = (rol = 'administrador') => jwt.sign({ rol }, process.env.JWT_SECRET, { subject: '1', expiresIn: '1h' });
const conSesion = (peticion, rol) => peticion.set('Authorization', `Bearer ${token(rol)}`);
const RUTA = '/api/administrador/contenido';
const ARROZ = { id: 17, nombre: 'Arroz blanco cocido', sinonimos: 'arroz', calorias: '130.0', proteinasG: '2.7', carbohidratosG: '28.2', grasasG: '0.3', activo: true, enUso: 4, _count: { registros: 4 } };
const GIMNASIO = {
  nombre: 'Gimnasio Demo Ñuñoa', comuna: 'Ñuñoa', direccion: 'Av. Irarrázaval 3000', ubicacionLat: -33.4569, ubicacionLng: -70.5976,
};
// Lo opcional de la ficha del gimnasio (SC-50) que no se envía: NULL, y en las columnas JSON el NULL de la base.
const SIN_FICHA = {
  instagram: null, descripcion: null, telefono: null, whatsapp: null, sitioWeb: null, facebook: null, tiktok: null, horarioNota: null,
  horario: Prisma.DbNull, servicios: Prisma.DbNull, planes: Prisma.DbNull,
};
// Lo que el modelo devolvería después de guardar: Prisma entrega NULL, no DbNull.
const filaGuardada = (datos) => Object.fromEntries(Object.entries(datos).map(([clave, valor]) => [clave, valor === Prisma.DbNull ? null : valor]));
const RESPUESTA_SIN_FICHA = {
  instagram: null, descripcion: null, telefono: null, whatsapp: null, sitioWeb: null, facebook: null, tiktok: null, horarioNota: null,
  horario: null, servicios: [], planes: [], fotos: [],
};
const HORARIO = {
  lun: { abre: '06:00', cierra: '22:00' }, mar: { abre: '06:00', cierra: '22:00' }, mie: { abre: '06:00', cierra: '22:00' },
  jue: { abre: '06:00', cierra: '22:00' }, vie: { abre: '06:00', cierra: '01:00' }, sab: { todoElDia: true }, dom: null,
};

beforeEach(() => jest.resetAllMocks());

test('el catálogo público de especialidades no requiere sesión y solo trae las activas', async () => {
  const res = await request(app).get('/api/especialidades');
  expect(res.status).toBe(200);
  expect(res.body.especialidades).toEqual(['Entrenamiento personal', 'Kinesiología', 'Medicina deportiva', 'Nutrición', 'Psicología deportiva']);
});

test('el contenido exige sesión de administrador', async () => {
  expect((await request(app).get(`${RUTA}/alimentos`)).status).toBe(401);
  for (const rol of ['usuario', 'profesional']) expect((await conSesion(request(app).get(`${RUTA}/alimentos`), rol)).status).toBe(403);
  expect((await conSesion(request(app).post(`${RUTA}/especialidades`), 'profesional').send({ nombre: 'Yoga' })).status).toBe(403);
  expect(modelo.listar).not.toHaveBeenCalled();
  expect(modelo.crear).not.toHaveBeenCalled();
});

test('lista un catálogo con búsqueda, estado y página, sin exponer los conteos internos', async () => {
  modelo.listar.mockResolvedValue({ filas: [ARROZ], total: 13 });
  const res = await conSesion(request(app).get(`${RUTA}/alimentos?q=arroz&estado=activos&pagina=2`));
  expect(res.status).toBe(200);
  expect(modelo.listar).toHaveBeenCalledWith('alimentos', { q: 'arroz', estado: 'activos', pagina: 2, limite: 12 });
  expect(res.body).toEqual({
    total: 13, pagina: 2, totalPaginas: 2,
    resultados: [{ id: 17, nombre: 'Arroz blanco cocido', sinonimos: 'arroz', calorias: 130, proteinasG: 2.7, carbohidratosG: 28.2, grasasG: 0.3, activo: true, enUso: 4 }],
  });
  expect((await conSesion(request(app).get(`${RUTA}/recetas`))).status).toBe(400);
  expect((await conSesion(request(app).get(`${RUTA}/alimentos?estado=borrados`))).status).toBe(400);
});

test('crea una especialidad con el nombre sin espacios sobrantes y responde activo en la API', async () => {
  modelo.crear.mockResolvedValue({ id: 9, nombre: 'Terapia ocupacional', activa: true, enUso: 0 });
  const res = await conSesion(request(app).post(`${RUTA}/especialidades`)).send({ nombre: '  Terapia ocupacional ', activa: false });
  expect(res.status).toBe(201);
  expect(res.body.elemento).toEqual({ id: 9, nombre: 'Terapia ocupacional', activo: true, enUso: 0 });
  expect(modelo.crear).toHaveBeenCalledWith('especialidades', { nombre: 'Terapia ocupacional' });
  const corto = await conSesion(request(app).post(`${RUTA}/especialidades`)).send({ nombre: 'Y' });
  expect(corto.status).toBe(400);
  expect(corto.body.detalles.nombre).toBe('Escribe entre 2 y 100 caracteres');
});

test('valida los valores por 100 g de un alimento y ordena sus sinónimos', async () => {
  modelo.crear.mockImplementation(async (_, datos) => ({ id: 60, ...datos, activo: true, enUso: 0 }));
  const res = await conSesion(request(app).post(`${RUTA}/alimentos`)).send({
    nombre: 'Quínoa cocida', sinonimos: 'quinoa,  quínoa cocida ,', calorias: '120', proteinasG: 4.4, carbohidratosG: '21,3', grasasG: 1.92,
  });
  // «21,3» con coma no es un número válido para la API: la interfaz envía punto.
  expect(res.status).toBe(400);
  expect(res.body.detalles.carbohidratosG).toBe('Ingresa los carbohidratos por 100 g entre 0 y 100');
  const bien = await conSesion(request(app).post(`${RUTA}/alimentos`)).send({
    nombre: 'Quínoa cocida', sinonimos: 'quinoa,  quínoa cocida ,', calorias: '120', proteinasG: 4.4, carbohidratosG: 21.3, grasasG: 1.92,
  });
  expect(bien.status).toBe(201);
  expect(modelo.crear).toHaveBeenLastCalledWith('alimentos', {
    nombre: 'Quínoa cocida', sinonimos: 'quinoa, quínoa cocida', calorias: 120, proteinasG: 4.4, carbohidratosG: 21.3, grasasG: 1.9,
  });
  const imposible = await conSesion(request(app).post(`${RUTA}/alimentos`)).send({ nombre: 'Error', calorias: 950, proteinasG: 60, carbohidratosG: 50, grasasG: 10 });
  expect(imposible.status).toBe(400);
  expect(imposible.body.detalles).toMatchObject({
    calorias: 'Ingresa las calorías por 100 g entre 0 y 900',
    grasasG: 'Las proteínas, los carbohidratos y las grasas no pueden sumar más de 100 g por cada 100 g',
  });
});

test('un gimnasio necesita comuna, dirección y ubicación en Chile; ya no lleva categoría', async () => {
  modelo.crear.mockImplementation(async (_, datos) => ({ id: 3, ...filaGuardada(datos), activo: true, enUso: 0 }));
  const res = await conSesion(request(app).post(`${RUTA}/establecimientos`)).send({ ...GIMNASIO, categoria: 'centro_salud' });
  expect(res.status).toBe(201);
  expect(modelo.crear).toHaveBeenCalledWith('establecimientos', { ...GIMNASIO, ...SIN_FICHA });
  expect(res.body.elemento).toEqual({ id: 3, ...GIMNASIO, ...RESPUESTA_SIN_FICHA, activo: true, enUso: 0 });
  const malo = await conSesion(request(app).post(`${RUTA}/establecimientos`)).send({ ...GIMNASIO, comuna: ' ', ubicacionLat: -10 });
  expect(malo.status).toBe(400);
  expect(malo.body.detalles).toMatchObject({
    comuna: 'Ingresa la comuna del gimnasio',
    ubicacionLat: 'La latitud debe estar en Chile (entre -56,5 y -17)',
  });
  expect(malo.body.detalles).not.toHaveProperty('categoria');
  // La comuna se guarda con los espacios unidos, para que el filtro por comuna y región la encuentre (15-11-2026).
  const conEspacios = await conSesion(request(app).post(`${RUTA}/establecimientos`)).send({ ...GIMNASIO, comuna: ' San   Antonio ' });
  expect(conEspacios.status).toBe(201);
  expect(modelo.crear.mock.calls.at(-1)[1].comuna).toBe('San Antonio');
});

// Instagram (11-11-2026): opcional; se guarda solo el usuario aunque se escriba con «@» o se pegue el enlace del perfil.
test.each([
  ['@pacific_sanantonio', 'pacific_sanantonio'],
  ['https://www.instagram.com/pacific_sanantonio/', 'pacific_sanantonio'],
  ['instagram.com/no-es-enlace', null],
])('un gimnasio guarda su Instagram como usuario: %s', async (escrito, guardado) => {
  modelo.crear.mockImplementation(async (_, datos) => ({ id: 3, ...filaGuardada(datos), activo: true, enUso: 0 }));
  const res = await conSesion(request(app).post(`${RUTA}/establecimientos`)).send({ ...GIMNASIO, instagram: escrito });
  if (guardado === null) {
    expect(res.status).toBe(400);
    expect(res.body.detalles.instagram).toBe('Escribe un usuario de Instagram válido: letras, números, puntos o guiones bajos (hasta 30)');
    expect(modelo.crear).not.toHaveBeenCalled();
  } else {
    expect(res.status).toBe(201);
    expect(modelo.crear).toHaveBeenCalledWith('establecimientos', { ...GIMNASIO, ...SIN_FICHA, instagram: guardado });
    expect(res.body.elemento.instagram).toBe(guardado);
  }
});

test('guarda la ficha completa del gimnasio con el contacto, las redes, el horario, los servicios y los planes normalizados', async () => {
  modelo.crear.mockImplementation(async (_, datos) => ({ id: 3, ...filaGuardada(datos), activo: true, enUso: 0, fotos: [{ id: 41 }] }));
  const { dom, ...resto } = HORARIO;
  const res = await conSesion(request(app).post(`${RUTA}/establecimientos`)).send({
    ...GIMNASIO,
    descripcion: '  Sala de máquinas, cardio y clases.  ',
    telefono: '9 1234 5678',
    whatsapp: '(56) 2 2345-6789',
    sitioWeb: 'www.pacific.cl',
    facebook: 'https://www.facebook.com/pacificgym/',
    tiktok: '@pacific.gym',
    // Los días llegan en otro orden: se guardan en el de la semana.
    horario: { dom, ...resto },
    horarioNota: ' Festivos de 9:00 a 14:00 ',
    servicios: ['cardio', 'musculacion', 'cardio'],
    planes: [{ nombre: '  Mensual ', precio: 25000, detalle: ' Sala y clases ' }, { nombre: 'Pase diario', precio: 5000 }],
  });
  expect(res.status).toBe(201);
  expect(modelo.crear).toHaveBeenCalledWith('establecimientos', {
    ...GIMNASIO, instagram: null,
    descripcion: 'Sala de máquinas, cardio y clases.',
    telefono: '+56912345678',
    whatsapp: '+56223456789',
    sitioWeb: 'https://www.pacific.cl',
    facebook: 'pacificgym',
    tiktok: 'pacific.gym',
    horario: HORARIO,
    horarioNota: 'Festivos de 9:00 a 14:00',
    servicios: ['musculacion', 'cardio'],
    planes: [{ nombre: 'Mensual', precio: 25000, detalle: 'Sala y clases' }, { nombre: 'Pase diario', precio: 5000, detalle: null }],
  });
  expect(Object.keys(modelo.crear.mock.calls[0][1].horario)).toEqual(['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']);
  expect(res.body.elemento).toMatchObject({
    telefono: '+56912345678', horario: HORARIO, servicios: ['musculacion', 'cardio'],
    fotos: [{ id: 41, url: '/api/establecimientos/fotos/41' }],
  });
});

test('al editar, vaciar un dato de la ficha lo borra (NULL) y sin servicios ni planes quedan en NULL', async () => {
  modelo.actualizar.mockImplementation(async (_, id, datos) => ({ id, ...filaGuardada(datos), activo: true, enUso: 0 }));
  const res = await conSesion(request(app).put(`${RUTA}/establecimientos/3`)).send({
    ...GIMNASIO, telefono: '', sitioWeb: '', horario: null, servicios: [], planes: [],
  });
  expect(res.status).toBe(200);
  expect(modelo.actualizar).toHaveBeenCalledWith('establecimientos', 3, { ...GIMNASIO, ...SIN_FICHA });
  expect(res.body.elemento).toMatchObject({ telefono: null, horario: null, servicios: [], planes: [] });
});

const sinDomingo = Object.fromEntries(Object.entries(HORARIO).filter(([dia]) => dia !== 'dom'));
const todoCerrado = Object.fromEntries(Object.keys(HORARIO).map((dia) => [dia, null]));
test.each([
  ['un teléfono incompleto', { telefono: '12345' }, 'telefono', 'Escribe un teléfono chileno de 9 dígitos, por ejemplo +56 9 1234 5678'],
  ['un WhatsApp con letras', { whatsapp: '+56 9 ABCD 1234' }, 'whatsapp', 'Escribe un número de WhatsApp chileno de 9 dígitos, por ejemplo +56 9 1234 5678'],
  ['un sitio web que no es http', { sitioWeb: 'javascript:alert(1)' }, 'sitioWeb', 'Escribe una dirección web válida, por ejemplo www.migimnasio.cl'],
  ['un sitio web sin dominio', { sitioWeb: 'pacific' }, 'sitioWeb', 'Escribe una dirección web válida, por ejemplo www.migimnasio.cl'],
  ['un Facebook con espacios', { facebook: 'mi gimnasio' }, 'facebook', 'Escribe el usuario de la página de Facebook (lo que va después de facebook.com/)'],
  ['un TikTok demasiado largo', { tiktok: 'a'.repeat(25) }, 'tiktok', 'Escribe un usuario de TikTok válido: letras, números, puntos o guiones bajos (hasta 24)'],
  ['un horario sin el domingo', { horario: sinDomingo }, 'horario', 'Indica el horario de los siete días'],
  ['una hora que no existe', { horario: { ...HORARIO, lun: { abre: '25:00', cierra: '22:00' } } }, 'horario', 'Revisa el horario del lunes'],
  ['un día que abre y cierra a la misma hora', { horario: { ...HORARIO, mie: { abre: '08:00', cierra: '08:00' } } }, 'horario',
    'El miércoles abre y cierra a la misma hora: si atiende todo el día, márcalo como 24 horas'],
  ['todos los días cerrados', { horario: todoCerrado }, 'horario', 'Marca al menos un día abierto, o deja el horario sin informar'],
  ['un servicio que no está en la lista', { servicios: ['sauna'] }, 'servicios', 'Elige los servicios de la lista'],
  ['más de 6 planes', { planes: Array.from({ length: 7 }, (_, i) => ({ nombre: `Plan ${i}`, precio: 1000 })) }, 'planes', 'Agrega hasta 6 planes'],
  ['un plan sin nombre', { planes: [{ nombre: ' ', precio: 1000 }] }, 'planes', 'Ponle al plan 1 un nombre de hasta 60 caracteres'],
  ['un precio con decimales', { planes: [{ nombre: 'Mensual', precio: 25000.5 }] }, 'planes',
    'Escribe el precio del plan 1 en pesos, sin puntos ni decimales (hasta 2.000.000)'],
  ['una descripción muy larga', { descripcion: 'a'.repeat(501) }, 'descripcion', 'La descripción admite hasta 500 caracteres'],
])('rechaza %s en la ficha del gimnasio', async (_caso, cambios, campo, mensaje) => {
  const res = await conSesion(request(app).post(`${RUTA}/establecimientos`)).send({ ...GIMNASIO, ...cambios });
  expect(res.status).toBe(400);
  expect(res.body.detalles[campo]).toBe(mensaje);
  expect(modelo.crear).not.toHaveBeenCalled();
});

test('edita, cambia el estado y elimina; un elemento en uso responde 409 sin borrarse', async () => {
  modelo.actualizar.mockResolvedValue({ id: 3, ...GIMNASIO, nombre: 'Gimnasio Demo', activo: true, enUso: 1 });
  const editado = await conSesion(request(app).put(`${RUTA}/establecimientos/3`)).send({ ...GIMNASIO, nombre: 'Gimnasio Demo' });
  expect(editado.status).toBe(200);
  expect(modelo.actualizar).toHaveBeenCalledWith('establecimientos', 3, { ...GIMNASIO, ...SIN_FICHA, nombre: 'Gimnasio Demo' });

  modelo.cambiarEstado.mockResolvedValue({ id: 3, ...GIMNASIO, activo: false, enUso: 1 });
  const estado = await conSesion(request(app).patch(`${RUTA}/establecimientos/3/estado`)).send({ activo: false });
  expect(estado.status).toBe(200);
  expect(estado.body.elemento.activo).toBe(false);
  expect(modelo.cambiarEstado).toHaveBeenCalledWith('establecimientos', 3, false);
  expect((await conSesion(request(app).patch(`${RUTA}/establecimientos/3/estado`)).send({ activo: 'no' })).status).toBe(400);

  modelo.eliminar.mockRejectedValueOnce(new ErrorHttp(409, 'No se puede eliminar «Gimnasio Demo»: tiene 1 profesional asociado.', { enUso: 1 }));
  const enUso = await conSesion(request(app).delete(`${RUTA}/establecimientos/3`));
  expect(enUso.status).toBe(409);
  expect(enUso.body).toMatchObject({ error: 'No se puede eliminar «Gimnasio Demo»: tiene 1 profesional asociado.', detalles: { enUso: 1 } });
  modelo.eliminar.mockResolvedValueOnce();
  expect((await conSesion(request(app).delete(`${RUTA}/establecimientos/4`))).status).toBe(204);
  expect((await conSesion(request(app).delete(`${RUTA}/establecimientos/abc`))).status).toBe(400);
});

test('busca la ubicación de un gimnasio con su comuna y su dirección', async () => {
  geocodificacion.ubicar.mockResolvedValue({ lat: -33.4569, lng: -70.5976, precision: 'exacta', encontrada: 'Avenida Irarrázaval 3000, Ñuñoa' });
  const res = await conSesion(request(app).get(`${RUTA}/establecimientos/ubicacion?comuna=%C3%91u%C3%B1oa&direccion=Av.%20Irarr%C3%A1zaval%203000`));
  expect(res.status).toBe(200);
  expect(res.body.precision).toBe('exacta');
  expect(geocodificacion.ubicar).toHaveBeenCalledWith({ comuna: 'Ñuñoa', direccion: 'Av. Irarrázaval 3000' });
  const sinComuna = await conSesion(request(app).get(`${RUTA}/establecimientos/ubicacion`));
  expect(sinComuna.status).toBe(400);
  expect(sinComuna.body.detalles.comuna).toBe('Ingresa la comuna del gimnasio');
});

describe('Fotos de un gimnasio (SC-50)', () => {
  const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
  const LISTA = { fotos: [{ id: 41, url: '/api/establecimientos/fotos/41' }] };

  test('sube una foto como la imagen misma y responde las fotos del gimnasio', async () => {
    fotos.agregar.mockResolvedValue(LISTA);
    const res = await conSesion(request(app).post(`${RUTA}/establecimientos/3/fotos`)).set('Content-Type', 'image/jpeg').send(JPG);
    expect(res.status).toBe(201);
    expect(res.body).toEqual(LISTA);
    expect(fotos.agregar).toHaveBeenCalledWith(3, JPG);
  });

  test('una foto de más de 600 KB se rechaza antes de llegar al servicio', async () => {
    const grande = Buffer.concat([JPG, Buffer.alloc(600 * 1024)]);
    const res = await conSesion(request(app).post(`${RUTA}/establecimientos/3/fotos`)).set('Content-Type', 'image/jpeg').send(grande);
    expect(res.status).toBe(413);
    expect(fotos.agregar).not.toHaveBeenCalled();
  });

  test('ordena y quita fotos; el orden debe ser una lista de ids sin repetir', async () => {
    fotos.ordenar.mockResolvedValue(LISTA);
    const orden = await conSesion(request(app).put(`${RUTA}/establecimientos/3/fotos/orden`)).send({ ids: [42, 41] });
    expect(orden.status).toBe(200);
    expect(fotos.ordenar).toHaveBeenCalledWith(3, [42, 41]);
    for (const ids of [[], [41, 41], ['41'], Array.from({ length: 7 }, (_, i) => i + 1)]) {
      expect((await conSesion(request(app).put(`${RUTA}/establecimientos/3/fotos/orden`)).send({ ids })).status).toBe(400);
    }
    fotos.quitar.mockResolvedValue({ fotos: [] });
    const quitada = await conSesion(request(app).delete(`${RUTA}/establecimientos/3/fotos/41`));
    expect(quitada.status).toBe(200);
    expect(fotos.quitar).toHaveBeenCalledWith(3, 41);
    expect((await conSesion(request(app).delete(`${RUTA}/establecimientos/3/fotos/abc`))).status).toBe(400);
  });

  test('las fotos solo las maneja el administrador', async () => {
    for (const rol of ['usuario', 'profesional']) {
      expect((await conSesion(request(app).post(`${RUTA}/establecimientos/3/fotos`), rol).set('Content-Type', 'image/jpeg').send(JPG)).status).toBe(403);
    }
    expect((await request(app).delete(`${RUTA}/establecimientos/3/fotos/41`)).status).toBe(401);
    expect(fotos.agregar).not.toHaveBeenCalled();
    expect(fotos.quitar).not.toHaveBeenCalled();
  });
});
