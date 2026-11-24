# QoreLiving — Especificación de Arquitectura Técnica

> **Versión:** 2.4.0 (Noviembre 2026)  
> **Ámbito:** Plataforma Integral Residencial y de Administración Condominal  
> **Stack:** Next.js 14+ (App Router), TypeScript Estricto, Tailwind CSS, Lucide Icons, Shadcn UI / Radix UI, Drizzle ORM, Web Push VAPID RFC 8292, PWA.

---

## 1. Diseño Visual: iOS Liquid Glass en Dark y Light Mode

La interfaz adopta la filosofía visual **iOS Liquid Glass**, combinando superficies translúcidas con desenfoque de fondo (`backdrop-blur-xl`), bordes finos con reflejo de luz, paleta de colores obsidian nocturna y acabados orgánicos en todos los portales.

### Principios Fundamentales:
1. **Gobernanza Centralizada del Tema:**
   - No existen botones flotantes ni selectores de tema en barras de navegación o encabezados.
   - La preferencia de apariencia (`Sistema` / `Claro` / `Oscuro`) se gestiona exclusivamente en `/cuenta` (`account-view.tsx`) y se sincroniza mediante `ThemeProvider` (`next-themes`) con clases CSS y variables de entorno.
2. **Homologación de Componentes:**
   - **Light Mode:** Superficies blancas flotantes (`bg-white/80` o `bg-slate-50`), bordes sutiles `border-slate-200/80` y sombras suaves (`shadow-xs` a `shadow-md`).
   - **Dark Mode:** Acabados translúcidos oscuros (`dark:bg-slate-900/75 dark:hover:bg-slate-800/80 dark:border-white/10 dark:text-slate-100 backdrop-blur-xl`).
3. **Excepciones Ópticas Obligatorias:**
   - **Pases de Visita (`/pases/[id]`):** El contenedor del código QR mantiene fondo blanco puro permanente (`bg-white p-3.5 rounded-2xl`) para garantizar contraste y lectura inmediata por cualquier lector óptico o cámara en caseta.
   - **Recibos Oficiales (`/recibos/[folio]`):** Incluye clases `print:bg-white print:text-slate-900` para exportación limpia a PDF o impresión física sin gasto innecesario de tinta oscura.

---

## 2. Multi-Tenancy y Cambio de Clúster Activo (`ClusterSwitcher`)

### Jerarquía de Entidades:
```
Tenant (Desarrolladora o Empresa de Administración)
  └── Developments (Desarrollos Inmobiliarios)
        └── Clusters (Privadas, Condominios o Fases)
              └── Units (Viviendas / Lotes)
                    └── User Assignments & Memberships
```

### Mecanismo de Cambio de Clúster (`ClusterSwitcher` & Server Action):
- El componente `ClusterSwitcher` en `AppShell.tsx` permite alternar entre privadas asignadas tanto en Desktop como en Mobile PWA.
- La Server Action `switchClusterAction(targetClusterId)` aplica validación estricta de autorización:
  * **SUPERUSER:** Puede alternar a cualquier clúster registrado en la base de datos.
  * **TENANT_ADMIN:** Puede alternar a cualquier clúster perteneciente a desarrollos de su Tenant.
  * **LOCAL_ADMIN / RESIDENTES:** Solo pueden alternar a clústeres donde cuenten con membresía activa verificada en `cluster_memberships` o asignación en `user_assignments`.
- **Persistencia de Sesión:** El cambio se almacena en la cookie `active_cluster_id` (`HttpOnly`, `SameSite=Lax`, `Path=/`), permitiendo a `getCurrentClusterContext()` resolver el contexto activo en cada Server Component y Server Action con revalidación inmediata de rutas (`/admin`, `/residente`, `/seguridad`, `/casaclub`).

---

## 3. Matriz de Notificaciones y Despacho Push (VAPID Web Push)

