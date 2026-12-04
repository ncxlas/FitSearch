// Ficha completa del gimnasio (SC-50, 30-11-2026) contra MySQL real: columnas JSON (horario, servicios, planes) que se
// guardan, se leen y se vacían como NULL; el filtro por servicio con JSON_CONTAINS; la portada en la lista; las fotos en
// MEDIUMBLOB con su orden, su máximo y su borrado en cascada; y que la tabla ya no tiene categoría. Usa gimnasios
// temporales que se eliminan al terminar. Desde el 01-12-2026, también los gimnasios de Google Maps, su calificación y el
// orden «Mejor evaluados». Uso: npm run test:mysql:gimnasios
const path = require('node:path');
const assert = require('node:assert/strict');
const base = path.resolve(__dirname, '..');
require(path.join(base, 'node_modules/dotenv')).config({ path: path.join(base, '.env'), quiet: true });
const db = require(path.join(base, 'src/models/prisma'));
const contenido = require(path.join(base, 'src/services/contenido.service'));
const directorio = require(path.join(base, 'src/services/establecimiento.service'));
const fotos = require(path.join(base, 'src/services/fotoGimnasio.service'));
const completarCobertura = require('../prisma/seed-directorios');
const profesionales = require('../src/models/profesional.model');
const gimnasios = require('../src/models/establecimiento.model');
const { ubicarComuna } = require('../src/utils/regiones');

const marca = Date.now();
const resultado = [];
const creados = [];
const comprobar = (caso, real, esperado) => { assert.deepEqual(real, esperado, caso); resultado.push(`OK  ${caso}`); };
const estado = (promesa) => promesa.then(() => 'ok', (e) => e.estado ?? e.message);
const jpg = (relleno) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, relleno)]);

const HORARIO = {
  lun: { abre: '06:00', cierra: '22:00' }, mar: { abre: '06:00', cierra: '22:00' }, mie: { abre: '06:00', cierra: '22:00' },
  jue: { abre: '06:00', cierra: '22:00' }, vie: { abre: '06:00', cierra: '01:00' }, sab: { todoElDia: true }, dom: null,
};
const PLANES = [{ nombre: 'Mensual', precio: 25000, detalle: 'Sala y clases' }, { nombre: 'Pase diario', precio: 5000, detalle: null }];
const datos = (nombre, extra = {}) => ({
  nombre: `${nombre} ${marca}`, comuna: 'San Antonio', direccion: `Calle QA ${marca}`, ubicacionLat: -33.5777, ubicacionLng: -71.6041,
  instagram: '', descripcion: '', telefono: '', whatsapp: '', sitioWeb: '', facebook: '', tiktok: '', horarioNota: '',
  horario: null, servicios: [], planes: [], ...extra,
});
async function crear(nombre, extra) {
  const { elemento } = await contenido.crear('establecimientos', datos(nombre, extra));
  creados.push(elemento.id);
  return elemento;
}
const enLista = async (filtros) => (await directorio.listar({ comuna: 'San Antonio', limite: 50, ...filtros })).establecimientos
  .filter(({ id }) => creados.includes(id));

async function probarCobertura() {
  const revertir = new Error('Revertir las fichas ficticias de la prueba.');
  const cobertura = async (tx) => {
    const contar = (nombres) => new Set(nombres.map((nombre) => ubicarComuna(nombre)?.comuna).filter(Boolean)).size;
    return {
      profesionales: contar((await profesionales.filtros(tx)).comunas),
      gimnasios: contar(await gimnasios.comunas(tx)),
    };
  };

  try {
    await db.$transaction(async (tx) => {
      const inicial = await cobertura(tx);
      comprobar('la carga agrega filas solo donde faltaban resultados', await completarCobertura(tx), {
        profesionales: 346 - inicial.profesionales, gimnasios: 346 - inicial.gimnasios,
      });
      comprobar('la carga cubre las 346 comunas en ambos directorios', await cobertura(tx), {
        profesionales: 346, gimnasios: 346,
      });
      comprobar('repetir la carga no duplica fichas', await completarCobertura(tx), { profesionales: 0, gimnasios: 0 });
      throw revertir;
    }, { isolationLevel: 'Serializable', timeout: 60_000 });
  } catch (error) {
    if (error !== revertir) throw error;
  }
}

