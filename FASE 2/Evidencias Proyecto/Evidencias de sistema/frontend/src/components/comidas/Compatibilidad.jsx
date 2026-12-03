import Icono from '../Icono.jsx';
import { AyudaPanel } from './GraficosComidas.jsx';
import { BarraReparto } from './RepartoMacros.jsx';
import { MACROS } from './planComun.js';
import { ESTADOS, comparar, consejo, mejorCompatible, perfilDeReparto, textoDiferencias } from './compatibilidadPlanes.js';
import reglas from '@shared/reglas.json';
import './PlanAlimentacion.css';
import './Compatibilidad.css';

const { margenCompatible } = reglas.comidas.planes.compatibilidad;

// Piezas de la compatibilidad entre planes (pedido del 03-12-2026): etiquetas del reparto («Alto en proteína»…), la marca
// de compatible y la comparación entre el plan de comidas en uso y el plan de macronutrientes en uso.
export function EtiquetasReparto({ porcentajes }) {
  return perfilDeReparto(porcentajes).map((etiqueta) => <span key={etiqueta} className="etiqueta-reparto">{etiqueta}</span>);
}

export function ChipCompatible({ estado, children }) {
  return (
    <span className={`chip-compatible chip-compatible--${estado}`}>
      <Icono nombre={estado === 'compatible' ? 'check' : 'info'} tamano={14} /> {children ?? ESTADOS[estado]}
    </span>
  );
}

export function ValoresReparto({ porcentajes, etiqueta }) {
  return (
    <ul className="valores-reparto" aria-label={etiqueta}>
      {MACROS.map(({ clave, nombre, color }) => (
        <li key={clave} style={{ '--color-nutriente': color }}>
          <span className="reparto__punto" aria-hidden="true" /> {nombre} <strong>{porcentajes[clave]} %</strong>
        </li>
      ))}
    </ul>
  );
}

// Marca para un plan de macronutrientes de la lista: compatible o casi compatible con el plan de comidas en uso.
export function MarcaCompatible({ planComidas, porcentajes }) {
  const comparacion = planComidas ? comparar(planComidas.reparto, porcentajes) : null;
  if (!comparacion || comparacion.estado === 'distinto') return null;
  return <ChipCompatible estado={comparacion.estado}>{ESTADOS[comparacion.estado]} con «{planComidas.nombre}»</ChipCompatible>;
}

// En cada tarjeta de Plan de comidas: de dónde vienen las calorías del plan, cómo es y si encaja con el plan de
// macronutrientes en uso. Si no encaja, dice en qué se diferencia y qué hacer.
export function RepartoPlanComidas({ reparto, macros, alVerMacros }) {
  const enUso = macros.find((plan) => plan.enUso);
  const comparacion = enUso ? comparar(reparto, enUso.porcentajes) : null;
  const otro = comparacion && comparacion.estado !== 'compatible' ? mejorCompatible(reparto, macros.filter((plan) => !plan.enUso)) : null;
  return (
    <div className="reparto-plan">
      <p className="reparto-plan__titulo">De dónde vienen sus calorías</p>
      <BarraReparto porcentajes={reparto} compacta />
      <ValoresReparto porcentajes={reparto} etiqueta="Reparto de las calorías del plan" />
      <p className="etiquetas-reparto">
        <EtiquetasReparto porcentajes={reparto} />
        {comparacion && <ChipCompatible estado={comparacion.estado}>{ESTADOS[comparacion.estado]} con tu plan de macros</ChipCompatible>}
      </p>
      {comparacion && comparacion.estado !== 'compatible' && (
        <div className="reparto-plan__explicacion">
          <p>
            Comparado con tu plan de macros, tiene {textoDiferencias(reparto, enUso.porcentajes, { max: 2 })}.{' '}
            {otro ? `Encaja con ${otro.nombre}, otro de tus planes de macros.` : `Para acercarlo, ${consejo(comparacion)}.`}
          </p>
          <button type="button" className="boton-texto" onClick={alVerMacros}>Ver planes de macros</button>
        </div>
      )}
    </div>
  );
}

