// Comprobación con MySQL real de las mejoras del feedback de usuaria (SC-49, 27-11-2026): «Otra» condición médica, RUT
// único pedido al reservar, confirmación de asistencia, comidas por unidad casera, «Mis documentos» (también por el chat)
// y varios lugares de atención con agenda por lugar y búsqueda por el lugar más cercano. Crea cuentas temporales y las
// borra al final. Los correos no salen y la geocodificación se simula (no consulta servicios externos).
// Uso: npm run test:mysql:feedback
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = path.resolve(__dirname, '..');
require(path.join(base, 'node_modules/dotenv')).config({ path: path.join(base, '.env'), quiet: true });
process.env.SMTP_USUARIO = '';
process.env.SMTP_CONTRASENA = '';
const carpetaDocumentos = fs.mkdtempSync(path.join(os.tmpdir(), 'fitsearch-feedback-'));
process.env.DOCUMENTS_STORAGE_DIR = carpetaDocumentos;
const infoOriginal = console.info;
console.info = (texto, ...resto) => (String(texto).startsWith('[correo sin SMTP') ? undefined : infoOriginal(texto, ...resto));
const prisma = require(path.join(base, 'src/models/prisma'));
const request = require(path.join(base, 'node_modules/supertest'));
const jwt = require(path.join(base, 'node_modules/jsonwebtoken'));
const geocodificacion = require(path.join(base, 'src/services/geocodificacion.service'));
const correo = require(path.join(base, 'src/services/correo.service'));
const app = require(path.join(base, 'src/app'));
const { digitoVerificador } = require(path.join(base, 'src/utils/rut'));
const { fechaEnChile, sumarDias } = require(path.join(base, 'src/utils/fechaChile'));

// San Antonio (el otro lugar) y Melipilla (el principal), sin consultar Nominatim.
geocodificacion.ubicar = async () => ({ lat: -33.5927, lng: -71.6127, precision: 'exacta' });
correo.enviarAviso = async () => {};

const creados = [];
const comprobaciones = [];
const token = (u) => jwt.sign({ rol: u.rol.nombre, versionSesion: 0 }, process.env.JWT_SECRET, { subject: String(u.id), expiresIn: '10m' });
const api = (u, metodo, ruta, cuerpo) => request(app)[metodo](`/api${ruta}`).set('Authorization', `Bearer ${token(u)}`).send(cuerpo);
async function check(nombre, peticion, estado) {
  const r = await peticion;
  assert.equal(r.status, estado, `${nombre}: ${JSON.stringify(r.body)}`);
  comprobaciones.push(nombre);
  return r.body;
}
const ok = (nombre, condicion, detalle = '') => { assert.ok(condicion, `${nombre} ${detalle}`); comprobaciones.push(nombre); };
const esperar = (ms) => new Promise((listo) => { setTimeout(listo, ms); });
// RUT válido y al azar (cuerpo de 8 dígitos que empieza en 4), para no chocar con datos de la base local.
const rutAlAzar = () => { const cuerpo = String(40000000 + Math.floor(Math.random() * 9999999)); return `${cuerpo}-${digitoVerificador(cuerpo)}`; };
const PDF = Buffer.from('%PDF-1.4\n% documento de prueba FitSearch\n');

