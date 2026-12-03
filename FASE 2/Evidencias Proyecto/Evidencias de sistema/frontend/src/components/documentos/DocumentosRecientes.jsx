import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icono from '../Icono.jsx';
import SubirDocumento from './SubirDocumento.jsx';
import TarjetaDocumento from './TarjetaDocumento.jsx';
import { listarDocumentos } from '../../services/misDocumentos.js';
import './Documentos.css';

const VISIBLES = 3;

// Recuadro del Inicio, bajo «Próximas citas» (SC-49, feedback de usuaria): los últimos documentos guardados para
// encontrarlos rápido, con acceso a todos y a subir uno nuevo.
export default function DocumentosRecientes() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [subiendo, setSubiendo] = useState(false);
  useEffect(() => {
    let activo = true;
    listarDocumentos().then((r) => activo && setDatos(r)).catch(() => activo && setError(true));
    return () => { activo = false; };
  }, [revision]);
  const recientes = (datos?.documentos ?? []).slice(0, VISIBLES);
  return (
    <section className="documentos-recientes" aria-labelledby="titulo-documentos-recientes">
      <div className="agenda__cabecera">
        <h2 id="titulo-documentos-recientes"><Icono nombre="documento" />Mis documentos</h2>
        {/* SC-49 (28-11-2026): todos los documentos están en el historial de Mis citas, ordenados por profesional. */}
        <Link to="/citas?grupo=historial" aria-label="Ver todos tus documentos">Ver todos</Link>
      </div>
      {error && <p className="texto-secundario">No pudimos cargar tus documentos. <button type="button" className="boton-texto" onClick={() => { setError(false); setRevision((r) => r + 1); }}>Reintentar documentos</button></p>}
      {!datos && !error && <p role="status" className="texto-secundario">Cargando documentos…</p>}
      {datos && !recientes.length && <p className="texto-secundario">Aquí quedarán tus recetas, licencias y exámenes para tenerlos siempre a mano.</p>}
      {recientes.length > 0 && (
        <div className="documentos-recientes__lista">
          {recientes.map((d) => <TarjetaDocumento key={d.id} documento={d} compacta />)}
        </div>
      )}
      <button type="button" className="boton boton--secundario boton--compacto documentos-recientes__subir" onClick={() => setSubiendo(true)}>
        <Icono nombre="mas" tamano={16} /> Subir documento
      </button>
      {subiendo && <SubirDocumento profesionales={datos?.profesionales ?? []} onCerrar={() => setSubiendo(false)} onListo={() => setRevision((r) => r + 1)} />}
    </section>
  );
}