(async () => {
  try {
    const columnas = (await db.$queryRaw`SHOW COLUMNS FROM establecimientos`).map(({ Field }) => Field);
    comprobar('la tabla establecimientos ya no tiene categoría y sí la ficha del gimnasio', [
      columnas.includes('categoria'), ['horario', 'servicios', 'planes', 'sitio_web', 'horario_nota'].every((c) => columnas.includes(c)),
    ], [false, true]);
    const [{ centros }] = await db.$queryRaw`SELECT COUNT(*) AS centros FROM establecimientos WHERE nombre LIKE 'Consulta de demostración%' OR nombre LIKE 'Clínica de demostración%'`;
    comprobar('los centros de salud de ejemplo ya no existen', Number(centros), 0);

    // 1) Guardar la ficha completa: las columnas JSON vuelven tal como se guardaron.
    const pacific = await crear('QA Gimnasio Pacific', {
      telefono: '+56912345678', sitioWeb: 'https://pacific.cl', horario: HORARIO, horarioNota: 'Festivos cerrado',
      servicios: ['musculacion', 'piscina'], planes: PLANES,
    });
    comprobar('la ficha guardada devuelve el horario, los servicios y los planes', [pacific.horario, pacific.servicios, pacific.planes], [HORARIO, ['musculacion', 'piscina'], PLANES]);
    const box = await crear('QA Box sin ficha');
    comprobar('un gimnasio sin ficha guarda NULL en las columnas JSON y responde listas vacías', [box.horario, box.servicios, box.planes], [null, [], []]);
    const [{ nulos }] = await db.$queryRaw`SELECT (horario IS NULL AND servicios IS NULL AND planes IS NULL) AS nulos FROM establecimientos WHERE id = ${box.id}`;
    comprobar('en MySQL son NULL de verdad, no el texto «null»', Number(nulos), 1);

    // 2) El directorio: filtro por servicio con JSON_CONTAINS y los datos de la tarjeta.
    comprobar('sin filtro aparecen los dos gimnasios temporales', (await enLista({})).map(({ id }) => id).sort(), [pacific.id, box.id].sort());
    const conPiscina = await enLista({ servicio: 'piscina' });
    comprobar('el filtro «piscina» deja solo al que la tiene', conPiscina.map(({ id }) => id), [pacific.id]);
    comprobar('la tarjeta trae el horario y los planes leídos como JSON', [conPiscina[0].horario, conPiscina[0].planes, conPiscina[0].telefono], [HORARIO, PLANES, '+56912345678']);
    comprobar('un servicio que nadie tiene no trae resultados', await enLista({ servicio: 'accesible' }), []);

    // 3) Vaciar al editar: los datos de la ficha quedan en NULL.
    const { elemento: editado } = await contenido.actualizar('establecimientos', pacific.id, datos('QA Gimnasio Pacific', { horario: null, servicios: [], planes: [] }));
    comprobar('vaciar el horario, los servicios y los planes los deja vacíos', [editado.horario, editado.servicios, editado.planes, editado.telefono], [null, [], [], null]);
    await contenido.actualizar('establecimientos', pacific.id, datos('QA Gimnasio Pacific', {
      sitioWeb: 'https://pacific.cl', horario: HORARIO, horarioNota: 'Festivos cerrado', servicios: ['musculacion', 'piscina'], planes: PLANES,
    }));

    // 4) Fotos: se guardan los bytes, la primera es la portada, se reordenan, hay un máximo y se borran con el gimnasio.
    const primera = await fotos.agregar(pacific.id, jpg(1));
    const segunda = await fotos.agregar(pacific.id, jpg(2));
    const [idUno, idDos] = segunda.fotos.map(({ id }) => id);
    comprobar('las fotos quedan en el orden en que se subieron', primera.fotos.map(({ id }) => id), [idUno]);
    comprobar('la foto se lee con sus mismos bytes y su tipo', await fotos.leer(idDos), { imagen: jpg(2), tipo: 'image/jpeg' });
    comprobar('la tarjeta usa la primera foto como portada', (await enLista({ servicio: 'piscina' }))[0].portadaUrl, `/api/establecimientos/fotos/${idUno}`);
    await fotos.ordenar(pacific.id, [idDos, idUno]);
    comprobar('al reordenar cambia la portada', (await enLista({ servicio: 'piscina' }))[0].portadaUrl, `/api/establecimientos/fotos/${idDos}`);
    const ficha = (await directorio.ficha(pacific.id)).establecimiento;
    comprobar('la ficha trae las fotos en orden y los datos completos', [ficha.fotos.map(({ id }) => id), ficha.horarioNota, ficha.sitioWeb], [[idDos, idUno], 'Festivos cerrado', 'https://pacific.cl']);
    for (let i = 3; i <= 6; i += 1) await fotos.agregar(pacific.id, jpg(i));
    comprobar('con 6 fotos la séptima responde 409', await estado(fotos.agregar(pacific.id, jpg(7))), 409);
    comprobar('una foto de otro gimnasio no se puede quitar desde este', await estado(fotos.quitar(box.id, idUno)), 404);
    await db.establecimiento.delete({ where: { id: pacific.id } });
    creados.splice(creados.indexOf(pacific.id), 1);
    comprobar('al eliminar el gimnasio se eliminan sus fotos', await db.establecimientoFoto.count({ where: { establecimientoId: pacific.id } }), 0);

    // 4) Revisión del PO del 01-12-2026: gimnasios reales de Google Maps, su calificación y «Mejor evaluados».
    const [{ deGoogle, cerrados }] = await db.$queryRaw`
      SELECT SUM(google_revisado = '2026-12-01' AND activo = true) AS deGoogle,
        SUM(nombre IN ('Gimnasio Pacific San Antonio', 'SO2 Fitness', 'EBody Llolleo')) AS cerrados
      FROM establecimientos`;
    comprobar('la migración deja los 48 gimnasios de Google Maps y ninguno de los que cerraron', [Number(deGoogle), Number(cerrados)], [48, 0]);
    const pocas = await crear('QA Gimnasio 5,0 con una reseña');
    const muchas = await crear('QA Gimnasio 4,7 con 51 reseñas');
    const sinNota = await crear('QA Gimnasio sin calificación');
    await db.establecimiento.update({ where: { id: pocas.id }, data: { calificacionGoogle: 5, resenasGoogle: 1, tipo: 'Club deportivo' } });
    await db.establecimiento.update({ where: { id: muchas.id }, data: { calificacionGoogle: 4.7, resenasGoogle: 51, googleRevisado: new Date('2026-12-01') } });
    const ordenados = (await enLista({ orden: 'calificacion' })).filter(({ id }) => [pocas.id, muchas.id, sinNota.id].includes(id));
    comprobar('«Mejor evaluados» pondera por reseñas: un 4,7 con 51 va antes que un 5,0 con una, y sin calificación al final',
      ordenados.map(({ id }) => id), [muchas.id, pocas.id, sinNota.id]);
    comprobar('la tarjeta trae el tipo, la calificación, las reseñas y la fecha de Google', [ordenados[0].calificacionGoogle, ordenados[0].resenasGoogle, ordenados[0].googleRevisado, ordenados[1].tipo],
      [4.7, 51, '2026-12-01', 'Club deportivo']);
    await contenido.actualizar('establecimientos', muchas.id, datos('QA Gimnasio 4,7 con 51 reseñas', { telefono: '+56987654321' }));
    comprobar('editar el gimnasio en Contenido no borra sus datos de Google', (await directorio.ficha(muchas.id)).establecimiento.calificacionGoogle, 4.7);
    const columnasMensajes = (await db.$queryRaw`SHOW COLUMNS FROM mensajes`).map(({ Field }) => Field);
    comprobar('cada respuesta del asistente guarda si recomendó gimnasios', columnasMensajes.includes('gimnasios'), true);

    await probarCobertura();

    console.log(resultado.join('\n'));
    console.log(`\n${resultado.length} comprobaciones correctas contra MySQL real.`);
  } catch (error) {
    console.log(resultado.join('\n'));
    console.error(`\nFALLÓ: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (creados.length) await db.establecimiento.deleteMany({ where: { id: { in: creados } } });
    await db.$disconnect();
  }
})();
