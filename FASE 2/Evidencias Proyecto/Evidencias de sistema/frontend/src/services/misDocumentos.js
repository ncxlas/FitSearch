import reglas from '@shared/reglas.json';
import { solicitar } from './api.js';

// «Mis documentos» (SC-49, feedback de usuaria del 27-11-2026): recetas, licencias, exámenes y otros papeles de cada cuenta.
export const TIPOS_DOCUMENTO = reglas.documentos.tipos;
export const REGLAS_DOCUMENTOS = reglas.documentos;
export const ICONO_DOCUMENTO = { receta: 'pastilla', licencia: 'calendario', examen: 'grafico', orden: 'documento', certificado: 'escudo', informe: 'documento', otro: 'documento' };
const FORMATOS = ['application/pdf', 'image/jpeg', 'image/png'];

const consulta = (datos) => new URLSearchParams(Object.entries(datos).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();

// Revisa el archivo antes de enviarlo (la API lo vuelve a revisar por su contenido).
export function errorArchivo(archivo) {
  if (!archivo) return 'Elige el archivo del documento';
  if (archivo.type && !FORMATOS.includes(archivo.type)) return `Elige un ${reglas.documentos.formatos}`;
  if (archivo.size > reglas.documentos.maxMb * 1024 * 1024) return `El archivo debe pesar hasta ${reglas.documentos.maxMb} MB`;
  return '';
}
// Título sugerido a partir del nombre del archivo («receta_vitamina-d.pdf» → «receta vitamina d»).
export const tituloDesdeArchivo = (nombre = '') => nombre.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, reglas.documentos.titulo.max);

export const listarDocumentos = () => solicitar('/documentos');
export const subirDocumento = (datos, archivo) => solicitar(`/documentos?${consulta({ ...datos, nombre: archivo.name })}`, { metodo: 'POST', archivo });
export const eliminarDocumento = (id) => solicitar(`/documentos/${id}`, { metodo: 'DELETE' });
export const enviarDocumentoChat = (chatId, datos, archivo) => solicitar(`/chats/${chatId}/documentos?${consulta({ ...datos, nombre: archivo.name })}`, { metodo: 'POST', archivo });
export const guardarDocumentoChat = (chatId, mensajeId) => solicitar(`/chats/${chatId}/mensajes/${mensajeId}/guardar-documento`, { metodo: 'POST' });

// Abre el archivo en una pestaña nueva (o lo descarga si el navegador no puede mostrarlo). La pestaña se abre antes de
// pedir el archivo para que el navegador no la bloquee.
async function abrir(ruta, nombre) {
  const pestana = window.open('', '_blank');
  try {
    const blob = await solicitar(ruta, { descargar: true });
    const url = URL.createObjectURL(blob);
    if (pestana) pestana.location.href = url;
    else {
      const enlace = document.createElement('a');
      enlace.href = url; enlace.download = nombre; enlace.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    pestana?.close();
    throw error;
  }
}
export const abrirDocumento = (documento) => abrir(`/documentos/${documento.id}/archivo`, documento.nombreArchivo);
export const abrirDocumentoChat = (chatId, mensajeId, nombre) => abrir(`/chats/${chatId}/mensajes/${mensajeId}/archivo`, nombre);

export const tamanoLegible = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toLocaleString('es-CL', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
