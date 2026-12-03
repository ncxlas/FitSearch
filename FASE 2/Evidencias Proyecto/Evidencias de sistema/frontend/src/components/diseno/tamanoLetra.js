import { useLayoutEffect, useState } from 'react';

// Tamaño de la letra de la app (30-11-2026), en Configuración › Apariencia. Se guarda en este navegador, igual que el
// tema, y cambia el tamaño base de la página (index.css, :root[data-letra]): casi todos los textos y espacios están en
// rem, así que la app entera crece o se achica pareja.
export const TAMANOS_LETRA = [
  { valor: 'pequena', nombre: 'Pequeña' },
  { valor: 'normal', nombre: 'Normal' },
  { valor: 'grande', nombre: 'Grande' },
  { valor: 'muy-grande', nombre: 'Muy grande' },
];
export const TAMANO_NORMAL = 'normal';
const CLAVE = 'fitsearch_tamano_letra';

function leerGuardado() {
  try {
    const guardado = localStorage.getItem(CLAVE);
    return TAMANOS_LETRA.some(({ valor }) => valor === guardado) ? guardado : TAMANO_NORMAL;
  } catch { return TAMANO_NORMAL; }
}

export default function useTamanoLetra() {
  const [tamanoLetra, setTamanoLetra] = useState(leerGuardado);
  // Antes de pintar, para que la pantalla no aparezca un instante con la letra normal.
  useLayoutEffect(() => {
    document.documentElement.dataset.letra = tamanoLetra;
    return () => { delete document.documentElement.dataset.letra; };
  }, [tamanoLetra]);
  const cambiarTamanoLetra = (valor) => {
    setTamanoLetra(valor);
    try { localStorage.setItem(CLAVE, valor); } catch { /* El cambio sigue funcionando sin almacenamiento. */ }
  };
  return [tamanoLetra, cambiarTamanoLetra];
}
