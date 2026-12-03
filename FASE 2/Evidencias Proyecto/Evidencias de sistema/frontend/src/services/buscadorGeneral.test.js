// Sugerencias del buscador general del Inicio (FS-HU-21, SC-23).
import { expect, test } from 'vitest';
import { SECCIONES } from '../components/diseno/secciones.js';
import { normalizar, sugerencias } from './buscadorGeneral.js';

const ESPECIALIDADES = ['Entrenamiento personal', 'Kinesiología', 'Nutrición', 'Psicología deportiva'];
const buscar = (texto) => sugerencias(texto, { secciones: SECCIONES, especialidades: ESPECIALIDADES });
const titulos = (texto) => buscar(texto).map((s) => s.titulo);

test('normaliza mayúsculas y tildes', () => {
  expect(normalizar('  Clínica ÁGIL ')).toBe('clinica agil');
});

test('lleva a las secciones por su nombre o por palabras relacionadas', () => {
  expect(buscar('perfil')[0]).toMatchObject({ tipo: 'seccion', titulo: 'Mi perfil', ruta: '/perfil' });
  expect(buscar('chat ia')[0]).toMatchObject({ titulo: 'Asistente IA', ruta: '/asistente' });
  // Desde FS-HU-07 el asistente está disponible: ya no se marca como «Próximamente».
  expect(buscar('chat ia')[0].proximamente).toBeFalsy();
  expect(buscar('IA')[0].titulo).toBe('Asistente IA');
  expect(buscar('reservas')[0]).toMatchObject({ titulo: 'Mis citas', ruta: '/citas' });
  // Los centros de salud salieron de FitSearch (30-11-2026, SC-50): «clínica» ya no lleva a una sección.
  expect(buscar('CLÍNICA').some((s) => s.titulo === 'Centros de salud')).toBe(false);
  expect(buscar('piscina')[0].titulo).toBe('Gimnasios');
  expect(buscar('gym')[0].titulo).toBe('Gimnasios');
  expect(buscar('dieta')[0].titulo).toBe('Comidas');
  expect(buscar('guardados')[0].titulo).toBe('Favoritos');
});

test('si una palabra calza con varias opciones las ofrece todas, primero la que calza mejor (SC-49: también las acciones)', () => {
  expect(titulos('salud')).toEqual([
    'Mi perfil', 'Mi información de salud', 'Buscar «salud» en profesionales', 'Preguntarle al asistente IA: «salud»',
  ]);
});

test('ofrece las especialidades del directorio y siempre, al final, buscar en profesionales', () => {
  const resultado = buscar('nutri');
  expect(resultado.find((s) => s.tipo === 'especialidad')).toMatchObject({
    titulo: 'Ver profesionales de Nutrición', ruta: '/profesionales?especialidad=Nutrici%C3%B3n',
  });
  expect(resultado.at(-2)).toMatchObject({ tipo: 'busqueda', titulo: 'Buscar «nutri» en profesionales', ruta: '/profesionales?q=nutri' });
  expect(titulos('kine')).toEqual(['Ver profesionales de Kinesiología', 'Buscar «kine» en profesionales', 'Preguntarle al asistente IA: «kine»']);
});

test('sin coincidencias o con una sola letra ofrece buscar en profesionales y, aparte, preguntar al asistente; vacío no ofrece nada', () => {
  expect(titulos('dolor de rodilla')).toEqual(['Buscar «dolor de rodilla» en profesionales', 'Preguntarle al asistente IA: «dolor de rodilla»']);
  expect(buscar('dolor de rodilla').at(-1)).toMatchObject({ tipo: 'asistente', ruta: '/asistente/nuevo?pregunta=dolor%20de%20rodilla' });
  expect(titulos('p')).toEqual(['Buscar «p» en profesionales', 'Preguntarle al asistente IA: «p»']);
  expect(buscar('   ')).toEqual([]);
});

// SC-49 (feedback de usuaria): busca en toda la app, no solo secciones.
test('ofrece acciones concretas: bajar de peso, calcular gramos, anular una hora, recetas', () => {
  expect(buscar('bajar de peso')[0]).toMatchObject({ tipo: 'accion', titulo: 'Bajar de peso: mi meta de peso', ruta: '/comidas?seccion=plan' });
  expect(buscar('calcular gramos')[0]).toMatchObject({ titulo: 'Registrar lo que comí', ruta: '/comidas?seccion=comidas' });
  expect(buscar('anular hora')[0]).toMatchObject({ titulo: 'Anular una hora', ruta: '/citas?grupo=proximas&accion=anular' });
  expect(buscar('receta')[0]).toMatchObject({ titulo: 'Mis documentos médicos', ruta: '/citas?grupo=historial' });
  expect(buscar('cambiar de cuenta')[0]).toMatchObject({ titulo: 'Cambiar de cuenta', ruta: '#cambiar-cuenta' });
});

test('responde con los datos de la persona: próxima cita, peso, calorías y agua', () => {
  const datos = {
    citas: [{ profesional: 'Camila Rojas', fecha: '2026-11-28', hora: '15:00' }],
    plan: { historialPeso: { pesos: [{ fecha: '2026-11-01', pesoKg: 80 }, { fecha: '2026-11-27', pesoKg: 77.7 }] } },
    dia: { consumo: { calorias: 1250 }, objetivo: { calorias: 2000 } },
    agua: { totalMl: 1500, metaMl: 2000 },
  };
  const conDatos = (texto) => sugerencias(texto, { secciones: SECCIONES, datos })[0];
  expect(conDatos('mi próxima cita')).toMatchObject({ tipo: 'dato', titulo: 'Tu próxima cita: Camila Rojas · sábado 28 de noviembre, 15:00', ruta: '/citas' });
  expect(conDatos('cuánto peso he bajado')).toMatchObject({ tipo: 'dato', titulo: 'Desde el domingo 1 de noviembre has bajado 2,3 kg (hoy 77,7 kg)' });
  expect(conDatos('calorías de hoy').titulo).toBe('Hoy llevas 1.250 de 2.000 kcal');
  expect(conDatos('agua').titulo).toBe('Hoy llevas 1.500 ml de agua de 2.000 ml');
  expect(sugerencias('mi próxima cita', { secciones: SECCIONES, datos: { citas: [] } })[0].titulo).toBe('No tienes citas próximas');
});
