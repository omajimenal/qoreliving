/**
 * Categorías de "Atención y Reportes" orientadas a la empresa administradora.
 * No requieren migración: se persisten sobre el enum existente `COMMUNITY_MAINTENANCE`
 * y la categoría elegida se antepone al título (ver `createSupportTicket`).
 */
export const REPORT_CATEGORIES = [
  {
    id: 'AREAS_COMUNES',
    label: 'Mantenimiento de Áreas Comunes',
    hint: 'Alumbrado, jardinería, fugas, desperfectos en áreas compartidas.',
  },
  {
    id: 'CONVIVENCIA',
    label: 'Convivencia Vecinal',
    hint: 'Ruido, mascotas o estacionamiento.',
  },
  {
    id: 'SEGURIDAD',
    label: 'Seguridad y Vigilancia',
    hint: 'Accesos, rondines, personas o situaciones sospechosas.',
  },
  {
    id: 'QUEJAS_SUGERENCIAS',
    label: 'Quejas y Sugerencias a la Administración',
    hint: 'Comentarios sobre el servicio o propuestas de mejora.',
  },
] as const;

export type ReportCategoryId = (typeof REPORT_CATEGORIES)[number]['id'];

export function getReportCategoryLabel(id: string | undefined): string | null {
  return REPORT_CATEGORIES.find((category) => category.id === id)?.label ?? null;
}

