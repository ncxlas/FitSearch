// Contenido del administrador (FS-HU-30): especialidades, alimentos y establecimientos (desde el 30-11-2026, SC-50, solo
// gimnasios). La API usa `activo` en los tres catálogos (en la tabla de especialidades la columna se llama `activa`).
const { Prisma } = require('@prisma/client');
const modelo = require('../models/contenido.model');
const { urlFoto } = require('./fotoGimnasio.service');

// Prisma puede entregar una columna JSON ya leída o como texto, según la consulta.
const json = (valor) => (typeof valor === 'string' ? JSON.parse(valor) : valor ?? null);
const OPCIONALES = ['instagram', 'descripcion', 'telefono', 'whatsapp', 'sitioWeb', 'facebook', 'tiktok', 'horarioNota'];
const JSON_GIMNASIO = ['horario', 'servicios', 'planes'];

const FORMATOS = {
  especialidades: ({ id, nombre, activa, enUso }) => ({ id, nombre, activo: activa, enUso }),
  alimentos: ({ id, nombre, sinonimos, calorias, proteinasG, carbohidratosG, grasasG, activo, enUso }) => ({
    id, nombre, sinonimos, calorias: Number(calorias), proteinasG: Number(proteinasG), carbohidratosG: Number(carbohidratosG),
    grasasG: Number(grasasG), activo, enUso,
  }),
  establecimientos: ({ id, nombre, comuna, direccion, ubicacionLat, ubicacionLng, activo, enUso, fotos = [], ...ficha }) => ({
    id, nombre, comuna, direccion, ubicacionLat: Number(ubicacionLat), ubicacionLng: Number(ubicacionLng), activo, enUso,
    ...Object.fromEntries(OPCIONALES.map((campo) => [campo, ficha[campo] ?? null])),
    horario: json(ficha.horario), servicios: json(ficha.servicios) ?? [], planes: json(ficha.planes) ?? [],
    fotos: fotos.map((foto) => ({ id: foto.id, url: urlFoto(foto.id) })),
  }),
};
// Datos que se guardan de cada catálogo; el resto del cuerpo se ignora.
const CAMPOS = {
  especialidades: ['nombre'],
  alimentos: ['nombre', 'sinonimos', 'calorias', 'proteinasG', 'carbohidratosG', 'grasasG'],
  establecimientos: ['nombre', 'comuna', 'direccion', 'ubicacionLat', 'ubicacionLng', ...OPCIONALES, ...JSON_GIMNASIO],
};
// Lo opcional del gimnasio (Instagram desde el 11-11-2026; el resto, SC-50): vacío se guarda como NULL, y un horario,
// servicios o planes vacíos como NULL de la base (Prisma pide DbNull para las columnas JSON).
const datosDe = (catalogo, cuerpo) => Object.fromEntries(CAMPOS[catalogo].map((campo) => {
  const valor = cuerpo[campo];
  if (JSON_GIMNASIO.includes(campo)) return [campo, valor == null || (Array.isArray(valor) && valor.length === 0) ? Prisma.DbNull : valor];
  return [campo, OPCIONALES.includes(campo) ? (valor || null) : valor];
}));
const elemento = (catalogo, fila) => ({ elemento: FORMATOS[catalogo](fila) });

async function listar(catalogo, parametros) {
  const { filas, total } = await modelo.listar(catalogo, parametros);
  return { resultados: filas.map(FORMATOS[catalogo]), total, pagina: parametros.pagina, totalPaginas: Math.ceil(total / parametros.limite) };
}
const crear = async (catalogo, cuerpo) => elemento(catalogo, await modelo.crear(catalogo, datosDe(catalogo, cuerpo)));
const actualizar = async (catalogo, id, cuerpo) => elemento(catalogo, await modelo.actualizar(catalogo, id, datosDe(catalogo, cuerpo)));
const cambiarEstado = async (catalogo, id, activo) => elemento(catalogo, await modelo.cambiarEstado(catalogo, id, activo));
const eliminar = (catalogo, id) => modelo.eliminar(catalogo, id);

module.exports = { listar, crear, actualizar, cambiarEstado, eliminar };
