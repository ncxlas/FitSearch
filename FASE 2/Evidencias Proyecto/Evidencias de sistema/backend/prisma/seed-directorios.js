// Cubre las comunas sin resultados con fichas ficticias de desarrollo.
require('dotenv').config({ quiet: true });
const { randomUUID } = require('node:crypto');
const prisma = require('../src/models/prisma');
const profesional = require('../src/models/profesional.model');
const establecimiento = require('../src/models/establecimiento.model');
const { regiones } = require('../../shared/regiones.json');
const { ubicarComuna } = require('../src/utils/regiones');

// Coordenadas comunales referenciales para el mapa de demostración.
// Fuente: https://github.com/altazor-1967/Comunas-de-Chile/blob/master/Latitud%20-%20Longitud%20Chile.csv
const coordenadas = require('./coordenadas-demo.json');
const comunas = regiones.flatMap((region) => region.comunas);
const sinCobertura = (guardadas) => {
  const cubiertas = new Set(guardadas.map((comuna) => ubicarComuna(comuna)?.comuna));
  return comunas.filter((comuna) => !cubiertas.has(comuna));
};

function ubicacion(comuna) {
  const [ubicacionLat, ubicacionLng] = coordenadas[comuna];
  return { comuna, ubicacionLat, ubicacionLng, direccion: `Ubicación referencial en ${comuna}` };
}

async function completarCobertura(db) {
  const rol = await db.rol.findUnique({ where: { nombre: 'profesional' } });
  if (!rol) throw new Error('Ejecuta primero npm run db:seed para cargar los roles.');

  const comunasProfesionales = sinCobertura((await profesional.filtros(db)).comunas);
  const comunasGimnasios = sinCobertura(await establecimiento.comunas(db));

  for (const comuna of comunasProfesionales) {
    await db.usuario.create({ data: {
      nombre: `Profesional de prueba · ${comuna}`,
      correo: `cobertura-demo-${randomUUID()}@example.test`,
      rolId: rol.id,
      rolConfirmado: true,
      profesional: { create: {
        especialidad: 'Entrenamiento personal',
        modalidad: 'presencial',
        descripcion: 'Ficha ficticia para probar el directorio. El punto del mapa es referencial.',
        ...ubicacion(comuna),
      } },
    } });
  }

  const gimnasios = comunasGimnasios.map((comuna) => ({
    nombre: `Gimnasio de prueba · ${comuna}`,
    descripcion: 'Gimnasio ficticio para probar el directorio. El punto del mapa es referencial.',
    tipo: 'Gimnasio',
    ...ubicacion(comuna),
  }));
  if (gimnasios.length) await db.establecimiento.createMany({ data: gimnasios });

  return { profesionales: comunasProfesionales.length, gimnasios: gimnasios.length };
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Los datos de demostración son solo para desarrollo.');
  const { profesionales, gimnasios } = await prisma.$transaction(completarCobertura, {
    isolationLevel: 'Serializable', timeout: 60_000,
  });
  console.log(`Datos de prueba agregados: ${profesionales} profesionales y ${gimnasios} gimnasios.`);
}

if (require.main === module) {
  main()
    .catch((error) => { console.error(error.message); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}

module.exports = completarCobertura;
