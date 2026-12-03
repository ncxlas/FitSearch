import { useEffect, useState } from 'react';
import reglas from '@shared/reglas.json';

// Horario de un gimnasio (SC-50, 30-11-2026): «Abierto ahora · cierra a las 22:00» o «Cerrado · abre mañana a las 06:00»,
// y la tabla de la semana. Se calcula con la hora de Chile, no con la del dispositivo, porque los gimnasios están en
// Chile. Cada día es null (cerrado), { todoElDia: true } o { abre, cierra }; si cierra antes de abrir, cierra al día
// siguiente (06:00 a 01:00).
const { dias } = reglas.contenido.establecimiento;
const ZONA = 'America/Santiago';
const DIA = 24 * 60;
const SEMANA = 7 * DIA;
// Orden de Date.getDay(): el domingo es el 0.
const CLAVES = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const NOMBRE = Object.fromEntries(dias.map(({ valor, etiqueta }) => [valor, etiqueta.toLowerCase()]));
const EN_INGLES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Día de la semana (0 = domingo) y minuto del día en Chile.
export function ahoraEnChile(fecha = new Date()) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(fecha).map(({ type, value }) => [type, value]));
  return { dia: EN_INGLES.indexOf(partes.weekday), minuto: (Number(partes.hour) % 24) * 60 + Number(partes.minute) };
}

const aMinutos = (hora) => { const [h, m] = hora.split(':').map(Number); return h * 60 + m; };
const aHora = (minuto) => {
  const valor = ((minuto % DIA) + DIA) % DIA;
  return `${String(Math.floor(valor / 60)).padStart(2, '0')}:${String(valor % 60).padStart(2, '0')}`;
};
// «a la 01:00», «a las 22:00».
const aLas = (minuto) => `${aHora(minuto).startsWith('01:') ? 'a la' : 'a las'} ${aHora(minuto)}`;

// Tramos abiertos de la semana en minutos desde el domingo 00:00, unidos cuando se tocan (dos días de 24 horas
// seguidos son un solo tramo). Cada tramo también se repite una semana antes y una después, para cruzar el domingo.
function tramosDe(horario) {
  const tramos = [];
  CLAVES.forEach((clave, indice) => {
    const dia = horario[clave];
    if (!dia) return;
    const base = indice * DIA;
    if (dia.todoElDia) { tramos.push([base, base + DIA]); return; }
    const abre = aMinutos(dia.abre);
    const cierra = aMinutos(dia.cierra);
    tramos.push([base + abre, base + (cierra > abre ? cierra : cierra + DIA)]);
  });
  const todos = [-SEMANA, 0, SEMANA].flatMap((corrimiento) => tramos.map(([inicio, fin]) => [inicio + corrimiento, fin + corrimiento]))
    .sort((a, b) => a[0] - b[0]);
  return todos.reduce((unidos, tramo) => {
    const ultimo = unidos.at(-1);
    if (ultimo && tramo[0] <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], tramo[1]);
    else unidos.push([...tramo]);
    return unidos;
  }, []);
}

// Nada (hoy), «mañana» o «el miércoles» según cuántos días faltan. La medianoche cuenta como el final del día que
// termina: un gimnasio que cierra a las 00:00 «cierra a las 00:00», no «mañana».
function cuando(minuto, ahora, { esCierre = false } = {}) {
  const momento = esCierre && minuto % DIA === 0 ? minuto - 1 : minuto;
  const faltan = Math.floor(momento / DIA) - Math.floor(ahora / DIA);
  if (faltan === 0) return '';
  if (faltan === 1) return 'mañana ';
  return `el ${NOMBRE[CLAVES[((Math.floor(momento / DIA) % 7) + 7) % 7]]} `;
}

// { abierto, texto } o null si el gimnasio no informa su horario.
export function estadoHorario(horario, fecha = new Date()) {
  if (!horario) return null;
  const { dia, minuto } = ahoraEnChile(fecha);
  const ahora = dia * DIA + minuto;
  const tramos = tramosDe(horario);
  const actual = tramos.find(([inicio, fin]) => inicio <= ahora && ahora < fin);
  if (actual) {
    if (actual[1] - ahora > SEMANA) return { abierto: true, texto: 'Abierto las 24 horas' };
    return { abierto: true, texto: `Abierto · cierra ${cuando(actual[1], ahora, { esCierre: true })}${aLas(actual[1])}` };
  }
  const siguiente = tramos.find(([inicio]) => inicio > ahora);
  if (!siguiente) return { abierto: false, texto: 'Cerrado' };
  return { abierto: false, texto: `Cerrado · abre ${cuando(siguiente[0], ahora)}${aLas(siguiente[0])}` };
}

// Filas de la semana, de lunes a domingo, con el día de hoy marcado.
export function semanaDe(horario, fecha = new Date()) {
  const hoy = CLAVES[ahoraEnChile(fecha).dia];
  return dias.map(({ valor, etiqueta }) => {
    const dia = horario?.[valor];
    let texto = 'Cerrado';
    if (dia?.todoElDia) texto = 'Abierto las 24 horas';
    else if (dia) texto = `${dia.abre} a ${dia.cierra}`;
    return { valor, etiqueta, texto, abierto: Boolean(dia), hoy: valor === hoy };
  });
}

// La hora cambia mientras la página está abierta: «Abierto» pasa a «Cerrado» sin recargar.
export function useAhora(intervalo = 60000) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), intervalo);
    return () => clearInterval(reloj);
  }, [intervalo]);
  return ahora;
}
