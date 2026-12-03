import './CampoRut.css';

// Campo del RUT dentro del formulario de reserva (SC-49; el hook useRutPendiente dice si hay que pedirlo).
export default function CampoRut({ id, valor, onCambio, error, disabled }) {
  return (
    <div className={`campo campo-rut${error ? ' campo--error' : ''}`}>
      <label htmlFor={id} className="campo__etiqueta">Tu RUT</label>
      <input id={id} name="rut" className="campo__control" value={valor} onChange={(e) => onCambio(e.target.value)} disabled={disabled}
        required inputMode="text" autoComplete="off" maxLength={12} placeholder="12.345.678-5"
        aria-invalid={Boolean(error)} aria-describedby={`${id}-ayuda`} />
      {error
        ? <p id={`${id}-ayuda`} className="campo__mensaje" role="alert">{error}</p>
        : <p id={`${id}-ayuda`} className="campo__ayuda">Te lo pedimos una sola vez: el profesional lo necesita para identificarte (por ejemplo, en recetas o licencias). No se puede repetir entre cuentas de usuario.</p>}
    </div>
  );
}
