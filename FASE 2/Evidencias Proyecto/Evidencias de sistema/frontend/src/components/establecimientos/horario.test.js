// Horario del gimnasio (SC-50): «Abierto ahora» con la hora de Chile, cierres después de medianoche, 24 horas y la tabla
// de la semana. En noviembre Chile continental está en horario de verano (UTC-3).
import { expect, test } from 'vitest';
import { ahoraEnChile, estadoHorario, semanaDe } from './horario.js';

const enChile = (fechaHora) => new Date(`${fechaHora}-03:00`);
const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
const semana = (dia, excepciones = {}) => ({ ...Object.fromEntries(DIAS.map((clave) => [clave, dia])), ...excepciones });
const HABIL = { abre: '06:00', cierra: '22:00' };

test('lee el día y la hora de Chile, no los del dispositivo', () => {
  // 30-11-2026 es lunes: 02:30 UTC del martes 1 son las 23:30 del lunes en Chile.
  expect(ahoraEnChile(new Date('2026-12-01T02:30:00Z'))).toEqual({ dia: 1, minuto: 23 * 60 + 30 });
  expect(ahoraEnChile(enChile('2026-11-29T08:05'))).toEqual({ dia: 0, minuto: 8 * 60 + 5 });
});

test('sin horario informado no muestra nada', () => {
  expect(estadoHorario(null)).toBeNull();
  expect(estadoHorario(undefined)).toBeNull();
});

test('abierto dice hasta qué hora, y cerrado cuándo vuelve a abrir', () => {
  const horario = semana(HABIL, { sab: { abre: '09:00', cierra: '14:00' }, dom: null });
  expect(estadoHorario(horario, enChile('2026-11-30T10:00'))).toEqual({ abierto: true, texto: 'Abierto · cierra a las 22:00' });
  expect(estadoHorario(horario, enChile('2026-11-30T05:59'))).toEqual({ abierto: false, texto: 'Cerrado · abre a las 06:00' });
  expect(estadoHorario(horario, enChile('2026-11-30T22:00'))).toEqual({ abierto: false, texto: 'Cerrado · abre mañana a las 06:00' });
  // Sábado en la tarde: el domingo cierra, así que abre el lunes.
  expect(estadoHorario(horario, enChile('2026-12-05T15:00'))).toEqual({ abierto: false, texto: 'Cerrado · abre el lunes a las 06:00' });
});

test('un cierre después de medianoche sigue abierto la madrugada siguiente, y la medianoche es «hoy»', () => {
  const horario = semana(null, { vie: { abre: '18:00', cierra: '01:00' }, lun: { abre: '06:00', cierra: '00:00' } });
  expect(estadoHorario(horario, enChile('2026-12-04T23:30')).texto).toBe('Abierto · cierra mañana a la 01:00');
  expect(estadoHorario(horario, enChile('2026-12-05T00:30'))).toEqual({ abierto: true, texto: 'Abierto · cierra a la 01:00' });
  expect(estadoHorario(horario, enChile('2026-12-05T01:00')).abierto).toBe(false);
  expect(estadoHorario(horario, enChile('2026-11-30T20:00')).texto).toBe('Abierto · cierra a las 00:00');
});

test('24 horas toda la semana, y dos días de 24 horas seguidos se leen como un solo tramo', () => {
  expect(estadoHorario(semana({ todoElDia: true }), enChile('2026-11-30T03:00'))).toEqual({ abierto: true, texto: 'Abierto las 24 horas' });
  const finDeSemana = semana(HABIL, { sab: { todoElDia: true }, dom: { todoElDia: true } });
  // El sábado al mediodía sigue abierto hasta que termina el domingo: el lunes recién abre a las 06:00. La medianoche
  // es del día que termina, así que «cierra mañana a las 00:00».
  expect(estadoHorario(finDeSemana, enChile('2026-12-05T12:00')).texto).toBe('Abierto · cierra mañana a las 00:00');
  expect(estadoHorario(finDeSemana, enChile('2026-12-06T23:00')).texto).toBe('Abierto · cierra a las 00:00');
});

test('la semana va de lunes a domingo y marca el día de hoy', () => {
  const horario = semana(HABIL, { sab: { todoElDia: true }, dom: null });
  const filas = semanaDe(horario, enChile('2026-12-06T10:00'));
  expect(filas.map(({ etiqueta, texto }) => `${etiqueta}: ${texto}`)).toEqual([
    'Lunes: 06:00 a 22:00', 'Martes: 06:00 a 22:00', 'Miércoles: 06:00 a 22:00', 'Jueves: 06:00 a 22:00', 'Viernes: 06:00 a 22:00',
    'Sábado: Abierto las 24 horas', 'Domingo: Cerrado',
  ]);
  expect(filas.filter(({ hoy }) => hoy).map(({ valor }) => valor)).toEqual(['dom']);
});
