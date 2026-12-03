// Cuentas guardadas en este navegador para cambiar de una a otra sin cerrar sesión (SC-49, feedback de usuaria del
// 27-11-2026: «yo soy usuario, también tengo mi cuenta profesional, y la cuenta de mi abuela y de mi mamá»).
// Cada cuenta se guarda donde corresponde a su sesión (DAS, D17): con «Recordarme» en localStorage (sobrevive al cerrar
// el navegador) y sin él en sessionStorage (se borra al cerrarlo). La sesión activa sigue en «fitsearch_sesion»
// (services/api.js); esta lista solo recuerda las demás para poder volver a ellas.
const CLAVE = 'fitsearch_cuentas';
export const MAX_CUENTAS = 5;

function leer(almacen) {
  try {
    const lista = JSON.parse(almacen.getItem(CLAVE) || '[]');
    return Array.isArray(lista) ? lista.filter((c) => c?.token && c?.usuario?.id) : [];
  } catch { return []; }
}
function escribir(almacen, lista) {
  try {
    if (lista.length) almacen.setItem(CLAVE, JSON.stringify(lista));
    else almacen.removeItem(CLAVE);
  } catch { /* Sin almacenamiento, solo queda la sesión activa. */ }
}

// Todas las cuentas guardadas, primero las recordadas, sin repetir.
export function leerCuentas() {
  const vistas = new Set();
  return [...leer(localStorage).map((c) => ({ ...c, recordar: true })), ...leer(sessionStorage).map((c) => ({ ...c, recordar: false }))]
    .filter((c) => (vistas.has(c.usuario.id) ? false : vistas.add(c.usuario.id)));
}

// Agrega o actualiza una cuenta (por ejemplo, al iniciar sesión o al cambiar su nombre). Devuelve la lista nueva.
export function guardarCuenta({ token, usuario }, recordar = false) {
  const entrada = { token, usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, rolConfirmado: usuario.rolConfirmado } };
  const otras = (almacen) => leer(almacen).filter((c) => c.usuario.id !== usuario.id);
  escribir(recordar ? sessionStorage : localStorage, otras(recordar ? sessionStorage : localStorage));
  escribir(recordar ? localStorage : sessionStorage, [...otras(recordar ? localStorage : sessionStorage), entrada]);
  return leerCuentas();
}

export function quitarCuenta(usuarioId) {
  for (const almacen of [localStorage, sessionStorage]) escribir(almacen, leer(almacen).filter((c) => c.usuario.id !== usuarioId));
  return leerCuentas();
}

export function olvidarCuentas() {
  for (const almacen of [localStorage, sessionStorage]) escribir(almacen, []);
}