(async () => {
  try {
    async function crear(rol) {
      const u = await prisma.usuario.create({
        data: {
          nombre: `Prueba feedback ${rol} ${creados.length}`,
          correo: `qa-feedback-${Date.now()}-${creados.length}@example.test`,
          rolConfirmado: true,
          rol: { connect: { nombre: rol } },
          ...(rol === 'profesional' && {
            profesional: { create: { especialidad: 'Nutrición', comuna: 'Melipilla', direccion: 'Ortúzar 450', modalidad: 'presencial', ubicacionLat: -33.686, ubicacionLng: -71.215 } },
          }),
        },
        include: { rol: true, profesional: true },
      });
      creados.push(u.id);
      return u;
    }
    const p = await crear('profesional');
    const ana = await crear('usuario');
    const beto = await crear('usuario');
    const hoy = fechaEnChile();
    const dia = sumarDias(hoy, 3);

    // ---------- «Otra» condición médica ----------
    await check('salud: guarda la otra condición', api(ana, 'put', '/perfil/salud', {
      condicionesMedicas: ['otra'], condicionOtra: 'Migraña crónica', tomaMedicamentos: false, medicamentos: [], alergias: ['ninguna'],
    }), 200);
    ok('salud: condicion_otra en la base', (await prisma.informacionSalud.findUnique({ where: { usuarioId: ana.id } })).condicionOtra === 'Migraña crónica');

    // ---------- Varios lugares de atención ----------
    const { lugar } = await check('lugares: agrega San Antonio', api(p, 'post', '/profesionales/mi-ficha/lugares', { nombre: 'Consulta San Antonio', comuna: 'San Antonio', direccion: 'Av. Barros Luco 1500' }), 201);
    const enLugar = await check('lugares: publica un horario en San Antonio', api(p, 'post', '/disponibilidades', { fecha: dia, horaInicio: '10:00', horaFin: '11:00', ubicacionId: lugar.id }), 201);
    ok('lugares: el horario guarda su lugar', enLugar.horario.ubicacionId === lugar.id);
    await check('lugares: no choca con el mismo horario en el lugar principal', api(p, 'post', '/disponibilidades', { fecha: dia, horaInicio: '10:30', horaFin: '11:30' }), 409);
    const principal = await check('lugares: publica en el principal a otra hora', api(p, 'post', '/disponibilidades', { fecha: dia, horaInicio: '12:00', horaFin: '13:00' }), 201);
    await check('lugares: no acepta el lugar de otro profesional', api(p, 'post', '/disponibilidades', { fecha: dia, horaInicio: '15:00', horaFin: '16:00', ubicacionId: 999999 }), 400);
    const semana = await check('lugares: la semana trae los lugares', api(p, 'get', `/agenda/semana?desde=${dia}`), 200);
    ok('lugares: principal y San Antonio en la semana', semana.lugares.length === 2 && semana.lugares[1].id === lugar.id);
    // Cerca de San Antonio, la distancia es la del otro lugar (no la de Melipilla, a ~50 km).
    const cerca = await check('buscador: distancia al lugar más cercano', api(ana, 'get', `/profesionales?lat=-33.593&lng=-71.613&orden=cercania&distancia=5`), 200);
    const encontrado = cerca.profesionales.find((x) => x.id === p.profesional.id);
    ok('buscador: aparece a menos de 5 km por su otro lugar', encontrado && encontrado.distanciaKm < 5, JSON.stringify(encontrado?.distanciaKm));
    ok('buscador: la tarjeta trae sus lugares', encontrado.lugares.length === 1 && encontrado.lugares[0].comuna === 'San Antonio');
    const porComuna = await check('buscador: filtro por la comuna del otro lugar', api(ana, 'get', '/profesionales?comuna=San%20Antonio'), 200);
    ok('buscador: lo encuentra por San Antonio', porComuna.profesionales.some((x) => x.id === p.profesional.id));
    const filtros = await check('buscador: filtros', api(ana, 'get', '/profesionales/filtros'), 200);
    ok('buscador: San Antonio entre las comunas', filtros.comunas.includes('San Antonio'));
    const horas = await check('reserva: horas con su lugar', api(ana, 'get', `/profesionales/${p.profesional.id}/disponibilidades`), 200);
    ok('reserva: cada hora dice su lugar', horas.horarios.some((h) => h.ubicacionId === lugar.id) && horas.horarios.some((h) => h.ubicacionId === null));
    await check('lugares: no se quita con horarios por venir', api(p, 'delete', `/profesionales/mi-ficha/lugares/${lugar.id}`), 409);

    // ---------- RUT al reservar ----------
    const mensaje = 'Necesito una evaluación nutricional inicial';
    const sinRut = await check('rut: sin RUT no reserva', api(ana, 'post', '/reservas', { disponibilidadId: enLugar.horario.id, mensaje, primeraVisita: true }), 400);
    ok('rut: motivo rut_requerido', sinRut.detalles?.motivo === 'rut_requerido');
    const rutAna = rutAlAzar();
    const { reserva } = await check('rut: con RUT reserva y lo guarda', api(ana, 'post', '/reservas', { disponibilidadId: enLugar.horario.id, mensaje, primeraVisita: true, rut: rutAna.replace(/^(\d{2})(\d{3})/, '$1.$2.') }), 201);
    ok('rut: guardado sin puntos y con guion', (await prisma.datosCuenta.findUnique({ where: { usuarioId: ana.id } })).rut === rutAna);
    ok('rut: la reserva dice su lugar', reserva.lugar?.comuna === 'San Antonio');
    await check('rut: otra cuenta de usuario no puede usar el mismo RUT', api(beto, 'post', '/reservas', { disponibilidadId: principal.horario.id, mensaje, primeraVisita: true, rut: rutAna }), 409);
    await check('rut: tampoco desde su información personal', api(beto, 'put', '/perfil/cuenta', { rut: rutAna }), 409);
    const semanaConReserva = await check('rut: el profesional lo ve en su agenda', api(p, 'get', `/agenda/semana?desde=${dia}`), 200);
    ok('rut: RUT del paciente en el horario', semanaConReserva.horarios.find((h) => h.id === enLugar.horario.id)?.reserva?.usuario?.rut === rutAna);

    // ---------- Confirmar asistencia ----------
    await check('asistencia: pendiente aún no se confirma', api(ana, 'post', `/reservas/${reserva.id}/asistencia`), 409);
    await check('asistencia: el profesional confirma la cita', api(p, 'patch', `/reservas/${reserva.id}`, { estado: 'confirmada' }), 200);
    const confirmada = await check('asistencia: la persona confirma que asistirá', api(ana, 'post', `/reservas/${reserva.id}/asistencia`), 200);
    ok('asistencia: queda registrada', Boolean(confirmada.reserva.asistenciaConfirmada));
    await check('asistencia: repetir no falla', api(ana, 'post', `/reservas/${reserva.id}/asistencia`), 200);
    await check('asistencia: otra cuenta no puede confirmarla', api(beto, 'post', `/reservas/${reserva.id}/asistencia`), 404);
    await esperar(300);
    const chat = await prisma.chatCita.findFirst({ where: { usuarioId: ana.id, profesionalId: p.profesional.id }, include: { mensajes: true } });
    ok('asistencia: un solo mensaje automático al profesional', chat?.mensajes.filter((m) => m.texto.startsWith('✅ Confirmo mi asistencia')).length === 1);

    // ---------- Comidas por unidad casera ----------
    const arroz = await prisma.alimento.findFirst({ where: { nombre: 'Arroz blanco cocido' } });
    const plato = await check('unidades: registra 1,5 platos de arroz', api(ana, 'post', '/comidas', { momento: 'almuerzo', alimentoId: arroz.id, unidad: 'plato', cantidad: 1.5 }), 201);
    ok('unidades: usa la medida del alimento (200 g por plato)', plato.registro.gramos === 300 && plato.registro.unidad === 'plato' && plato.registro.cantidad === 1.5);
    await check('unidades: ajusta y recuerda su plato', api(ana, 'post', '/comidas', { momento: 'cena', alimentoId: arroz.id, unidad: 'plato', cantidad: 1, gramosPorUnidad: 180, recordar: true }), 201);
    const busqueda = await check('unidades: la búsqueda trae su medida', api(ana, 'get', '/comidas/alimentos?q=arroz%20blanco'), 200);
    ok('unidades: medida propia primero', busqueda.alimentos.find((x) => x.id === arroz.id)?.medidas?.plato?.origen === 'propia');

    // ---------- Mis documentos ----------
    const subido = await check('documentos: sube un PDF', request(app).post('/api/documentos?tipo=receta&titulo=Receta%20vitamina%20D&emisor=Dr.%20Soto&nombre=receta.pdf')
      .set('Authorization', `Bearer ${token(ana)}`).set('Content-Type', 'application/octet-stream').send(PDF), 201);
    const archivo = await request(app).get(`/api/documentos/${subido.documento.id}/archivo`).set('Authorization', `Bearer ${token(ana)}`).buffer(true).parse((res, fin) => { const partes = []; res.on('data', (d) => partes.push(d)); res.on('end', () => fin(null, Buffer.concat(partes))); });
    ok('documentos: se descarga igual', archivo.status === 200 && Buffer.compare(archivo.body, PDF) === 0);
    await check('documentos: otra cuenta no lo ve', api(beto, 'get', `/documentos/${subido.documento.id}/archivo`), 404);
    const enviado = await check('documentos: el profesional envía una licencia por el chat', request(app).post(`/api/chats/${chat.id}/documentos?tipo=licencia&titulo=Licencia%203%20d%C3%ADas&nombre=licencia.pdf`)
      .set('Authorization', `Bearer ${token(p)}`).set('Content-Type', 'application/pdf').send(PDF), 201);
    const guardado = await check('documentos: la persona lo guarda', api(ana, 'post', `/chats/${chat.id}/mensajes/${enviado.mensaje.id}/guardar-documento`), 201);
    ok('documentos: queda con el profesional como emisor', guardado.documento.origen === 'chat' && guardado.documento.profesional?.id === p.profesional.id);
    await check('documentos: no se guarda dos veces', api(ana, 'post', `/chats/${chat.id}/mensajes/${enviado.mensaje.id}/guardar-documento`), 409);
    const lista = await check('documentos: lista de la persona', api(ana, 'get', '/documentos'), 200);
    ok('documentos: dos documentos y el profesional para elegir', lista.documentos.length === 2 && lista.profesionales.some((x) => x.id === p.profesional.id));
    await check('documentos: elimina uno', api(ana, 'delete', `/documentos/${subido.documento.id}`), 200);
    ok('documentos: archivos en la carpeta temporal', fs.readdirSync(carpetaDocumentos).length === 2);

    console.log(JSON.stringify({ fecha: hoy, mysqlReal: true, total: comprobaciones.length, comprobaciones, limpieza: 'Solo cuentas, lugares, horarios, reservas, chats, comidas y documentos temporales', correoSimulado: true, geocodificacionSimulada: true }));
  } finally {
    const profesionales = (await prisma.profesional.findMany({ where: { usuarioId: { in: creados } }, select: { id: true } })).map((x) => x.id);
    await prisma.documentoUsuario.deleteMany({ where: { usuarioId: { in: creados } } });
    await prisma.chatCita.deleteMany({ where: { profesionalId: { in: profesionales } } });
    await prisma.reserva.deleteMany({ where: { disponibilidad: { profesionalId: { in: profesionales } } } });
    await prisma.disponibilidad.deleteMany({ where: { profesionalId: { in: profesionales } } });
    await prisma.ubicacionProfesional.deleteMany({ where: { profesionalId: { in: profesionales } } });
    await prisma.registroComida.deleteMany({ where: { usuarioId: { in: creados } } });
    await prisma.usuario.deleteMany({ where: { id: { in: creados } } });
    await prisma.$disconnect();
    fs.rmSync(carpetaDocumentos, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
