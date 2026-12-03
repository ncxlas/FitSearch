import { useNavigate } from 'react-router-dom';
import { PlanAdjunto } from '../mensajes/PlanesPorChat.jsx';
import { guardarPlanAsistente } from '../../services/asistente.service.js';

const SECCION = { plan_comidas: 'planes-comida', plan_macros: 'plan' };

// Plan de macronutrientes o de comidas que armó el asistente del usuario (pedido del 03-12-2026). Es la misma tarjeta de
// los planes que llegan por el chat con un profesional: «Guardar en Comidas» lo guarda una sola vez y lleva a la persona
// directo a esa parte de Comidas. Si ya lo guardó, la tarjeta lo dice y enlaza a Comidas.
export default function PlanPropuesto({ mensajeId, plan }) {
  const navigate = useNavigate();
  return (
    <PlanAdjunto
      mensaje={{ id: mensajeId, adjunto: plan }}
      puedeGuardar
      textoBoton="Guardar en Comidas"
      guardarPlan={() => guardarPlanAsistente(mensajeId)}
      onGuardado={(resultado) => navigate(`/comidas?seccion=${resultado?.destino ?? SECCION[plan.tipo]}`)}
    />
  );
}