// Tarjeta de Plan de macronutrientes: el plan de comidas en uso frente al plan de macronutrientes en uso, con el
// veredicto y dos caminos cuando no encajan: usar (o crear) un plan de macros que encaje, o ajustar el plan de comidas.
export function ComparacionConComidas({ planComidas, macros, guardando, puedeCrear, alUsar, alCrear, alVerComidas }) {
  const enUso = macros.find((plan) => plan.enUso);
  const comparacion = enUso ? comparar(planComidas.reparto, enUso.porcentajes) : null;
  if (!comparacion) return null;
  const compatible = comparacion.estado === 'compatible';
  const otro = compatible ? null : mejorCompatible(planComidas.reparto, macros.filter((plan) => !plan.enUso));
  const filas = [
    { clave: 'comidas', tipo: 'Tu plan de comidas', nombre: `«${planComidas.nombre}»`, porcentajes: planComidas.reparto },
    { clave: 'macros', tipo: 'Tu plan de macronutrientes', nombre: enUso.titulo, porcentajes: enUso.porcentajes },
  ];
  return (
    <section className="panel-tarjeta comparacion-planes comidas__fila-completa" aria-labelledby="titulo-comparacion-planes">
      <div className="comparacion-planes__encabezado">
        <h2 id="titulo-comparacion-planes" className="panel-tarjeta__titulo">¿Encaja con tu plan de comidas?</h2>
        <ChipCompatible estado={comparacion.estado} />
      </div>
      <AyudaPanel>
        Compara de dónde vienen las calorías de lo que comes en tu plan de comidas con el reparto que pide tu plan de
        macronutrientes. Encajan cuando ningún macronutriente se aleja más de {margenCompatible} puntos.
      </AyudaPanel>
      <div className="comparacion-planes__filas">
        {filas.map(({ clave, tipo, nombre, porcentajes }) => (
          <div key={clave} className="comparacion-planes__fila">
            <p className="comparacion-planes__nombre"><span>{tipo}</span> <strong>{nombre}</strong></p>
            <BarraReparto porcentajes={porcentajes} />
            <ValoresReparto porcentajes={porcentajes} etiqueta={`Reparto de ${tipo.toLowerCase()}`} />
            <p className="etiquetas-reparto"><EtiquetasReparto porcentajes={porcentajes} /></p>
          </div>
        ))}
      </div>
      {compatible ? (
        <p className="comparacion-planes__veredicto">
          <strong>Encajan.</strong> Si comes lo de «{planComidas.nombre}», cumples el reparto de tu plan de macronutrientes.
        </p>
      ) : (
        <>
          <p className="comparacion-planes__veredicto">
            Tu plan de comidas tiene <strong>{textoDiferencias(planComidas.reparto, enUso.porcentajes, { conNumeros: false })}</strong> de
            lo que pide tu plan de macronutrientes. Tienes dos caminos:
          </p>
          <ul className="comparacion-planes__opciones">
            <li>
              {otro ? (
                <>
                  <span><strong>Cambiar el plan de macros:</strong> {otro.nombre} encaja con «{planComidas.nombre}».</span>
                  <button type="button" className="boton boton--principal boton--compacto" disabled={guardando} onClick={() => alUsar(otro)}>
                    {otro.clave === 'meta' ? 'Usar el plan de mi meta' : `Usar ${otro.titulo} desde hoy`}
                  </button>
                </>
              ) : (
                <>
                  <span><strong>Cambiar el plan de macros:</strong> ninguno de tus planes encaja; crea uno con el reparto de «{planComidas.nombre}».</span>
                  <button type="button" className="boton boton--principal boton--compacto" disabled={guardando || !puedeCrear} onClick={alCrear}>
                    Crear plan con este reparto
                  </button>
                  {!puedeCrear && <span className="texto-secundario">Llegaste al máximo de planes personalizados; borra uno para crear otro.</span>}
                </>
              )}
            </li>
            <li>
              <span><strong>Ajustar el plan de comidas:</strong> {consejo(comparacion)}.</span>
              <button type="button" className="boton boton--secundario boton--compacto" onClick={alVerComidas}>Ver plan de comidas</button>
            </li>
          </ul>
        </>
      )}
    </section>
  );
}
