import Icono from '../Icono.jsx';
import { formatearNumero } from '../../services/formato.js';
import './Graficos.css';

// Piezas de gráficos del dashboard y los reportes del administrador (11-11-2026); los reportes del profesional usan su
// propia versión (PR #50). Marcas finas, 2 px de aire entre partes apiladas, el texto en los colores de texto y, para
// los lectores de pantalla, una tabla con los mismos datos. Los colores de las series se validaron con el verificador de
// paletas; los que no llegan a 3:1 con el fondo van siempre con leyenda, detalle al pasar el mouse y tabla.

// Tope "redondo" del eje: 4, 5, 10, 20, 25, 50… para que las marcas sean números limpios.
function topeLimpio(maximo) {
  if (maximo <= 4) return 4;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const paso = [1, 2, 2.5, 5, 10].find((p) => p * potencia >= maximo / 4) * potencia;
  return Math.ceil(maximo / paso) * paso;
}

// Cifra con su comparación contra el período anterior (del mismo largo).
export function Cifra({ etiqueta, valor, detalle, delta, subirEsBueno = true, comparacion = 'vs. período anterior', igual = 'Igual que el período anterior' }) {
  const signo = delta > 0 ? '+' : '';
  const tono = !delta ? '' : (delta > 0) === subirEsBueno ? ' cifra-reporte__delta--buena' : ' cifra-reporte__delta--mala';
  return (
    <div className="cifra-reporte">
      <dt>{etiqueta}</dt>
      <dd>
        <strong className="cifra">{valor}</strong>
        {delta !== undefined && delta !== null && (
          <span className={`cifra-reporte__delta${tono}`}>
            {delta !== 0 && <Icono nombre="flecha" tamano={14} className={delta > 0 ? 'cifra-reporte__sube' : 'cifra-reporte__baja'} />}
            {delta === 0 ? igual : `${signo}${formatearNumero(delta)} ${comparacion}`}
          </span>
        )}
        {detalle && <span className="cifra-reporte__detalle">{detalle}</span>}
      </dd>
    </div>
  );
}

