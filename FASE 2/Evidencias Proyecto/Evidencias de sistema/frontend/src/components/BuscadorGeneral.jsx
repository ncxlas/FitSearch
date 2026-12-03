import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import reglas from '@shared/reglas.json';
import Icono from './Icono.jsx';
import { SECCIONES } from './diseno/secciones.js';
import { obtenerFiltros } from '../services/profesional.service.js';
import { IDEAS, sugerencias as calcularSugerencias } from '../services/buscadorGeneral.js';
import { solicitar } from '../services/api.js';
import { obtenerAguaHoy } from '../services/agua.service.js';
import { obtenerDia, obtenerPlan } from '../services/comidas.service.js';
import { ahoraChile } from '../services/agenda.js';
import { esProxima, momentoReserva } from '../services/reservas.js';

const DETALLE = { especialidad: 'Especialidad', busqueda: 'Profesionales', asistente: 'Asistente IA', seccion: 'Ir a la sección' };

// Datos propios para responder «mi próxima cita», «cuánto peso he bajado», «calorías de hoy» o «agua» (SC-49). Cada
// consulta es independiente: si alguna falla, el buscador sigue con las demás.
async function cargarDatos() {
  const [reservas, plan, dia, agua] = await Promise.allSettled([solicitar('/reservas'), obtenerPlan(), obtenerDia(), obtenerAguaHoy()]);
  const ahora = ahoraChile();
  const valor = (resultado) => (resultado.status === 'fulfilled' ? resultado.value : undefined);
  const citas = valor(reservas)?.reservas
    ?.filter((r) => esProxima(r, ahora))
    .sort((a, b) => momentoReserva(a).localeCompare(momentoReserva(b)))
    .map((r) => ({ profesional: r.profesional.nombre, fecha: r.horario.fecha, hora: r.horario.horaInicio }));
  return { citas, plan: valor(plan), dia: valor(dia), agua: valor(agua) };
}

// "¿Qué necesitas hoy?" del Inicio (FS-HU-21, SC-23): mientras se escribe ofrece ir a una sección, ver una especialidad
// o buscar el texto en profesionales (patrón combobox con lista de sugerencias). Enter abre la sugerencia marcada (la
// primera, salvo que se cambie con las flechas); Escape cierra la lista. La lista aparece sin animación porque se
// usa a menudo y debe responder al instante.
// SC-49 (feedback de usuaria): busca en todo FitSearch (tus datos, acciones, secciones y especialidades) y, con el campo
// vacío, ofrece ideas. Preguntarle al asistente IA es la última opción, aparte y con su nombre, para no confundirlos.
export default function BuscadorGeneral() {
  const navegar = useNavigate();
  const [texto, setTexto] = useState('');
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(0);
  const [especialidades, setEspecialidades] = useState(null);
  const [datos, setDatos] = useState({});
  const pedidas = useRef(false);
  const ideas = !texto.trim() ? IDEAS.map((idea) => ({ id: `idea-${idea.replace(/\s+/g, '-')}`, tipo: 'idea', titulo: idea, icono: 'buscar' })) : [];
  const lista = ideas.length ? ideas : calcularSugerencias(texto, { secciones: SECCIONES, especialidades: especialidades || [], datos });
  const visible = abierta && lista.length > 0;
  const marcada = Math.min(activa, lista.length - 1);

  // El catálogo de especialidades y los datos propios se piden una sola vez, cuando la persona empieza a usar el buscador.
  const cargar = () => {
    if (pedidas.current) return;
    pedidas.current = true;
    obtenerFiltros().then((r) => setEspecialidades(r.especialidades || [])).catch(() => setEspecialidades([]));
    cargarDatos().then(setDatos).catch(() => {});
  };
  const ir = (sugerencia) => {
    if (sugerencia?.tipo === 'idea') {
      setTexto(sugerencia.titulo);
      setActiva(0);
      return;
    }
    setAbierta(false);
    // «Cambiar de cuenta» abre la ventana de cuentas en vez de navegar.
    if (sugerencia?.ruta === '#cambiar-cuenta') { window.dispatchEvent(new Event('fitsearch:cambiar-cuenta')); return; }
    navegar(sugerencia ? sugerencia.ruta : '/profesionales');
  };
  const alEnviar = (evento) => {
    evento.preventDefault();
    ir(lista[marcada]);
  };
  const alTeclear = (evento) => {
    if (evento.key === 'Escape') {
      setAbierta(false);
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(evento.key) || !lista.length) return;
    evento.preventDefault();
    if (!visible) {
      setAbierta(true);
      return;
    }
    const paso = evento.key === 'ArrowDown' ? 1 : -1;
    setActiva((marcada + paso + lista.length) % lista.length);
  };

  return (
    <form className="buscador-hero buscador-general" role="search" aria-label="Buscar en FitSearch" onSubmit={alEnviar}>
      <label htmlFor="busqueda-inicio" className="solo-lector">Buscar en FitSearch</label>
      <Icono nombre="buscar" tamano={20} />
      <input id="busqueda-inicio" name="q" type="text" placeholder="Busca citas, comidas, tu peso, profesionales…" maxLength={reglas.profesionales.busqueda.max}
        autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls="sugerencias-inicio"
        aria-activedescendant={visible ? `sugerencia-${lista[marcada].id}` : undefined}
        value={texto} onFocus={() => { cargar(); setAbierta(true); }} onKeyDown={alTeclear} onBlur={() => setAbierta(false)}
        onChange={(evento) => {
          cargar();
          setTexto(evento.target.value);
          setActiva(0);
          setAbierta(true);
        }} />
      <button type="submit" aria-label="Buscar"><Icono nombre="buscar" tamano={20} /></button>
      <ul id="sugerencias-inicio" className="buscador-general__lista" role="listbox" aria-label={ideas.length ? 'Ideas para buscar' : 'Sugerencias'} hidden={!visible}>
        {visible && ideas.length > 0 && <li role="presentation" className="buscador-general__encabezado">Busca en toda la app, por ejemplo:</li>}
        {visible && lista.map((sugerencia, i) => (
          <li key={sugerencia.id} id={`sugerencia-${sugerencia.id}`} role="option" aria-selected={i === marcada}
            className={`buscador-general__opcion buscador-general__opcion--${sugerencia.tipo}${i === marcada ? ' buscador-general__opcion--marcada' : ''}`}
            // mousedown en vez de click: el campo no pierde el foco antes de elegir.
            onMouseDown={(evento) => { evento.preventDefault(); ir(sugerencia); }} onMouseEnter={() => setActiva(i)}>
            <span className="buscador-general__icono"><Icono nombre={sugerencia.icono} tamano={18} /></span>
            <span className="buscador-general__titulo">{sugerencia.titulo}</span>
            {sugerencia.proximamente
              ? <span className="etiqueta-proximamente">Próximamente</span>
              : sugerencia.tipo !== 'idea' && <span className="buscador-general__detalle">{sugerencia.detalle || DETALLE[sugerencia.tipo]}</span>}
          </li>
        ))}
      </ul>
    </form>
  );
}
