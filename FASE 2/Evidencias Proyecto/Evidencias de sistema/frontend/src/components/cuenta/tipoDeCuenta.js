// Cómo se nombra cada tipo de cuenta en «Cambiar de cuenta» y «Cerrar sesión» (SC-49).
const TIPO = { usuario: 'Cuenta de usuario', profesional: 'Cuenta profesional', administrador: 'Administrador' };
export const tipoDeCuenta = (usuario) => (usuario.rolConfirmado === false ? 'Sin tipo de cuenta elegido' : TIPO[usuario.rol] ?? usuario.rol);