### Principios de Segmentación:
1. **Eventos de Vivienda (`unitId`):**
   - Notifican a todos los residentes activos (`RESIDENT_OWNER` y `RESIDENT_TENANT`) vinculados a la vivienda.
   - Aplica a: Recordatorios de adeudo, comprobantes de pago aprobados/rechazados, reversiones contables, recepción de paquetería en caseta y comunicados urgentes del clúster.
2. **Eventos Individuales de Usuario (`userId`):**
   - Notifican exclusivamente al usuario que originó o solicitó la acción.
   - Aplica a: Escaneo y acceso de un visitante en caseta (al titular que emitió el pase `createdBy`), resolución y avances en tickets de soporte (al creador del reporte), y aprobación o rechazo de reservaciones de amenidades (al residente solicitante `reservedBy`).
3. **Aislamiento Operativo del Clúster:**
   - Eventos operativos locales (notificaciones de nuevo ticket o arribo a caseta) se canalizan estrictamente a los `LOCAL_ADMIN`, `SECURITY_GUARD` o `CLUBHOUSE_STAFF` activos del clúster.
   - Los roles de plataforma global (`SUPERUSER`) y directiva corporativa (`TENANT_ADMIN`) están excluidos de recibir alertas operativas del día a día.

---

## 4. Motor de Escaneo QR y Lógica de Acceso (`Html5Qrcode`)

Para resolver problemas de lectura en pantallas OLED/LCD de smartphones desde Mobile Safari / iPhone:
- **Motor Dual:** Utiliza `Html5Qrcode` con aceleración de hardware `BarcodeDetector` cuando esté disponible y fallback a decodificación por software a 15 FPS.
- **Configuración Óptica:** `videoConstraints` con `facingMode: { ideal: "environment" }`, resolución HD `1280x720`, relación de aspecto 1.0 y zona de lectura (`qrbox`) calibrada al 78% del visor.
- **Normalizador Universal de Payloads (`qr-utils.ts`):** Extrae de forma transparente tokens JWT, parámetros de consulta (`?t=...`, `?token=...`), URLs directas (`/pases/[id]`), objetos JSON y UUIDs directos, permitiendo validar tanto carnets de residentes como pases de visita emitidos desde cualquier canal.
- **Control de Concurrencia y Feedback Inmediato:** Semáforo de bloqueo `isScanningLock` con feedback háptico (`navigator.vibrate(100)`) y animación de transición `"Validando código QR..."` para evitar bloqueos perceptuales en el operador de caseta.

---

## 5. Jerarquía de Gobierno y Aprovisionamiento de Usuarios (4 Niveles)

QoreLiving implementa un modelo de control de acceso basado en roles (RBAC) y gobernanza de cuatro niveles jerárquicos estrictos, respaldado por claves foráneas, índices únicos y verificación de alcance territorial/organizacional en cada Server Action:

### Nivel 1 — Platform Owner / Superuser (`SUPERUSER`)
- **Rutas de Operación:** `/superuser/metricas`, `/superuser/tenants`, `/superuser/desarrollos`, `/superuser/administradores`.
- **Aprovisionamiento B2B Atómico:** Crea empresas cliente (`tenants`) definiendo razón social, RFC, tarifa mensual SaaS (`monthlyFee`) y plan (`planName`), junto a su primer usuario maestro (`TENANT_ADMIN`) con contraseña inicial forzada a renovación en su primer ingreso (`must_change_password = true`).
- **Métricas Reales en Tiempo Real:** El Backoffice elimina todo dato ficticio o estático. Las tarjetas ejecutivas se alimentan de consultas Drizzle ORM sobre PostgreSQL:
  - **MRR & ARR Plataforma:** Suma real de `monthly_fee` de tenants activos. Si no hay tarifas, muestra `$0.00 MXN`.
  - **Empresas Clientes:** Conteo de tenants activos vs. suspendidos y porcentaje de retención real.
  - **Ecosistema Residencial:** Desarrollos, clústeres y viviendas totales vs. viviendas ocupadas por residentes.
  - **Actividad Operativa:** Contadores reales de accesos QR validados (`visitor_passes.used_at`), pagos conciliados/recibos emitidos (`payment_receipts`) y dispositivos Web Push suscritos (`push_subscriptions`).
