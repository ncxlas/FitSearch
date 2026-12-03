import { useRef, useState } from 'react';
import reglas from '@shared/reglas.json';
import Icono from '../../components/Icono.jsx';
import { SERVICIOS } from '../../components/establecimientos/gimnasio.js';
import { solicitar } from '../../services/api.js';
import { prepararFotoGimnasio } from './fichaGimnasio.js';

// Ficha completa del gimnasio en Contenido (SC-50, 30-11-2026): horario por día con una nota, servicios y comodidades,
// planes con su precio de referencia y, al editar un gimnasio ya guardado, sus fotos.
const { dias, planes: reglasPlanes, horarioNota: reglaNota, fotos: reglasFotos } = reglas.contenido.establecimiento;
const DIAS_HABILES = ['mar', 'mie', 'jue', 'vie'];

function MensajeError({ id, children }) {
  return children ? <small id={id} className="admin-gimnasio__error">{children}</small> : null;
}

export function CamposGimnasio({ extra, setExtra, errores }) {
  const cambiar = (cambios) => setExtra((actual) => ({ ...actual, ...cambios }));
  const cambiarDia = (dia, cambios) => setExtra((actual) => ({ ...actual, dias: { ...actual.dias, [dia]: { ...actual.dias[dia], ...cambios } } }));
  const copiarLunes = () => setExtra((actual) => ({
    ...actual, dias: { ...actual.dias, ...Object.fromEntries(DIAS_HABILES.map((dia) => [dia, { ...actual.dias.lun }])) },
  }));
  const alternarServicio = (valor) => setExtra((actual) => ({
    ...actual, servicios: actual.servicios.includes(valor) ? actual.servicios.filter((s) => s !== valor) : [...actual.servicios, valor],
  }));
  const cambiarPlan = (indice, cambios) => setExtra((actual) => ({
    ...actual, planes: actual.planes.map((plan, i) => (i === indice ? { ...plan, ...cambios } : plan)),
  }));
  const agregarPlan = () => setExtra((actual) => ({ ...actual, planes: [...actual.planes, { nombre: '', precio: '', detalle: '' }] }));
  const quitarPlan = (indice) => setExtra((actual) => ({ ...actual, planes: actual.planes.filter((_, i) => i !== indice) }));

  return (
    <div className="admin-gimnasio">
      <fieldset className="admin-gimnasio__grupo" aria-describedby={errores.horario ? 'error-horario' : undefined}>
        <legend>Horario</legend>
        <label className="admin-gimnasio__opcion">
          <input type="checkbox" checked={extra.informarHorario} onChange={(e) => cambiar({ informarHorario: e.target.checked })} />
          Informar el horario del gimnasio
        </label>
        {extra.informarHorario && (
          <>
            <div className="admin-gimnasio__dias">
              {dias.map(({ valor, etiqueta }) => {
                const dia = extra.dias[valor];
                return (
                  <div key={valor} className="admin-gimnasio__dia" role="group" aria-label={etiqueta}>
                    <span className="admin-gimnasio__nombre-dia">{etiqueta}</span>
                    <select aria-label={`${etiqueta}: abierto, 24 horas o cerrado`} value={dia.modo} onChange={(e) => cambiarDia(valor, { modo: e.target.value })}>
                      <option value="abierto">Abierto</option>
                      <option value="24h">24 horas</option>
                      <option value="cerrado">Cerrado</option>
                    </select>
                    {dia.modo === 'abierto' && (
                      <span className="admin-gimnasio__horas">
                        <input type="time" aria-label={`${etiqueta}: abre`} value={dia.abre} onChange={(e) => cambiarDia(valor, { abre: e.target.value })} />
                        <span aria-hidden="true">a</span>
                        <input type="time" aria-label={`${etiqueta}: cierra`} value={dia.cierra} onChange={(e) => cambiarDia(valor, { cierra: e.target.value })} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <button type="button" onClick={copiarLunes}>Copiar el horario del lunes de martes a viernes</button>
            <p className="admin-gimnasio__ayuda">Si cierra después de medianoche, escribe la hora de cierre del día siguiente (por ejemplo, de 06:00 a 01:00).</p>
            <div className="admin__campo">
              <label htmlFor="contenido-horarioNota">Nota del horario (opcional)</label>
              <input id="contenido-horarioNota" value={extra.horarioNota} maxLength={reglaNota.max} placeholder="Por ejemplo: festivos de 9:00 a 14:00"
                onChange={(e) => cambiar({ horarioNota: e.target.value })} aria-invalid={Boolean(errores.horarioNota)} />
              <MensajeError id="error-horarioNota">{errores.horarioNota}</MensajeError>
            </div>
          </>
        )}
        <MensajeError id="error-horario">{errores.horario}</MensajeError>
      </fieldset>

      <fieldset className="admin-gimnasio__grupo" aria-describedby={errores.servicios ? 'error-servicios' : undefined}>
        <legend>Servicios y comodidades</legend>
        <div className="admin-gimnasio__servicios">
          {SERVICIOS.map(({ valor, etiqueta, icono }) => (
            <label key={valor} className="admin-gimnasio__opcion">
              <input type="checkbox" checked={extra.servicios.includes(valor)} onChange={() => alternarServicio(valor)} />
              <Icono nombre={icono} tamano={16} /> {etiqueta}
            </label>
          ))}
        </div>
        <MensajeError id="error-servicios">{errores.servicios}</MensajeError>
      </fieldset>

      <fieldset className="admin-gimnasio__grupo" aria-describedby={errores.planes ? 'error-planes' : undefined}>
        <legend>Planes y precios</legend>
        <p className="admin-gimnasio__ayuda">Precios de referencia en pesos. La ficha avisa que pueden cambiar.</p>
        {extra.planes.map((plan, indice) => (
          <div key={indice} className="admin-gimnasio__plan" role="group" aria-label={`Plan ${indice + 1}`}>
            <input aria-label={`Plan ${indice + 1}: nombre`} placeholder="Nombre del plan" value={plan.nombre} maxLength={reglasPlanes.nombre.max}
              onChange={(e) => cambiarPlan(indice, { nombre: e.target.value })} />
            <input aria-label={`Plan ${indice + 1}: precio en pesos`} placeholder="Precio" inputMode="numeric" value={plan.precio}
              onChange={(e) => cambiarPlan(indice, { precio: e.target.value })} />
            <input aria-label={`Plan ${indice + 1}: detalle (opcional)`} placeholder="Detalle (opcional)" value={plan.detalle} maxLength={reglasPlanes.detalle.max}
              onChange={(e) => cambiarPlan(indice, { detalle: e.target.value })} />
            <button type="button" aria-label={`Quitar el plan ${indice + 1}`} onClick={() => quitarPlan(indice)}><Icono nombre="basura" tamano={16} /></button>
          </div>
        ))}
        {extra.planes.length < reglasPlanes.max && (
          <button type="button" onClick={agregarPlan}><Icono nombre="mas" tamano={16} /> Agregar un plan</button>
        )}
        <MensajeError id="error-planes">{errores.planes}</MensajeError>
      </fieldset>
    </div>
  );
}

// Fotos de un gimnasio ya guardado: subir (se achican en el navegador), elegir la portada, ordenar y quitar.
export function FotosGimnasio({ gimnasio, alCambiar }) {
  const [fotos, setFotos] = useState(gimnasio.fotos ?? []);
  const [estado, setEstado] = useState({ ocupado: false, mensaje: '', error: '' });
  const entrada = useRef(null);
  const ruta = `/administrador/contenido/establecimientos/${gimnasio.id}/fotos`;
  const disponibles = reglasFotos.max - fotos.length;

  async function ejecutar(accion, exito) {
    setEstado({ ocupado: true, mensaje: '', error: '' });
    try {
      const respuesta = await accion();
      setFotos(respuesta.fotos);
      setEstado({ ocupado: false, mensaje: exito, error: '' });
      alCambiar?.();
    } catch (error) {
      setEstado({ ocupado: false, mensaje: '', error: error.message });
    }
  }

  async function subir(evento) {
    const archivos = [...evento.target.files].slice(0, disponibles);
    evento.target.value = '';
    if (!archivos.length) return;
    await ejecutar(async () => {
      let respuesta = { fotos };
      for (const archivo of archivos) {
        const foto = await prepararFotoGimnasio(archivo);
        respuesta = await solicitar(ruta, { metodo: 'POST', archivo: foto });
      }
      return respuesta;
    }, archivos.length === 1 ? 'Foto agregada.' : `${archivos.length} fotos agregadas.`);
  }
  const ordenar = (ids, exito) => ejecutar(() => solicitar(`${ruta}/orden`, { metodo: 'PUT', cuerpo: { ids } }), exito);
  const mover = (indice, paso) => {
    const ids = fotos.map(({ id }) => id);
    [ids[indice], ids[indice + paso]] = [ids[indice + paso], ids[indice]];
    ordenar(ids, 'Orden actualizado.');
  };
  const portada = (indice) => {
    const ids = fotos.map(({ id }) => id);
    ordenar([ids[indice], ...ids.filter((_, i) => i !== indice)], 'Portada actualizada.');
  };
  const quitar = (foto) => ejecutar(() => solicitar(`${ruta}/${foto.id}`, { metodo: 'DELETE' }), 'Foto quitada.');

  return (
    <fieldset className="admin-gimnasio__grupo admin-gimnasio__fotos" aria-busy={estado.ocupado}>
      <legend>Fotos ({fotos.length} de {reglasFotos.max})</legend>
      <p className="admin-gimnasio__ayuda">La primera es la portada de la tarjeta y de la ficha. Se achican antes de subirse.</p>
      {fotos.length > 0 && (
        <ul className="admin-gimnasio__galeria">
          {fotos.map((foto, indice) => (
            <li key={foto.id}>
              <img src={foto.url} alt={`Foto ${indice + 1}${indice === 0 ? ' (portada)' : ''}`} />
              {indice === 0 && <span className="admin-gimnasio__portada">Portada</span>}
              <div className="admin-gimnasio__acciones-foto">
                {indice > 0 && <button type="button" disabled={estado.ocupado} onClick={() => portada(indice)}>Usar de portada</button>}
                <button type="button" disabled={estado.ocupado || indice === 0} aria-label={`Mover la foto ${indice + 1} antes`} onClick={() => mover(indice, -1)}>
                  <Icono nombre="chevronIzquierda" tamano={16} />
                </button>
                <button type="button" disabled={estado.ocupado || indice === fotos.length - 1} aria-label={`Mover la foto ${indice + 1} después`} onClick={() => mover(indice, 1)}>
                  <Icono nombre="chevronDerecha" tamano={16} />
                </button>
                <button type="button" disabled={estado.ocupado} aria-label={`Quitar la foto ${indice + 1}`} onClick={() => quitar(foto)}>
                  <Icono nombre="basura" tamano={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {disponibles > 0 && (
        <>
          <input ref={entrada} id={`fotos-gimnasio-${gimnasio.id}`} className="solo-lector" type="file" accept="image/jpeg,image/png,image/webp" multiple
            onChange={subir} disabled={estado.ocupado} />
          <label htmlFor={`fotos-gimnasio-${gimnasio.id}`} className="admin__boton admin-gimnasio__subir">
            <Icono nombre="camara" tamano={16} /> {estado.ocupado ? 'Subiendo…' : `Subir fotos (${reglasFotos.formatos})`}
          </label>
        </>
      )}
      {estado.mensaje && <p role="status">{estado.mensaje}</p>}
      {estado.error && <p role="alert" className="admin__error">{estado.error}</p>}
    </fieldset>
  );
}
