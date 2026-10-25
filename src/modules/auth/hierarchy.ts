/**
 * Jerarquía numérica de roles y reglas de autorización para reseteo de contraseñas.
 *
 * Niveles de privilegio:
 * 1. SUPERUSER (Global / Platform Owner) - Nivel 4: Puede resetear a cualquier usuario del sistema.
 * 2. TENANT_ADMIN (Administrador de Desarrollo) - Nivel 3: Puede resetear a roles subordinados dentro de los clusters de su desarrollo.
 * 3. LOCAL_ADMIN (Administrador de Condominio) - Nivel 2: Solo puede resetear roles subordinados dentro de su propio cluster.
 * 4. SECURITY_GUARD, CLUBHOUSE_STAFF, RESIDENT_OWNER, RESIDENT_TENANT - Nivel 1: No pueden resetear a otros usuarios.
 *
 * Regla estricta:
 * Un usuario jamás puede resetear la contraseña de alguien con su mismo nivel o nivel superior,
 * ni de usuarios fuera de su cluster asignado (salvo SUPERUSER).
 */

export const ROLE_HIERARCHY: Record<string, number> = {
  SUPERUSER: 4,
  TENANT_ADMIN: 3,
  LOCAL_ADMIN: 2,
  SECURITY_GUARD: 1,
  CLUBHOUSE_STAFF: 1,
  RESIDENT_OWNER: 1,
  RESIDENT_TENANT: 1,
  STAFF: 1,
  GUARD: 1,
  RESIDENT: 1,
};

/**
 * Evalúa si un actor con `actorRole` tiene permiso jerárquico y territorial
 * para resetear la contraseña de un usuario destino con `targetRole`.
 *
 * @param actorRole Rol del usuario solicitante (ej. 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER')
 * @param targetRole Rol del usuario cuya contraseña se desea resetear (ej. 'RESIDENT_OWNER')
 * @param actorClusterId Identificador del cluster del actor (o cluster activo en contexto)
 * @param targetClusterId Identificador del cluster del usuario destino
 * @returns boolean true si la operación está estrictamente autorizada
 */
export function canResetUserPassword(
  actorRole: string,
  targetRole: string,
  actorClusterId?: string,
  targetClusterId?: string
): boolean {
  const actorLevel = ROLE_HIERARCHY[actorRole] ?? 0;
  const targetLevel = ROLE_HIERARCHY[targetRole] ?? 0;

  // Regla 1: El nivel del actor debe ser estrictamente superior al nivel del destino.
  // Los usuarios con nivel <= 1 nunca pueden resetear a nadie.
  if (actorLevel <= 1 || actorLevel <= targetLevel) {
    return false;
  }

  // Regla 2: SUPERUSER tiene alcance global sobre cualquier cluster.
  if (actorRole === 'SUPERUSER') {
    return true;
  }

  // Regla 3: Para administradores (TENANT_ADMIN o LOCAL_ADMIN), el reseteo
  // solo está permitido dentro del mismo cluster asignado.
  if (!actorClusterId || !targetClusterId) {
    return false;
  }

  return actorClusterId === targetClusterId;
}

/**
 * Alias semántico de canResetUserPassword para gestión del ciclo de vida
 * (desactivación, reactivación y soft-delete de cuentas subordinadas).
 */
export const canManageUserLifecycle = canResetUserPassword;