- **Suspensión de Licencia con Efecto Inmediato:** Al suspender un tenant (`is_active = false`), el middleware de autenticación y `getCurrentClusterContext` bloquean automáticamente la sesión de todos los administradores, guardias y residentes de dicha organización.

### Nivel 2 — Tenant Admin (`TENANT_ADMIN`)
- **Rutas de Operación:** `/tenant`, `/tenant/clusters`, `/tenant/administradores`, `/tenant/garantias`, `/tenant/configuracion`.
- **Alcance Organizacional Estricto:** Puede crear desarrollos inmobiliarios y clústeres residenciales únicamente dentro de su propio `tenantId`.
- **Alta de Administradores Locales (`LOCAL_ADMIN`):** Otorga credenciales de acceso a administradores de privada y gestiona su matriz de membresías multiclúster (`cluster_memberships` y `user_assignments`).
- **Blindaje Backend:** Un `TENANT_ADMIN` tiene prohibido asignar o consultar clústeres pertenecientes a otras organizaciones, así como escalar privilegios a `SUPERUSER`.

### Nivel 3 — Administrador Local (`LOCAL_ADMIN`)
- **Rutas de Operación:** `/admin`, `/admin/residentes`, `/admin/finanzas`, `/admin/amenidades`, `/admin/comunicados`, `/admin/incidencias`, `/admin/configuracion`, `/admin/equipo`.
- **Padrón de Residentes:** Registra y audita viviendas asignando propietarios (`RESIDENT_OWNER`) e inquilinos (`RESIDENT_TENANT`) de su clúster activo.
- **Gestión de Personal Operativo (`/admin/equipo`):**
  - Alta y administración de **Guardias de Caseta (`SECURITY_GUARD`)** y **Staff de Casa Club (`CLUBHOUSE_STAFF`)**.
  - Activación y suspensión temporal de cuentas operativas sin eliminación física de registros.
  - Restablecimiento seguro de contraseñas temporales legibles (`Qore-XXXX`) con notificación por correo y cambio forzoso de clave.
- **Blindaje Backend:** El administrador local solo puede gestionar personal y residentes de las privadas donde tiene membresía activa verificada. No puede crear ni auto-asignarse roles superiores (`TENANT_ADMIN` o `SUPERUSER`).

### Nivel 4 — Usuarios Operativos y Residentes
- **Seguridad y Vigilancia (`SECURITY_GUARD`):** Acceso a `/seguridad` y `/seguridad/caseta` para escaneo de códigos QR vehiculares/peatonales y recepción/entrega de paquetería con PIN.
- **Staff de Amenidades (`CLUBHOUSE_STAFF`):** Acceso a `/clubhouse` y `/clubhouse/scanner` para validación de reservas y control de aforo en instalaciones comunes.
- **Residentes (`RESIDENT_OWNER` / `RESIDENT_TENANT`):** Acceso a `/residente` para carnet QR, generación de pases para visitas, comprobantes de pago, consulta de comunicados y reservaciones.


```mermaid
flowchart TD
    E[Evento en Módulo\nCaseta / Finanzas / Amenidades / Tickets / Avisos] --> S[web-push.ts\nsendPushToUser / sendPushToClusterAdmins / sendPushToTenantAdmins]
    S --> DB_NOTIF[1. Inserción In-App\nTabla notifications]
    S --> DB_SUB[2. Consulta Suscripciones\nTabla push_subscriptions]
    DB_SUB --> WP[3. webpush.sendNotification\nPromise.allSettled]
    WP --> PWA[4. Service Worker\nworker/index.ts -> push event]
    PWA --> UI_SYS[5. Alerta Push Nativa del SO\nBanner / Sonido / Notificación]
    UI_SYS --> CLICK[6. notificationclick\nNavega a data.url y hace focus]
    DB_NOTIF --> POP[NotificationsPopover\nCampana en AppShell]
```

