import { db, pool } from '@/shared/db/client';
import { sql } from 'drizzle-orm';

export async function migrateClusterMemberships() {
  console.log('🔄 Ejecutando migración de cluster_memberships...');

  // 1. Crear tabla cluster_memberships si no existe
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.cluster_memberships (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      cluster_id UUID NOT NULL REFERENCES public.clusters(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'LOCAL_ADMIN',
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      CONSTRAINT cluster_memberships_user_cluster_unique UNIQUE (user_id, cluster_id)
    );
    CREATE INDEX IF NOT EXISTS cluster_memberships_user_idx ON public.cluster_memberships(user_id);
    CREATE INDEX IF NOT EXISTS cluster_memberships_cluster_idx ON public.cluster_memberships(cluster_id);
  `);

  // 2. Poblar desde user_assignments
  const res1 = await pool.query(`
    INSERT INTO public.cluster_memberships (user_id, cluster_id, role)
    SELECT ua.user_id, ua.cluster_id, ua.role
    FROM public.user_assignments ua
    WHERE ua.cluster_id IS NOT NULL
    ON CONFLICT (user_id, cluster_id) DO NOTHING
    RETURNING id;
  `);
  console.log(`✅ Asignaciones migradas desde user_assignments: ${res1.rowCount}`);

  // 3. Verificar si la columna cluster_id existe en users y poblar
  const hasClusterCol = await pool.query(`
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'cluster_id'
  `);

  if (hasClusterCol.rows.length > 0) {
    const res2 = await pool.query(`
      INSERT INTO public.cluster_memberships (user_id, cluster_id, role)
      SELECT u.id, u.cluster_id, COALESCE(ua.role, 'LOCAL_ADMIN')
      FROM public.users u
      LEFT JOIN public.user_assignments ua ON ua.user_id = u.id
      WHERE u.cluster_id IS NOT NULL
      ON CONFLICT (user_id, cluster_id) DO NOTHING
      RETURNING id;
    `);
    console.log(`✅ Asignaciones migradas desde users.cluster_id: ${res2.rowCount}`);
  }

  // 4. Mostrar conteo total
  const countRes = await pool.query(`SELECT count(*) as total FROM public.cluster_memberships`);
  console.log(`🎉 Total de membresías activas en cluster_memberships: ${countRes.rows[0].total}`);
}

if (require.main === module) {
  migrateClusterMemberships()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Error en migración:', err);
      process.exit(1);
    });
}
