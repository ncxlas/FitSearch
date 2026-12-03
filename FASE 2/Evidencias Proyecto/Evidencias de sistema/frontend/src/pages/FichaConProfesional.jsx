import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import EstadoVacio from '../components/EstadoVacio.jsx';
import Icono from '../components/Icono.jsx';
import DocumentacionPareja from '../components/documentos/DocumentacionPareja.jsx';
import { ESTADOS, estadoVisible } from '../components/agenda/semana.js';
import { fechaHorario } from '../services/agenda.js';
import { obtenerFicha, RUTA_HISTORIAL } from '../services/fichas.service.js';
import '../components/reservas/FichasProfesionales.css';
import './Agenda.css';
import './ListadoReservas.css';

const cantidad = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// «Mi ficha con …» (SC-49, revisión del PO del 28-11-2026): la ficha de la persona con uno de sus profesionales, como la
// que ve el profesional en Clientes › Ver historial. Muestra la documentación con él ordenada por fecha (la que subió,
// la que guardó y la que se enviaron por el chat) y el registro de todas sus citas con él.
export default function FichaConProfesional() {
  const { profesionalId } = useParams();
  const [estado, setEstado] = useState({ clave: null });
  const [revision, setRevision] = useState(0);
  const [seccion, setSeccion] = useState('documentacion');
  const clave = `${profesionalId}:${revision}`;
  useEffect(() => {
    let activo = true;
    obtenerFicha(profesionalId)
      .then((datos) => activo && setEstado({ clave, datos }))
      .catch((error) => activo && setEstado({ clave, error }));
    return () => { activo = false; };
  }, [clave, profesionalId]);
  const volver = <Link to={RUTA_HISTORIAL} className="mi-ficha__volver"><Icono nombre="flechaIzquierda" tamano={18} /> Volver al historial</Link>;
  const cargando = estado.clave !== clave && !estado.datos;

  if (cargando) return <section className="mi-ficha">{volver}<p role="status">Cargando tu ficha…</p></section>;
  if (estado.error) {
    return (
      <section className="mi-ficha">
        {volver}
        {estado.error.estado === 404
          ? <EstadoVacio icono="documento" titulo="No encontramos esta ficha" nivel={1}>Solo tienes ficha con los profesionales con los que te atendiste o que te entregaron documentos.</EstadoVacio>
          : <div><p role="alert">{estado.error.message}</p><button type="button" className="boton boton--secundario boton--compacto" onClick={() => setRevision((n) => n + 1)}>Reintentar</button></div>}
      </section>
    );
  }
  const { profesional, chatId, resumen, citas, documentos } = estado.datos;
  return (
    <section className="mi-ficha" aria-labelledby="titulo-mi-ficha" data-seccion={seccion}>
      {volver}
      <header className="mi-ficha__cabecera">
        <Avatar className="mi-ficha__avatar" nombre={profesional.nombre} fotoUrl={profesional.fotoUrl} texto={profesional.nombre.charAt(0).toUpperCase()} />
        <div>
          <p className="texto-secundario">Mi ficha con</p>
          <h1 id="titulo-mi-ficha">{profesional.nombre}</h1>
          <p className="texto-secundario">{profesional.especialidad} · {cantidad(citas.length, 'cita', 'citas')} · {cantidad(documentos.length, 'documento', 'documentos')}</p>
        </div>
        <div className="mi-ficha__enlaces">
          {chatId && <Link to={`/mensajes/${chatId}`} className="boton boton--secundario boton--compacto"><Icono nombre="chat" tamano={16} /> Mensajes</Link>}
          <Link to={`/profesionales/${profesional.id}`} className="boton boton--principal boton--compacto"><Icono nombre="calendario" tamano={16} /> Reservar otra hora</Link>
        </div>
      </header>
      <div className="segmentos mi-ficha__secciones" role="group" aria-label="Secciones de la ficha">
        <button type="button" className="segmentos__opcion" aria-pressed={seccion === 'citas'} aria-controls="mi-ficha-resumen mi-ficha-citas"
          onClick={() => setSeccion('citas')}>Citas</button>
        <button type="button" className="segmentos__opcion" aria-pressed={seccion === 'documentacion'} aria-controls="mi-ficha-documentacion"
          onClick={() => setSeccion('documentacion')}>Documentación</button>
      </div>
      <ul id="mi-ficha-resumen" className="mi-ficha__resumen" aria-label="Tus citas por estado">
        <li><strong>{resumen.realizadas}</strong> Realizadas</li>
        <li><strong>{resumen.proximas}</strong> Próximas</li>
        <li><strong>{resumen.canceladas}</strong> Canceladas</li>
      </ul>
      <div className="mi-ficha__columnas">
      <section id="mi-ficha-citas" className="mi-ficha__panel mi-ficha__citas-panel" aria-labelledby="titulo-citas-ficha">
        <h2 id="titulo-citas-ficha"><Icono nombre="calendario" tamano={20} /> Tus citas con {profesional.nombre}</h2>
        <p className="texto-secundario">De la más reciente a la más antigua. Horarios en hora de Chile (Santiago).</p>
        {!citas.length && <p className="texto-secundario">Aún no tienes citas con {profesional.nombre}.</p>}
        <ol className="mi-ficha__citas">
          {citas.map((c) => {
            const visible = estadoVisible({ estado: c.estado, pasada: c.pasada });
            return (
              <li key={c.id} className="mi-ficha__cita">
                <div className="mi-ficha__cita-fila">
                  <span className={`agenda__estado agenda__estado--${visible}`}>{ESTADOS[visible]}</span>
                  {c.asistenciaConfirmada && !c.pasada && <span className="agenda__asistencia"><Icono nombre="calendarioCheck" tamano={15} /> Asistencia confirmada</span>}
                </div>
                <p><strong>{fechaHorario(c.horario)}</strong></p>
                {c.lugar && <p className="mi-ficha__lugar"><Icono nombre="pin" tamano={14} /> {c.lugar.nombre} · {c.lugar.direccion}, {c.lugar.comuna}</p>}
                {c.mensaje && <p className="mi-ficha__mensaje">«{c.mensaje}»</p>}
              </li>
            );
          })}
        </ol>
        <p className="texto-secundario">Para cancelar o confirmar una cita próxima, entra a <Link to="/citas">Mis citas</Link>.</p>
      </section>
      <aside id="mi-ficha-documentacion" className="mi-ficha__panel mi-ficha__documentacion" aria-label={`Documentación con ${profesional.nombre}`}>
        <DocumentacionPareja perspectiva="usuario" otro={profesional.nombre} profesional={profesional} chatId={chatId} entradas={documentos}
          onCambio={() => setRevision((n) => n + 1)} />
      </aside>
      </div>
    </section>
  );
}