// Columnas apiladas: una por grupo (día, semana o mes), con sus series de abajo hacia arriba.
// series: [{ clave, nombre, color }]; grupos: [{ clave, actual?, [serie]: número }].
// mostrarTotal: el detalle suma una línea con el total del grupo (reportes del profesional, 15-11-2026).
export function ColumnasApiladas({ grupos, series, etiqueta, titulo, tituloTabla, filaTabla, unidad = ['registro', 'registros'], mostrarTotal = false }) {
  const totales = grupos.map((grupo) => series.reduce((suma, { clave }) => suma + grupo[clave], 0));
  const tope = topeLimpio(Math.max(...totales, 1));
  const marcas = [0, tope / 2, tope];
  return (
    <figure className={`columnas${grupos.length >= 8 ? ' columnas--densas' : grupos.length >= 5 ? ' columnas--varias' : ''}`} style={{ '--columnas': grupos.length }}>
      <div className="columnas__plano">
        <div className="columnas__eje" aria-hidden="true">
          {marcas.map((m) => <span key={m} style={{ bottom: `${(m / tope) * 100}%` }}>{formatearNumero(m)}</span>)}
        </div>
        <div className="columnas__area">
          {marcas.map((m) => <i key={m} className="columnas__guia" style={{ bottom: `${(m / tope) * 100}%` }} aria-hidden="true" />)}
          {grupos.map((grupo, indice) => {
            const total = totales[indice];
            const resumen = series.map(({ clave, nombre }) => `${grupo[clave]} ${nombre.toLowerCase()}`).join(', ');
            return (
              <div key={grupo.clave} className={`columna${grupo.actual ? ' columna--actual' : ''}`} tabIndex={0}
                aria-label={`${titulo(grupo)}: ${total} ${total === 1 ? unidad[0] : unidad[1]} (${resumen})`}>
                <div className="columna__pila" style={{ height: `${(total / tope) * 100}%` }} aria-hidden="true">
                  {series.filter(({ clave }) => grupo[clave] > 0).map(({ clave, color }) => (
                    <i key={clave} className={`columna__parte columna__parte--${clave}`} style={{ flexGrow: grupo[clave], '--color-serie': color }} />
                  ))}
                </div>
                <span className="columna__etiqueta" aria-hidden="true">{etiqueta(grupo)}</span>
                <span className="columna__ayuda" role="tooltip" aria-hidden="true">
                  <strong>{titulo(grupo)}{grupo.actual ? ' (en curso)' : ''}</strong>
                  {series.map(({ clave, nombre, color }) => (
                    <span key={clave}><i className={`muestra-serie muestra-serie--${clave}`} style={{ '--color-serie': color }} />{nombre}<b className="cifra">{grupo[clave]}</b></span>
                  ))}
                  {mostrarTotal && <span className="columna__total"><i />Total<b className="cifra">{total}</b></span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="leyenda-series">
        {series.map(({ clave, nombre, color }) => (
          <span key={clave}><i className={`muestra-serie muestra-serie--${clave}`} style={{ '--color-serie': color }} aria-hidden="true" />{nombre}</span>
        ))}
      </figcaption>
      {/* La tabla va dentro de un contenedor oculto: una tabla no respeta el ancho de 1 px y desbordaba la página. */}
      <div className="solo-lector">
      <table>
        <caption>{tituloTabla}</caption>
        <thead>
          <tr>
            <th scope="col">{filaTabla.encabezado}</th>{series.map((s) => <th key={s.clave} scope="col">{s.nombre}</th>)}
            {mostrarTotal && <th scope="col">Total</th>}
          </tr>
        </thead>
        <tbody>
          {grupos.map((grupo, indice) => (
            <tr key={grupo.clave}>
              <th scope="row">{filaTabla.texto(grupo)}</th>{series.map(({ clave }) => <td key={clave}>{grupo[clave]}</td>)}
              {mostrarTotal && <td>{totales[indice]}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}

// Barras horizontales de una sola serie (sin leyenda: el título dice qué se mide), con el valor en la punta.
// formato: cómo se escribe el valor (por defecto, el número); detalle: texto opcional junto al valor.
export function Barras({ filas, etiquetaLector, formato = formatearNumero }) {
  const maximo = Math.max(...filas.map((f) => f.valor), 1);
  return (
    <ul className="barras" aria-label={etiquetaLector}>
      {filas.map((f) => (
        <li key={f.etiqueta} className="barras__fila">
          <span className="barras__etiqueta" title={f.etiqueta}>{f.etiqueta}</span>
          <span className="barras__pista" aria-hidden="true">
            <i className="barras__barra" style={{ width: `${(f.valor / maximo) * 100}%`, ...(f.color && { '--color-serie': f.color }) }} />
          </span>
          <span className="barras__valor cifra">{formato(f.valor)}{f.detalle && <small> {f.detalle}</small>}</span>
        </li>
      ))}
    </ul>
  );
}

// Línea de una sola serie (02-12-2026), para lo que cambia en el tiempo: preguntas por día, total de cuentas. Sin
// leyenda (el título dice qué se mide); el último valor va escrito junto a su punto y el resto aparece al pasar el
// mouse, al enfocar o al tocar. puntos: [{ clave, etiqueta, titulo, valor, actual? }].
export function Linea({ puntos, nombre, color = 'var(--serie-azul)', unidad = ['registro', 'registros'], tituloTabla, encabezado = 'Fecha' }) {
  const n = puntos.length;
  if (!n) return null;
  const tope = topeLimpio(Math.max(...puntos.map((p) => p.valor), 1));
  const marcas = [0, tope / 2, tope];
  const x = (i) => ((i + 0.5) / n) * 100;
  const y = (valor) => 100 - (valor / tope) * 100;
  const camino = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(p.valor).toFixed(2)}`).join(' ');
  const relleno = `${camino} L${x(n - 1).toFixed(2)} 100 L${x(0).toFixed(2)} 100 Z`;
  const ultimo = puntos.at(-1);
  const posicionFinal = { left: `${x(n - 1)}%`, bottom: `${100 - y(ultimo.valor)}%` };
  // Nombres del eje: con muchos puntos, uno sí y otro no; en poco ancho, desde 5 puntos (el detalle sigue en la ayuda).
  const densidad = n >= 10 ? ' linea--densa' : n >= 5 ? ' linea--media' : '';
  return (
    <figure className={`linea${densidad}`} style={{ '--columnas': n, '--color-serie': color }}>
      <div className="columnas__plano">
        <div className="columnas__eje" aria-hidden="true">
          {marcas.map((m) => <span key={m} style={{ bottom: `${(m / tope) * 100}%` }}>{formatearNumero(m)}</span>)}
        </div>
        <div className="linea__area">
          {marcas.map((m) => <i key={m} className="columnas__guia" style={{ bottom: `${(m / tope) * 100}%` }} aria-hidden="true" />)}
          <svg className="linea__trazo" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path className="linea__relleno" d={relleno} />
            <path d={camino} vectorEffect="non-scaling-stroke" />
          </svg>
          <i className="linea__final" style={posicionFinal} aria-hidden="true" />
          <span className="linea__valor" style={posicionFinal} aria-hidden="true">{formatearNumero(ultimo.valor)}</span>
          <div className="linea__zonas">
            {puntos.map((p) => (
              <div key={p.clave} className={`columna linea__zona${p.actual ? ' columna--actual' : ''}`} tabIndex={0}
                aria-label={`${p.titulo}: ${formatearNumero(p.valor)} ${p.valor === 1 ? unidad[0] : unidad[1]}`}>
                <i className="linea__cruz" aria-hidden="true" />
                <i className="linea__punto" style={{ bottom: `${100 - y(p.valor)}%` }} aria-hidden="true" />
                <span className="columna__etiqueta" aria-hidden="true">{p.etiqueta}</span>
                <span className="columna__ayuda" role="tooltip" aria-hidden="true">
                  <strong>{p.titulo}{p.actual ? ' (en curso)' : ''}</strong>
                  <span><i className="muestra-serie" />{nombre}<b className="cifra">{formatearNumero(p.valor)}</b></span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="solo-lector">
        <table>
          <caption>{tituloTabla}</caption>
          <thead><tr><th scope="col">{encabezado}</th><th scope="col">{nombre}</th></tr></thead>
          <tbody>{puntos.map((p) => <tr key={p.clave}><th scope="row">{p.titulo}</th><td>{p.valor}</td></tr>)}</tbody>
        </table>
      </div>
    </figure>
  );
}
