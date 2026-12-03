import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Alerta from '../components/Alerta.jsx';
import EstadoVacio from '../components/EstadoVacio.jsx';
import Icono from '../components/Icono.jsx';
import SubirDocumento from '../components/documentos/SubirDocumento.jsx';
import TarjetaDocumento from '../components/documentos/TarjetaDocumento.jsx';
import { eliminarDocumento, listarDocumentos, TIPOS_DOCUMENTO } from '../services/misDocumentos.js';
import { RUTA_HISTORIAL } from '../services/fichas.service.js';
import '../components/documentos/Documentos.css';
import '../components/reservas/FichasProfesionales.css';

const normalizar = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

// «Otros documentos» (SC-49): los papeles que no son de un profesional de FitSearch (de otra consulta, una clínica o un
// examen), agrupados por quién los entregó. Desde la revisión del PO del 28-11-2026 los documentos de cada profesional
// están en su ficha del historial de Mis citas, y esta página queda para el resto; ya no tiene botón propio en el menú.
export default function MisDocumentos() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [tipo, setTipo] = useState('todos');
  const [texto, setTexto] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    let activo = true;
    listarDocumentos()
      .then((r) => { if (activo) { setDatos(r); setError(''); } })
      .catch((e) => activo && setError(e.message));
    return () => { activo = false; };
  }, [revision]);

  const propios = useMemo(() => (datos?.documentos ?? []).filter((d) => !d.profesional), [datos]);
  const grupos = useMemo(() => {
    const buscado = normalizar(texto.trim());
    const visibles = propios.filter((d) => (tipo === 'todos' || d.tipo === tipo)
      && (!buscado || normalizar(`${d.titulo} ${d.emisor ?? ''} ${d.tipoEtiqueta}`).includes(buscado)));
    const mapa = new Map();
    for (const d of visibles) {
      const clave = d.emisor ?? 'Sin indicar quién lo entregó';
      mapa.set(clave, [...(mapa.get(clave) ?? []), d]);
    }
    return [...mapa.entries()];
  }, [propios, tipo, texto]);

  async function eliminar(documento) {
    await eliminarDocumento(documento.id);
    setAviso(`Eliminaste «${documento.titulo}».`);
    setRevision((r) => r + 1);
  }

  const total = propios.length;
  return (
    <section className="mis-documentos" aria-labelledby="titulo-documentos">
      <Link to={RUTA_HISTORIAL} className="mi-ficha__volver"><Icono nombre="flechaIzquierda" tamano={18} /> Volver al historial</Link>
      <header className="mis-documentos__cabecera">
        <div>
          <h1 id="titulo-documentos">Otros documentos</h1>
          <p className="texto-secundario">
            Recetas, licencias y exámenes de otros profesionales o instituciones. Los de tus profesionales de FitSearch están en
            la ficha de cada uno. Solo tú puedes verlos.
          </p>
        </div>
        <button type="button" className="boton boton--principal" onClick={() => setSubiendo(true)}><Icono nombre="mas" tamano={18} /> Subir documento</button>
      </header>
      {aviso && <Alerta tipo="exito">{aviso}</Alerta>}
      {error && <div><Alerta>{error}</Alerta><button type="button" className="boton-texto" onClick={() => setRevision((r) => r + 1)}>Reintentar</button></div>}
      {!datos && !error && <p role="status">Cargando tus documentos…</p>}
      {datos && total > 0 && (
        <div className="mis-documentos__filtros">
          <label className="mis-documentos__buscar">
            <span className="solo-lector">Buscar documentos</span>
            <Icono nombre="buscar" tamano={18} />
            <input type="search" className="campo__control" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre o institución" />
          </label>
          <div className="mis-documentos__tipos" role="group" aria-label="Tipo de documento">
            {[{ valor: 'todos', etiqueta: 'Todos' }, ...TIPOS_DOCUMENTO].map(({ valor, etiqueta }) => (
              <button key={valor} type="button" className="chip" aria-pressed={tipo === valor} onClick={() => setTipo(valor)}>{etiqueta}</button>
            ))}
          </div>
        </div>
      )}
      {datos && total === 0 && (
        <EstadoVacio icono="documento" titulo="Aún no tienes otros documentos"
          accion={<button type="button" className="boton boton--secundario boton--compacto" onClick={() => setSubiendo(true)}>Subir un documento</button>}>
          Sube una foto o un PDF de las recetas, licencias o exámenes que te entregaron fuera de FitSearch.
        </EstadoVacio>
      )}
      {datos && total > 0 && !grupos.length && <p className="texto-secundario">No hay documentos con ese filtro.</p>}
      {grupos.map(([quien, documentos]) => (
        <section key={quien} className="mis-documentos__grupo" aria-label={`Documentos de ${quien}`}>
          <h2>{quien} <span>{documentos.length}</span></h2>
          <div className="mis-documentos__lista">
            {documentos.map((d) => <TarjetaDocumento key={d.id} documento={d} onEliminar={eliminar} />)}
          </div>
        </section>
      ))}
      {subiendo && (
        <SubirDocumento onCerrar={() => setSubiendo(false)}
          onListo={({ documento }) => { setAviso(`Guardaste «${documento.titulo}» en tus documentos.`); setRevision((r) => r + 1); }} />
      )}
    </section>
  );
}
