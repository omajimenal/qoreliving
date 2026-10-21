# QoreLiving - Estado Actual y Contexto Técnico

## Arquitectura y Stack
- Next.js 14+ (App Router), TypeScript estricto, Tailwind CSS, Lucide Icons y Shadcn UI (Radix UI / Nova Geist).
- Drizzle ORM sobre PostgreSQL (Supabase / local en Docker).
- Arquitectura Multi-Tenant jerárquica: Tenant (SADASI) -> Desarrollo -> Clúster -> Unidad.

## Directrices de Diseño (AGENTS.md / HALLMARK.md)
- Light Mode Premium: Fondo `#F8FAFC`, tarjetas blancas flotantes con bordes sutiles `border-slate-200/80` y sombras suaves.
- Header del clúster: Degradado azul medianoche (`#0B1A2D` a `#1E3C60`).
- Responsividad Universal:
  - Pantallas md+ (Desktop): Sidebar fija `w-64` y área de trabajo al 100%.
  - Pantallas móviles (<768px): Formato compacto con navegación inferior y menús tipo drawer.

## Módulos Implementados y Funcionando
1. Core Multi-Tenant con selector dinámico de clústeres para administradores.
2. Finanzas: Registro manual directo por el administrador, generación de recibos foliados (REC-CLUSTER-AÑO-XXXX) y tabla inmutable `financial_audit_logs`.
3. Amenidades: Reglas de apertura configurables (Día 20 del mes previo, abierto todo el año, días rodantes), control de días hábiles (Casa Club fines de semana) y bloqueo de fechas ocupadas.
4. Accesos y Seguridad: Carnet QR dinámico (JWT con TTL de 60 s), escáner para Casa Club y paquetería en caseta con validación de PIN.
5. Postventa y Garantías: Clasificación de tickets (DEVELOPER_WARRANTY para SADASI vs COMMUNITY_MAINTENANCE para la privada).
6. SuperUser: Métricas globales y matriz de Feature Flags por privada.