### Componentes Clave:
1. **Esquema de Base de Datos (`src/shared/db/schema.ts`):**
   - `push_subscriptions`: Almacena `userId`, `endpoint`, `p256dh`, `auth`, `userAgent` y timestamps. Índice único sobre `endpoint`.
   - `notifications`: Buzón individual por usuario con `userId`, `announcementId`, `title`, `message`, `category`, `actionUrl`, `isRead`, `readAt`.
   - `announcements`: Registro histórico de comunicados emitidos en cascada (`scopeLevel`).
2. **Endpoints API (`/api/push/**`):**
   - `GET /api/push/public-key`: Entrega la llave pública VAPID en runtime.
   - `POST /api/push/subscribe`: Registra o actualiza la suscripción del dispositivo autenticado.
   - `DELETE /api/push/subscribe`: Elimina una suscripción cuando el usuario la revoca en su dispositivo.
3. **Service Worker (`worker/index.ts` & `@ducanh2912/next-pwa`):**
   - Escucha el evento `push`, parsea el payload JSON y construye la notificación nativa con icono, badge y URL de acción.
   - Escucha `notificationclick`, cierra la notificación, busca ventanas abiertas de QoreLiving y navega hacia `data.url`.
4. **Funciones de Despacho (`src/shared/lib/web-push.ts`):**
   - `sendPushToUser(userId, payload)`: Inserta el registro in-app, ejecuta `await Promise.allSettled` contra todas las terminales del usuario, y poda automáticamente suscripciones caducadas con código HTTP 404 o 410.
   - `sendPushToClusterAdmins(clusterId, payload)`: Resuelve y notifica a todos los administradores locales del fraccionamiento.
   - `sendPushToTenantAdmins(tenantId, payload)`: Notifica a administradores corporativos del Tenant.

### Matriz de Disparadores Automáticos (Event Triggers):
| Módulo | Evento Desencadenante | Destinatario | Ruta de Destino (`actionUrl`) | Categoría |
| :--- | :--- | :--- | :--- | :--- |
| **Caseta / Accesos** | Validación de ingreso de visita por QR | Residente anfitrión | `/residente/qr` | `ACCESO_VISITA` |
| **Caseta / Accesos** | Intento de QR no vigente / expirado / restringido | Residente anfitrión | `/residente/qr` | `ACCESO_SEGURIDAD` |
| **Paquetería** | Recepción de paquete en caseta (con PIN) | Residentes de la vivienda | `/residente/paquetes` | `PAQUETERIA` |
| **Paquetería** | Entrega de paquete retirado con PIN | Residentes de la vivienda | `/residente/paquetes` | `PAQUETERIA` |
### Matriz Estricta de Segmentación y Enrutamiento de Notificaciones por Rol y Clúster:

Todas las notificaciones operativas están estrictamente acotadas por `clusterId`, verificando `users.isActive = true`. Se garantiza que ninguna notificación del día a día llegue por error a `SUPERUSER` ni a `TENANT_ADMIN`:

