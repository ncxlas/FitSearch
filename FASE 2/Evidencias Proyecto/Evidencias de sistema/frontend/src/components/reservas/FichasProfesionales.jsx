import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../Avatar.jsx';
import Icono from '../Icono.jsx';
import { fechaHorario } from '../../services/agenda.js';
import { listarFichas, RUTA_OTROS_DOCUMENTOS, rutaFicha } from '../../services/fichas.service.js';
import './FichasProfesionales.css';

const cantidad = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// «Tus fichas por profesional» (SC-49, revisión del 28-11-2026), arriba del historial de Mis citas: una ficha por cada
// profesional con el que te atendiste o que te entregó documentos, para tener separadas sus citas y su documentación.
// Los documentos sin un profesional de FitSearch van en «Otros documentos».
export default function FichasProfesionales() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let activo = true;
    listarFichas().then((r) => { if (activo) { setDatos(r); setError(''); } }).catch((e) => activo && setError(e.message));
    return () => { activo = false; };
  }, [intento]);

  return (
    <section id="fichas" className="fichas-profesionales" aria-labelledby="titulo-fichas">
      <div className="fichas-profesionales__cabecera">
        <h2 id="titulo-fichas">Tus fichas por profesional</h2>
        <p className="texto-secundario">Tus citas y tu documentación con cada profesional, por separado.</p>
      </div>
      {error && <p role="alert" className="texto-secundario">No pudimos cargar tus fichas. <button type="button" className="boton-texto" onClick={() => setIntento((n) => n + 1)}>Reintentar fichas</button></p>}
      {!datos && !error && <p role="status" className="texto-secundario">Cargando tus fichas…</p>}
      {datos && (
        <ul className="fichas-profesionales__lista">
          {datos.fichas.map(({ profesional, totalCitas, resumen, totalDocumentos, proximaCita, ultimaCita }) => (
            <li key={profesional.id}>
              <Link to={rutaFicha(profesional.id)} className="ficha-profesional" aria-label={`Abrir mi ficha con ${profesional.nombre}`}>
                <Avatar className="ficha-profesional__avatar" nombre={profesional.nombre} fotoUrl={profesional.fotoUrl} texto={profesional.nombre.charAt(0).toUpperCase()} />
                <span className="ficha-profesional__datos">
                  <strong>{profesional.nombre}</strong>
                  <span>{profesional.especialidad}</span>
                  <span className="ficha-profesional__cifras">
                    <span><Icono nombre="calendario" tamano={14} /> {cantidad(totalCitas, 'cita', 'citas')}{resumen.realizadas ? ` · ${resumen.realizadas} realizadas` : ''}</span>
                    <span><Icono nombre="documento" tamano={14} /> {cantidad(totalDocumentos, 'documento', 'documentos')}</span>
                  </span>
                  <span className="ficha-profesional__fecha">
                    {proximaCita ? <>Próxima: {fechaHorario(proximaCita)}</> : ultimaCita ? <>Última: {fechaHorario(ultimaCita)}</> : 'Sin citas todavía'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li>
            <Link to={RUTA_OTROS_DOCUMENTOS} className="ficha-profesional ficha-profesional--otros" aria-label="Abrir otros documentos">
              <span className="ficha-profesional__avatar ficha-profesional__avatar--otros" aria-hidden="true"><Icono nombre="documento" tamano={22} /></span>
              <span className="ficha-profesional__datos">
                <strong>Otros documentos</strong>
                <span>De otros profesionales o instituciones</span>
                <span className="ficha-profesional__cifras"><span><Icono nombre="documento" tamano={14} /> {cantidad(datos.otros.totalDocumentos, 'documento', 'documentos')}</span></span>
              </span>
            </Link>
          </li>
        </ul>
      )}
      {datos && !datos.fichas.length && (
        <p className="texto-secundario fichas-profesionales__vacio">Cuando te atiendas con un profesional, aquí tendrás tu ficha con él: tus citas y los documentos que te entregue.</p>
      )}
    </section>
  );
}
