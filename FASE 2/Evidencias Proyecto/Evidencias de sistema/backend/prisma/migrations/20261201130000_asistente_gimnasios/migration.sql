-- Revisión del PO del 01-12-2026: el asistente recomienda gimnasios igual que profesionales. Cada respuesta guarda si
-- bajo ella se muestran gimnasios reales (la persona buscaba uno), para volver a mostrarlos al reabrir la conversación.
-- AlterTable
ALTER TABLE `mensajes` ADD COLUMN `gimnasios` BOOLEAN NOT NULL DEFAULT false;
