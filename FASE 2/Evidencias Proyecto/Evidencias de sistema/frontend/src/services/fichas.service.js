import { solicitar } from './api.js';

// Fichas por profesional del historial de Mis citas (SC-49, revisión del 28-11-2026).
export const listarFichas = () => solicitar('/fichas');
export const obtenerFicha = (profesionalId) => solicitar(`/fichas/${profesionalId}`);
export const rutaFicha = (profesionalId) => `/citas/profesional/${profesionalId}`;
export const RUTA_OTROS_DOCUMENTOS = '/citas/otros-documentos';
export const RUTA_HISTORIAL = '/citas?grupo=historial';
