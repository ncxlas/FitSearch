// RUT chileno (SC-49, feedback de usuaria del 27-11-2026). Se guarda siempre igual, sin puntos y con guion
// («12345678-5», K mayúscula), para que «12.345.678-5» y «12345678-5» no pasen por RUT distintos. El dígito verificador se
// calcula con el módulo 11.

// Dígito verificador del cuerpo numérico.
function digitoVerificador(cuerpo) {
  let suma = 0;
  [...cuerpo].reverse().forEach((n, i) => { suma += Number(n) * (2 + (i % 6)); });
  const resto = 11 - (suma % 11);
  return resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
}

// Devuelve el RUT normalizado o null si no es válido. Acepta puntos, espacios, guion opcional y k minúscula.
function normalizarRut(valor) {
  if (typeof valor !== 'string') return null;
  const limpio = valor.replace(/[.\s-]/g, '').toUpperCase();
  if (!/^\d{7,8}[\dK]$/.test(limpio)) return null;
  const cuerpo = limpio.slice(0, -1).replace(/^0+/, '');
  const digito = limpio.slice(-1);
  if (cuerpo.length < 7 || digitoVerificador(cuerpo) !== digito) return null;
  return `${cuerpo}-${digito}`;
}

const rutValido = (valor) => normalizarRut(valor) !== null;

module.exports = { normalizarRut, rutValido, digitoVerificador };
