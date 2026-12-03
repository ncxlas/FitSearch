import { useNavigate } from 'react-router-dom';
import reglas from '@shared/reglas.json';
import { useEspecialidades } from '../../services/especialidades.js';
import Icono from '../Icono.jsx';
import './BuscadorPortada.css';

export default function BuscadorPortada() {
  const navegar = useNavigate();
  const especialidades = useEspecialidades();

  function buscar(evento) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const parametros = new URLSearchParams();
    for (const clave of ['especialidad', 'comuna']) {
      const valor = datos.get(clave).trim();
      if (valor) parametros.set(clave, valor);
    }
    // El acceso protegido recuerda los filtros hasta después de iniciar sesión.
    navegar(`/profesionales${parametros.size ? `?${parametros}` : ''}`);
  }

  return (
    <form role="search" aria-label="Buscar profesionales por especialidad y comuna" onSubmit={buscar}>
      <label className="portada__filtro">
        <Icono nombre="medico" tamano={24} />
        <span>
          <span>Especialidad</span>
          <select name="especialidad" aria-label="Especialidad">
            <option value="">Todas las especialidades</option>
            {especialidades.map((nombre) => <option key={nombre}>{nombre}</option>)}
          </select>
        </span>
      </label>
      <label className="portada__filtro">
        <Icono nombre="pin" tamano={24} />
        <span>
          <span>Comuna</span>
          <input name="comuna" aria-label="Comuna" placeholder="Ej. Ñuñoa" maxLength={reglas.profesionales.comuna.max} />
        </span>
      </label>
      <button className="boton boton--principal"><Icono nombre="buscar" tamano={20} /> Buscar profesionales</button>
    </form>
  );
}