| Evento del Negocio | Origen / Disparador | Destinatarios Únicos Autorizados | Exclusiones Explícitas | Ruta de Destino (`actionUrl`) | Categoría |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Incidencias Nuevas** | Reporte creado por residente (`createSupportTicket`) | `LOCAL_ADMIN` activos asignados a ese `clusterId` | `SUPERUSER`, `TENANT_ADMIN`, guardias, otros clústeres | `/admin/incidencias` | `INCIDENCIAS` |
| **Actualización de Incidencia** | Estado actualizado o nota técnica por administración | Residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) de la vivienda (`unitId`) | `SUPERUSER`, `TENANT_ADMIN`, personal no asignado a la vivienda | `/residente/incidencias` | `INCIDENCIAS` |
| **Comprobante Subido** | Residente envía comprobante (`confirm-receipt`) | `LOCAL_ADMIN` activos asignados a ese `clusterId` | `SUPERUSER`, `TENANT_ADMIN`, personal de otros clústeres | `/admin/finanzas/conciliaciones` | `FINANZAS` |
| **Comprobante Aprobado / Rechazado** | Administrador valida comprobante (`review-proof`) | Residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) de la vivienda (`unitId`) | `SUPERUSER`, `TENANT_ADMIN`, administradores | `/residente/finanzas` | `FINANZAS` |
| **Recordatorio de Adeudo** | Administrador emite cobranza 1-Click (`CLUSTER_DIRECT_UNIT`) | Residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) de la vivienda (`unitId`) | `SUPERUSER`, `TENANT_ADMIN`, cuentas inactivas | `/residente/finanzas` | `COBRANZA` |
| **Pase / Acceso Inválido en Caseta** | Escaneo QR denegado o pase no vigente en caseta | `SECURITY_GUARD` y `LOCAL_ADMIN` asignados a ese `clusterId` + residente titular | `SUPERUSER`, `TENANT_ADMIN`, otros clústeres | `/seguridad/caseta` | `ACCESO_SEGURIDAD` |
| **Llegada de Visita** | Visitante registra ingreso en caseta con pase QR | Residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) de la vivienda (`unitId`) | `SUPERUSER`, `TENANT_ADMIN`, personal ajeno a la vivienda | `/residente/qr` | `ACCESO_VISITA` |
| **Paquetería con PIN** | Guardia registra paquete recibido o entregado con PIN | Residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) de la vivienda (`unitId`) | `SUPERUSER`, `TENANT_ADMIN`, guardias | `/residente/paquetes` | `PAQUETERIA` |
| **Solicitud de Amenidad** | Residente solicita reserva sujeta a aprobación | `LOCAL_ADMIN` y `CLUBHOUSE_STAFF` activos asignados a ese `clusterId` | `SUPERUSER`, `TENANT_ADMIN`, guardias | `/admin/amenidades` | `AMENIDADES` |
| **Resolución de Amenidad** | Administrador o staff aprueba o rechaza reserva | Residente solicitante con cuenta activa (`reservedBy`) | `SUPERUSER`, `TENANT_ADMIN`, otros residentes | `/residente/amenidades/mis-reservas` | `AMENIDADES` |
| **Comunicados del Clúster** | Publicación masiva (`CLUSTER_BROADCAST`) | Residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) del `clusterId` | `SUPERUSER`, `TENANT_ADMIN`, cuentas inactivas | `/residente/comunicados` | `COMUNICADOS` |

### Soporte Especial para Apple iOS / iPadOS:
- Apple exige que las PWAs en iOS 16.4+ estén agregadas a la pantalla de Inicio para admitir la API Web Push.
- `usePushNotifications` detecta el estado `isIosSafariNotInstalled` y en `/cuenta` orienta al residente con instrucciones precisas para agregar la aplicación a Inicio (`Compartir > Agregar a Inicio`).

---

## 4. Experiencia de Usuario Desktop y Mobile PWA (Oleadas 1, 2 y 3)

### Oleada 1 — Ergonomía Global & Navegación PWA:
- Dock inferior móvil con 4 accesos directos + botón **"Más"** con apertura de un **iOS Bottom Sheet** (`Sheet`) que da acceso al 100% de los módulos del rol, selector de clúster activo, configuración de cuenta y cierre de sesión.
- Layouts de nivel de ruta unificados para `tenant/`, `seguridad/` y `clubhouse/` sin parpadeos visuales al navegar.
- Hero compacto en el portal del residente con acceso rápido en dos columnas (*Ver Carnet QR* y *Nuevo Pase*).

