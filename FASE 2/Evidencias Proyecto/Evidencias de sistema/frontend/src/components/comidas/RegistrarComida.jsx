import { useEffect, useId, useRef, useState } from 'react';
import reglas from '@shared/reglas.json';
import Alerta from '../Alerta.jsx';
import Icono from '../Icono.jsx';
import { sumarAgua } from '../../services/agua.service.js';
import { formatearNumero } from '../../services/formato.js';
import {
  aporte, buscarAlimentos, CANTIDAD_MAX, CANTIDAD_MIN, GRAMOS_MAX, GRAMOS_MIN, GRAMOS_UNIDAD_MAX, GRAMOS_UNIDAD_MIN, leerGramos,
  leerNumero, medidaDe, MOMENTOS, momentoSegunHora, registrarComida, textoCantidad, UNIDADES,
} from '../../services/comidas.service.js';

const ESPERA_BUSQUEDA_MS = 250;

// FS-HU-33: el agua se agrega aquí como si fuera un alimento, pero no está en el catálogo: se guarda en el registro de
// agua del día (sin calorías ni momento del día) y es la misma que muestra «Agua hoy» en el Inicio.
const AGUA = { id: 'agua', nombre: 'Agua', esAgua: true };
const { vasoMl, registro: RANGO_AGUA } = reglas.agua;
const sinTildes = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const leerMl = (texto) => {
  const limpio = texto.trim();
  return /^\d+$/.test(limpio) && Number(limpio) >= RANGO_AGUA.min && Number(limpio) <= RANGO_AGUA.max ? Number(limpio) : null;
};

