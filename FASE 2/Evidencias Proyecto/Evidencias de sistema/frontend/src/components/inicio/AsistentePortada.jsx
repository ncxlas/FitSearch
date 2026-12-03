import { Link } from 'react-router-dom';
import Icono from '../Icono.jsx';
import './AsistentePortada.css';

export default function AsistentePortada() {
  return (
    <section id="asistente-portada" data-revelar className="portada__asistente portada__ancho" aria-labelledby="titulo-asistente-portada">
      <div className="portada__asistente-texto">
        <h2 id="titulo-asistente-portada">Pregunta como hablas.<br /><span>El asistente te orienta.</span></h2>
        <p>Cuéntale qué te pasa o qué quieres lograr. Te sugiere qué especialista consultar, registra tus comidas por ti y guarda la conversación para retomarla cuando vuelvas.</p>
        <Link to="/asistente" className="boton boton--principal">Conoce al asistente IA <Icono nombre="flecha" tamano={18} className="portada__flecha" /></Link>
        <p className="portada__asistente-nota">Orientación general: no reemplaza la atención de un profesional de salud.</p>
      </div>
      <figure className="portada__conversacion" data-escena aria-label="Ejemplo de conversación con el asistente">
        <figcaption><span className="portada__conversacion-avatar"><Icono nombre="chispa" tamano={18} /></span> Asistente FitSearch <span className="portada__conversacion-ejemplo">Ejemplo</span></figcaption>
        <p className="portada__mensaje portada__mensaje--persona">Me duele la rodilla cuando salgo a trotar. ¿A quién debería consultar?</p>
        <div className="portada__mensaje portada__mensaje--asistente">
          <p>Si el dolor aparece al trotar y no cede con unos días de descanso, conviene que te evalúe un kinesiólogo: revisará cómo pisas y qué ejercicios te ayudan.</p>
          <Link to="/profesionales?especialidad=Kinesiolog%C3%ADa" className="portada__mensaje-tarjeta"><Icono nombre="profesional" tamano={18} /> Ver profesionales de Kinesiología <Icono nombre="flecha" tamano={16} className="portada__flecha" /></Link>
        </div>
        <p className="portada__mensaje portada__mensaje--persona">Agrega 150 g de avena a mi desayuno.</p>
        <div className="portada__mensaje portada__mensaje--asistente">
          <span className="portada__mensaje-tarjeta portada__mensaje-tarjeta--comida"><Icono nombre="check" tamano={18} /> Agregado a tus comidas de hoy: avena, 150 g, desayuno</span>
        </div>
      </figure>
    </section>
  );
}
