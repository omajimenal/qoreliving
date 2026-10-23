import { db } from './client';
import { sql } from 'drizzle-orm';

async function migrateNotifications() {
  console.log('🚀 Iniciando migración de tablas de notificaciones y push subscriptions...');

  try {
    // 1. push_subscriptions
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        endpoint TEXT NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS push_subscriptions_endpoint_idx ON push_subscriptions (endpoint);
      CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);
    `);
    console.log('✅ Tabla push_subscriptions verificada/creada.');

    // 2. announcements
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS announcements (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        scope_level TEXT NOT NULL,
        target_tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        target_cluster_id UUID REFERENCES clusters(id) ON DELETE CASCADE,
        target_unit_id UUID REFERENCES units(id) ON DELETE CASCADE,
        target_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'NORMAL',
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        action_url TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS announcements_cluster_idx ON announcements (target_cluster_id);
      CREATE INDEX IF NOT EXISTS announcements_unit_idx ON announcements (target_unit_id);
      CREATE INDEX IF NOT EXISTS announcements_user_idx ON announcements (target_user_id);
      CREATE INDEX IF NOT EXISTS announcements_created_idx ON announcements (created_at);
    `);
    console.log('✅ Tabla announcements verificada/creada.');

    // 3. notifications
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        announcement_id UUID REFERENCES announcements(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        category TEXT NOT NULL,
        action_url TEXT,
        is_read BOOLEAN NOT NULL DEFAULT false,
        read_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id);
      CREATE INDEX IF NOT EXISTS notifications_user_read_idx ON notifications (user_id, is_read);
      CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications (created_at);
    `);
    console.log('✅ Tabla notifications verificada/creada.');

    console.log('🎉 Migración de notificaciones completada con éxito.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error ejecutando migración de notificaciones:', err);
    process.exit(1);
  }
}

migrateNotifications();