### Oleada 2 — Densidad de Información & Tablas Adaptables:
- Selector de visualización en el Padrón Residencial (`/admin/residentes`): **Tarjetas** vs. **Tabla Densa**, escaneando cientos de propiedades con indicadores de solvencia, saldo y acciones directas.
- Buscador y filtros pegajosos (`sticky top-16 z-20`) para no perder el contexto al hacer scroll en pantallas táctiles.
- Tablero de incidencias adaptado a móvil mediante pestañas segmentadas (`Abiertas`, `En Proceso`, `Resueltas`), eliminando el scroll horizontal forzado.
- Modal de reporte de incidencias accesible en cualquier punto del scroll y botón con captura de cámara trasera (`capture="environment"`) en conciliación bancaria.

### Oleada 3 — Desktop Avanzado, Previews en Vivo y Web Share:
- Formulario de configuración de privada (`/admin/configuracion`) segmentado en pestañas (*Cobranza y Cuotas*, *Contactos y Caseta*, *Identidad del Recibo*) y maquetado con **Live Receipt Preview** interactivo en tiempo real a 5 columnas.
- Expediente de vivienda (`/admin/residentes/[id]`) con **Cajón Lateral Deslizante (`Sheet` / Drawer)** para auditar recibos y cuotas sin perder de vista la información del residente.
- Botones de **Compartición Nativa Web Share API** (`navigator.share()`) con fallback automático a copiar al portapapeles en pases públicos (`/pases/[id]`) y recibos oficiales (`/recibos/[folio]`).

---

## 5. Auditoría de Infraestructura y Uso de Supabase

Tras auditar el código fuente, dependencias en `package.json`, variables de entorno y servicios en `src/`, el rol de Supabase en la arquitectura actual es el siguiente:

1. **Base de Datos Relacional (PostgreSQL):**
   - **Activa:** Supabase proporciona la instancia de PostgreSQL en la nube configurada en `DATABASE_URL` (`aws-1-us-west-2.pooler.supabase.com:5432/postgres`) a través del connection pooler, o fallback en contenedor local Docker para desarrollo/pruebas.
   - **Acceso:** Todas las operaciones DDL/DML se realizan exclusivamente mediante **Drizzle ORM**, sin llamadas directas al cliente Supabase REST ni PostgREST.
2. **Almacenamiento de Archivos (Storage):**
   - **Inactivo en Supabase:** Los comprobantes de pago, fotografías de incidencias y evidencias se almacenan localmente en el sistema de archivos (`src/server/services/storage.service.ts` utilizando la variable `UPLOAD_DIR`, por defecto `./uploads/receipts` en dev y `/app/uploads/receipts` en prod).
   - Los archivos se sirven de forma segura y autorizada a través de la ruta `/api/payments/receipt-view/[...path]`. Los buckets de Supabase Storage no están en uso activo.
3. **Autenticación (Auth):**
   - **Nativa en QoreLiving:** La autenticación principal de residentes, guardias y administradores se realiza mediante credenciales directas en PostgreSQL (contraseñas hasheadas con `bcryptjs`) y tokens JWT HS256 firmados con clave secreta y transmitidos en cookies `HttpOnly` (`qore_living_session`).
   - **Sincronización Opcional:** Existe una sincronización secundaria con Supabase Auth (`@supabase/supabase-js`) en `src/modules/auth/change-password-action.ts` y `src/modules/auth/actions.ts` que se activa únicamente si se configuran `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`.
4. **Tiempo Real (Realtime):**
   - **Inactivo en Supabase:** No se utilizan canales WebSocket de Supabase Realtime. Las actualizaciones en vivo se manejan mediante optimismo en Server Actions, revalidación de caché (`revalidatePath`), sondeo suave en la campana de notificaciones y Web Push nativo en segundo plano.