// Registrar un alimento del catálogo con sus gramos (FS-HU-09 y FS-HU-10): el cálculo se ve antes de guardar. Después de
// guardar el panel queda abierto, listo para el siguiente alimento de la misma comida.
// SC-49 (feedback de usuaria): además de gramos se puede anotar en plato, porción, taza, vaso, cucharada, litros…; se ve a
// cuántos gramos equivale y se puede ajustar la medida («mi plato = 180 g») y recordarla para ese alimento.
const ORIGEN_MEDIDA = { propia: 'tu medida para este alimento', alimento: 'medida habitual de este alimento', general: 'medida general aproximada' };
export default function RegistrarComida({ fecha, momentoInicial, alGuardar, alCerrar }) {
  const id = useId();
  const campoBusqueda = useRef(null);
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState({ texto: '', alimentos: [], error: '' });
  const [alimento, setAlimento] = useState(null);
  const [gramos, setGramos] = useState('100');
  const [unidad, setUnidad] = useState('g');
  const [ajuste, setAjuste] = useState({ abierto: false, gramos: '', recordar: true });
  const [momento, setMomento] = useState(momentoInicial ?? momentoSegunHora());
  const [estado, setEstado] = useState({ guardando: false, error: '', exito: '' });
  const consulta = texto.trim();
  const buscando = !alimento && consulta.length >= 2 && busqueda.texto !== consulta;

  // Con el panel abierto, «+» en otro momento del día cambia el momento sin perder lo escrito.
  const [momentoPedido, setMomentoPedido] = useState(momentoInicial);
  if (momentoInicial !== momentoPedido) {
    setMomentoPedido(momentoInicial);
    if (momentoInicial) setMomento(momentoInicial);
  }

  useEffect(() => { campoBusqueda.current?.focus(); }, []);

  useEffect(() => {
    if (alimento || consulta.length < 2) return undefined;
    let activo = true;
    const espera = setTimeout(() => {
      buscarAlimentos(consulta)
        .then(({ alimentos }) => activo && setBusqueda({ texto: consulta, alimentos, error: '' }))
        .catch((error) => activo && setBusqueda({ texto: consulta, alimentos: [], error: error.message }));
    }, ESPERA_BUSQUEDA_MS);
    return () => { activo = false; clearTimeout(espera); };
  }, [consulta, alimento]);

  const esAgua = Boolean(alimento?.esAgua);
  // «agua», «vaso de agua» o «Agua mineral» ofrecen el agua primero, antes de los alimentos del catálogo.
  const ofreceAgua = !alimento && consulta.length >= 2 && sinTildes(consulta).includes('agua');
  const enUnidad = !esAgua && unidad !== 'g';
  const medida = enUnidad ? medidaDe(alimento, unidad) : null;
  const gramosAjustados = enUnidad && ajuste.abierto ? leerNumero(ajuste.gramos, GRAMOS_UNIDAD_MIN, GRAMOS_UNIDAD_MAX, 1) : null;
  const porUnidad = enUnidad ? (ajuste.abierto ? gramosAjustados : medida.gramos) : null;
  const cantidad = enUnidad ? leerNumero(gramos, CANTIDAD_MIN, CANTIDAD_MAX) : null;
  const totalUnidad = enUnidad && cantidad && porUnidad ? Math.round(cantidad * porUnidad * 10) / 10 : null;
  const gramosValidos = esAgua ? leerMl(gramos)
    : enUnidad ? (totalUnidad >= GRAMOS_MIN && totalUnidad <= GRAMOS_MAX ? totalUnidad : null) : leerGramos(gramos);
  const calculo = alimento && !esAgua && gramosValidos ? aporte(alimento, gramosValidos) : null;
  const nombreUnidad = UNIDADES.find((u) => u.valor === unidad)?.etiqueta.toLowerCase();

  function cambiarUnidad(valor) {
    setUnidad(valor);
    setAjuste({ abierto: false, gramos: '', recordar: true });
    // Al pasar de gramos a una unidad, la cantidad parte en 1 (y al volver a gramos, en 100).
    if (valor === 'g' && unidad !== 'g') setGramos('100');
    if (valor !== 'g' && unidad === 'g') setGramos('1');
  }

  function elegir(elegido) {
    setAlimento(elegido);
    setAjuste({ abierto: false, gramos: '', recordar: true });
    if (elegido.esAgua) { setGramos(String(vasoMl)); setUnidad('g'); }
    setEstado({ guardando: false, error: '', exito: '' });
  }

  function limpiar() {
    setAlimento(null);
    setTexto('');
    setBusqueda({ texto: '', alimentos: [], error: '' });
  }

  function cambiarAlimento() {
    limpiar();
    if (esAgua) setGramos('100');
    setTimeout(() => campoBusqueda.current?.focus());
  }

  async function guardarAgua() {
    if (!gramosValidos) {
      setEstado({ guardando: false, error: `Indica entre ${formatearNumero(RANGO_AGUA.min)} y ${formatearNumero(RANGO_AGUA.max)} ml.`, exito: '' });
      return;
    }
    setEstado({ guardando: true, error: '', exito: '' });
    try {
      const dia = await sumarAgua(gramosValidos, fecha);
      const llevas = dia.fecha === dia.hoy ? `; hoy llevas ${formatearNumero(dia.totalMl)} ml` : '';
      setEstado({ guardando: false, error: '', exito: `Agregaste ${formatearNumero(gramosValidos)} ml de agua${llevas}.` });
      limpiar();
      setGramos('100');
      alGuardar();
      campoBusqueda.current?.focus();
    } catch (error) {
      setEstado({ guardando: false, error: error.message, exito: '' });
    }
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (!alimento) {
      setEstado({ guardando: false, error: 'Busca y elige un alimento del catálogo.', exito: '' });
      return;
    }
    if (esAgua) {
      await guardarAgua();
      return;
    }
    if (enUnidad && ajuste.abierto && !gramosAjustados) {
      setEstado({ guardando: false, error: `Indica cuántos gramos tiene 1 ${nombreUnidad} (entre ${GRAMOS_UNIDAD_MIN} y ${formatearNumero(GRAMOS_UNIDAD_MAX)} g).`, exito: '' });
      return;
    }
    if (enUnidad && !cantidad) {
      setEstado({ guardando: false, error: `Indica una cantidad entre ${formatearNumero(CANTIDAD_MIN)} y ${formatearNumero(CANTIDAD_MAX)}.`, exito: '' });
      return;
    }
    if (!gramosValidos) {
      setEstado({ guardando: false, error: enUnidad
        ? `Eso equivale a ${formatearNumero(totalUnidad)} g: el total debe quedar entre ${GRAMOS_MIN} y ${formatearNumero(GRAMOS_MAX)} g.`
        : `Indica entre ${GRAMOS_MIN} y ${formatearNumero(GRAMOS_MAX)} gramos.`, exito: '' });
      return;
    }
    setEstado({ guardando: true, error: '', exito: '' });
    try {
      const datos = enUnidad
        ? { unidad, cantidad, ...(ajuste.abierto && { gramosPorUnidad: gramosAjustados, recordar: ajuste.recordar }) }
        : { gramos: gramosValidos };
      const { registro } = await registrarComida({ fecha, momento, alimentoId: alimento.id, ...datos });
      const etiqueta = MOMENTOS.find(({ valor }) => valor === momento).etiqueta.toLowerCase();
      const cuanto = registro.unidad
        ? `${textoCantidad(registro.cantidad, registro.unidad)} (${formatearNumero(registro.gramos)} g)` : `${formatearNumero(registro.gramos)} g`;
      const recordada = enUnidad && ajuste.abierto && ajuste.recordar ? ` Guardamos tu medida: 1 ${nombreUnidad} = ${formatearNumero(gramosAjustados)} g.` : '';
      setEstado({ guardando: false, error: '', exito: `Agregaste ${cuanto} de ${registro.nombre.toLowerCase()} a tu ${etiqueta}.${recordada}` });
      setAlimento(null);
      setTexto('');
      setBusqueda({ texto: '', alimentos: [], error: '' });
      setGramos(enUnidad ? '1' : '100');
      setAjuste({ abierto: false, gramos: '', recordar: true });
      alGuardar(registro);
      campoBusqueda.current?.focus();
    } catch (error) {
      setEstado({ guardando: false, error: error.message, exito: '' });
    }
  }

  return (
    <section className="registrar-comida panel-tarjeta" aria-labelledby={`${id}-titulo`}>
      <div className="registrar-comida__encabezado">
        <h2 id={`${id}-titulo`}>Registrar comida</h2>
        <button type="button" className="boton-icono" onClick={alCerrar} aria-label="Cerrar registro de comida"><Icono nombre="cerrar" tamano={20} /></button>
      </div>
      <form onSubmit={guardar} noValidate>
        <div className={`registrar-comida__campos${esAgua ? ' registrar-comida__campos--agua' : ''}`}>
          {!esAgua && (
            <label className="registrar-comida__campo" htmlFor={`${id}-momento`}>
              <span>Momento del día</span>
              <select id={`${id}-momento`} value={momento} onChange={(evento) => setMomento(evento.target.value)}>
                {MOMENTOS.map(({ valor, etiqueta }) => <option key={valor} value={valor}>{etiqueta}</option>)}
              </select>
            </label>
          )}
          <div className="registrar-comida__campo registrar-comida__campo--alimento">
            <label htmlFor={`${id}-alimento`}>Alimento</label>
            {alimento ? (
              <p className="registrar-comida__elegido">
                <strong>{alimento.nombre}</strong>
                <button type="button" className="boton-texto" onClick={cambiarAlimento}>Cambiar</button>
              </p>
            ) : (
              <input ref={campoBusqueda} id={`${id}-alimento`} type="search" value={texto} autoComplete="off"
                placeholder="Ej.: pollo, arroz, agua" maxLength={60} onChange={(evento) => setTexto(evento.target.value)} />
            )}
          </div>
          <div className="registrar-comida__medida">
            <label className="registrar-comida__campo registrar-comida__campo--gramos" htmlFor={`${id}-gramos`}>
              <span>{esAgua ? 'Mililitros' : enUnidad ? 'Cantidad' : 'Gramos'}</span>
              <input id={`${id}-gramos`} inputMode={esAgua ? 'numeric' : 'decimal'} value={gramos} onChange={(evento) => setGramos(evento.target.value)} />
            </label>
            {!esAgua && (
              <label className="registrar-comida__campo registrar-comida__campo--unidad" htmlFor={`${id}-unidad`}>
                <span>Unidad</span>
                <select id={`${id}-unidad`} value={unidad} onChange={(evento) => cambiarUnidad(evento.target.value)}>
                  {UNIDADES.map(({ valor, etiqueta }) => <option key={valor} value={valor}>{etiqueta}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>

        {enUnidad && (
          <div className="registrar-comida__equivalencia" aria-live="polite">
            {ajuste.abierto ? (
              <div className="registrar-comida__ajuste">
                <label htmlFor={`${id}-por-unidad`}>1 {nombreUnidad}{alimento ? ` de ${alimento.nombre.toLowerCase()}` : ''} =</label>
                <input id={`${id}-por-unidad`} inputMode="decimal" value={ajuste.gramos} onChange={(evento) => setAjuste({ ...ajuste, gramos: evento.target.value })} />
                <span>g</span>
                {alimento && (
                  <label className="casilla">
                    <input type="checkbox" checked={ajuste.recordar} onChange={(evento) => setAjuste({ ...ajuste, recordar: evento.target.checked })} />
                    Recordar para este alimento
                  </label>
                )}
                <button type="button" className="boton-texto" onClick={() => setAjuste({ abierto: false, gramos: '', recordar: true })}>Usar la medida sugerida</button>
              </div>
            ) : (
              <p>
                1 {nombreUnidad} ≈ <strong>{formatearNumero(medida.gramos)} g</strong>
                <span className="texto-secundario"> · {alimento ? ORIGEN_MEDIDA[medida.origen] : ORIGEN_MEDIDA.general}</span>{' '}
                <button type="button" className="boton-texto" onClick={() => setAjuste({ abierto: true, gramos: String(medida.gramos).replace('.', ','), recordar: true })}>Ajustar medida</button>
              </p>
            )}
          </div>
        )}

        {!alimento && consulta.length >= 2 && (
          <div className="registrar-comida__resultados" aria-live="polite">
            {buscando && !ofreceAgua && <p className="texto-secundario">Buscando…</p>}
            {!buscando && busqueda.error && <Alerta>{busqueda.error}</Alerta>}
            {!buscando && !busqueda.error && busqueda.alimentos.length === 0 && !ofreceAgua && (
              <p className="texto-secundario">No encontramos «{consulta}» en el catálogo. Prueba con otra palabra, por ejemplo «pollo» o «arroz».</p>
            )}
            {(ofreceAgua || (!buscando && busqueda.alimentos.length > 0)) && (
              <ul aria-label="Alimentos encontrados">
                {ofreceAgua && (
                  <li key="agua">
                    <button type="button" onClick={() => elegir(AGUA)}>
                      <span>Agua</span>
                      <small>Se suma a tu agua del día, en ml</small>
                    </button>
                  </li>
                )}
                {!buscando && busqueda.alimentos.map((opcion) => (
                  <li key={opcion.id}>
                    <button type="button" onClick={() => elegir(opcion)}>
                      <span>{opcion.nombre}</span>
                      <small>{formatearNumero(opcion.calorias)} kcal por 100 g</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {esAgua && (
          <p className="registrar-comida__calculo" aria-live="polite">
            {gramosValidos ? `${formatearNumero(gramosValidos)} ml se suman a tu agua del día.` : 'Indica los mililitros que tomaste.'} El agua no aporta calorías.
          </p>
        )}
        {calculo && (
          <p className="registrar-comida__calculo" aria-live="polite">
            {enUnidad ? `${textoCantidad(cantidad, unidad)} (${formatearNumero(gramosValidos)} g) aportan` : `${formatearNumero(gramosValidos)} g aportan`}{' '}
            <strong>{formatearNumero(calculo.calorias)} kcal</strong>
            {' · '}{formatearNumero(calculo.proteinasG)} g de proteínas · {formatearNumero(calculo.carbohidratosG)} g de carbohidratos
            {' · '}{formatearNumero(calculo.grasasG)} g de grasas
          </p>
        )}
        {estado.error && <Alerta>{estado.error}</Alerta>}
        {estado.exito && <Alerta tipo="exito">{estado.exito}</Alerta>}
        <div className="registrar-comida__acciones">
          <button type="submit" className="boton boton--principal boton--compacto" disabled={estado.guardando}>
            {estado.guardando ? 'Guardando…' : esAgua ? 'Agregar agua' : 'Agregar a mis comidas'}
          </button>
          {!esAgua && <p className="texto-secundario">Valores de referencia aproximados por 100 g y medidas caseras aproximadas; no reemplazan la evaluación de un nutricionista.</p>}
        </div>
      </form>
    </section>
  );
}
