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
6. SuperUser Backoffice: Métricas en vivo alimentadas 100% por Drizzle ORM sobre PostgreSQL (MRR/ARR real de cuotas SaaS de tenants activos, tasa de retención, ecosistema de desarrollos/clústeres/unidades ocupadas, accesos QR validados, pagos conciliados y suscripciones push activas). Directorio de tenants con alta atómica de empresa y usuario maestro `TENANT_ADMIN`.
7. Jerarquía de Gobierno y Aprovisionamiento en 4 Niveles:
   - Nivel 1 (Superuser): Alta y edición de Tenants con tarifa mensual SaaS y usuario `TENANT_ADMIN`, suspensión inmediata de organizaciones por mora, métricas reales y `/superuser/administradores`.
   - Nivel 2 (Tenant Admin): Desarrollos y clústeres, alta de `LOCAL_ADMIN` con asignaciones multiclúster acotadas estrictamente a su `tenantId`.
   - Nivel 3 (Admin Local): Residentes vinculados a casas de la privada y gestión del equipo operativo (`/admin/equipo`) para guardias de caseta (`SECURITY_GUARD`) y staff de amenidades (`CLUBHOUSE_STAFF`) con activación/suspensión y reseteo de claves temporales (`Qore-XXXX`).
   - Nivel 4 (Usuarios Finales): Operación acotada según rol en `/residente`, `/seguridad` y `/clubhouse`.
8. Motor de Escaneo QR Móvil de Caseta y Casa Club (`Html5Qrcode`):
   - Detección acelerada por hardware nativo (`useBarCodeDetectorIfSupported: true`).
   - Resolución HD 720p/1080p con cámara trasera ambiental (`facingMode: { ideal: "environment" }`).
   - Lente centrado al 78% con feedback háptico (`vibrate`) y estado visual `"Validando código QR..."` para evitar congelamiento de pantalla.
   - Decodificador resiliente multi-formato (`normalizeScannedQrPayload`): soporta JWT, URLs `/pases/[id]?t=...`, JSON y UUIDs directos con fallback a bitácora de pases.
   - Matriz de Notificaciones Estricta: eventos de vivienda (finanzas, paquetería, comunicados) se dirigen a `unitId` (todos los residentes activos), mientras que eventos de usuario (escaneo de pase de visita en caseta, resolución de tickets, reservaciones) se dirigen exclusivamente a `userId` del titular.

## Modelo de Negocio (actualizado 2026-11-02)
- Venta directa B2B a **empresas administradoras de condominios/privadas**, NO a constructoras.
- Por tanto, la UI y los payloads no deben tener referencias hardcodeadas a constructoras (ej. SADASI), "Garantías" o "Garantía de Vivienda".
- Nota: las secciones anteriores (jerarquía Tenant SADASI, tickets DEVELOPER_WARRANTY vs COMMUNITY_MAINTENANCE) reflejan el diseño original y están en proceso de alinearse a este modelo.

## Refactor Portal del Residente (PWA) - Requerimientos definidos
Estado: implementados el 2026-11-02 (tsc sin errores; falta prueba manual en móvil). Componentes nuevos en `src/modules/residents/portal/`, categorías en `src/modules/tickets/report-categories.ts`. Los nuevos reportes se guardan como `COMMUNITY_MAINTENANCE` con la categoría como prefijo del título (sin migración). Las vistas admin/tenant de garantías (`/tenant/garantias`) y el enum `DEVELOPER_WARRANTY` siguen existiendo para datos históricos. No alterar la lógica de negocio ni romper endpoints en producción.

### 1. Header móvil (< md)
- Izquierda: solo isotipo/logo QoreLiving (sin texto truncado).
- Ocultar el chip central de la privada.
- Derecha: solo campana de notificaciones y avatar.

### 2. Dashboard del residente (móvil)
- Reemplazar la cuadrícula 2x2 por un Hero de "Acceso Rápido" a ancho completo:
  - Botón primario grande "Ver Carnet QR" (modal/carnet con TOTP).
  - Botón secundario "Nuevo Pase de Visita".
- Compartir pase de visita: Web Share API nativa, con fallback a WhatsApp (`https://api.whatsapp.com/send?text=...`) con mensaje pre-redactado y enlace de acceso.
- Debajo del Hero:
  - Contenedor de Comunicados/Avisos Urgentes (dismissible, con alerta visual si hay no leídos).
  - Tarjeta horizontal compacta de Situación Financiera (saldo, badge "Al corriente"/adeudo, acceso a estado de cuenta).

### 3. Módulo "Atención y Reportes" (antes Postventa/Garantías)
- Categorías:
  - Mantenimiento de Áreas Comunes
  - Convivencia Vecinal (Ruido / Mascotas / Estacionamiento)
  - Seguridad y Vigilancia
  - Quejas y Sugerencias a la Administración
- Evidencia fotográfica: `<input type="file" accept="image/*" capture="environment">`.

## Módulo de Conciliación Bancaria con IA (implementado 2026-11-03)
Estado: implementado e integrado en backend y PWA del residente (`/residente/finanzas`).

### Servicios (`src/server/services/`)
- `storage.service.ts`: almacenamiento local fuera del bundle estático en `UPLOAD_DIR` (en producción `/app/uploads/receipts`, montado desde `/home/omarj/qoreliving-uploads/receipts` en el host; `./uploads/receipts` en desarrollo). Valida magic bytes (`detectReceiptMimeType`), bloquea path traversal (`resolveReceiptPath`) y guarda en `<tenantId>/<uuid>.<ext>` mediante `saveReceipt`.
- `receipt-extractor.service.ts`: extracción OCR/IA multimodal con Gemini (`GEMINI_API_KEY`, `GEMINI_MODEL`, default `gemini-2.5-flash`) que retorna `ExtractedReceiptData` (`tracking_key`, `amount`, `date`, `bank`, `sender_name`).
- `receipt-duplicate.service.ts`: validación anti-fraude por privada (`clusterId`) sobre `financial_audit_logs` y `payment_proofs`, más bloqueo transaccional `lockTrackingKey` (`pg_advisory_xact_lock`).

### Endpoints API
- `POST /api/payments/upload-receipt`: valida sesión del residente, guarda el comprobante en disco, extrae datos con IA, pre-valida que `tracking_key` no esté duplicada en el clúster y retorna `{ ok: true, receiptPath, data, duplicateChecked }`.
- `POST /api/payments/confirm-receipt`: recibe `{ receiptPath, tracking_key, amount, date, bank, chargeId }`, re-valida atómicamente con lock transaccional que `tracking_key` no exista en la privada, registra el comprobante en `payment_proofs` (`PRE_CONCILIATED` / `PENDING_REVIEW`), escribe el evento en `financial_audit_logs` y responde `{ ok: true, paymentId }`.
- `GET /api/payments/receipt-view/[...path]`: sirve el archivo desde `UPLOAD_DIR` con `Content-Type` verificado únicamente al residente dueño del comprobante o a un administrador autorizado del tenant/clúster.
- `POST /api/admin/payments/review-proof`: permite a `LOCAL_ADMIN`, `TENANT_ADMIN` o `SUPERUSER` aprobar (`APPROVE`: marca `payment_proofs.status = 'APPROVED'`, liquida `maintenance_invoices` en `PAID`, emite recibo oficial en `payment_receipts` y registra en `financial_audit_logs`) o rechazar (`REJECT`: marca `REJECTED`, guarda motivo en `admin_notes` y restaura la cuota a `PENDING`/`OVERDUE`) en una transacción atómica.

### Frontend Residente (`/residente/finanzas`) y Administrador (`/admin/finanzas/conciliaciones`)
- Residente (`src/modules/finance/resident-receipt-conciliator.tsx`):
  - Tarjeta destacada **"Reportar Pago con Comprobante"** y botón por cuota pendiente.
  - Modal con captura directa de cámara (`capture="environment"` y `accept="image/*"`), loader **"Analizando comprobante con IA..."**, formulario editable de confirmación (Monto, Banco, Clave SPEI, Fecha, Cuota) y actualización inmediata del estatus de la cuota a **"En revisión por administración"**.
- Administrador (`src/app/admin/finanzas/conciliaciones/page.tsx` y `src/modules/finance/admin-conciliation-inbox.tsx`):
  - Bandeja Split-View con cola de comprobantes en `PENDING_REVIEW` / `PRE_CONCILIATED`, visor de comprobante con controles de zoom, comparativa entre datos extraídos por IA y datos de la vivienda/cuota, botones **"Aprobar con 1 Clic"** y **"Rechazar Comprobante"** con motivos rápidos, y estado vacío **"¡Todo al día!"**.

### Generación Automática (Lazy Check) de Cuotas Ordinarias Mensuales (`src/modules/finance/billing-service.ts`)
- `ensureCurrentMonthInvoiceForUnit(unitId, clusterId, referenceDate)`: al cargar `/residente/finanzas`, `/residente` o el detalle de vivienda en administración (`getUnitDetail`), verifica de forma idempotente si existe en `maintenance_invoices` la cuota ordinaria del mes en curso (`YYYY-MM`). Si no existe, la crea automáticamente con concepto `"Cuota de Mantenimiento - <Mes> <Año>"` (ej. `"Cuota de Mantenimiento - Noviembre 2026"`), fecha de vencimiento el día 10 del mes (`YYYY-MM-10`), monto configurado en `clusters.maintenanceFee` (fallback `850.00`) y estatus `'PENDING'` (o `'OVERDUE'` si ya pasó el día 10), sincronizando `units.currentBalance` con la suma de cuotas pendientes/vencidas.

## Dark/Light Mode bajo iOS Liquid Glass (implementado 2026-11-22)
- Cobertura total en todos los portales: Residente, Admin, Caseta/Seguridad, Casa Club, Tenant Corporativo, Super Admin y Vistas Públicas (`/pases/[id]` y `/recibos/[folio]`).
- La preferencia de apariencia (`Sistema` / `Claro` / `Oscuro`) se gestiona exclusivamente en `/cuenta` (`account-view.tsx`). No existen selectores en navbar ni botones flotantes.
- Excepciones ópticas:
  * QR en `/pases/[id]` mantiene fondo blanco puro permanente (`bg-white p-3.5 rounded-2xl`) para escaneo instantáneo en caseta.
  * Recibos en `/recibos/[folio]` incluyen clases `print:bg-white print:text-slate-900` para impresión y exportación PDF limpia sin fondo oscuro.

## Selector de Clúster Activo (`ClusterSwitcher`) y Autorización Multi-Tenant (2026-11-22)
- `ClusterSwitcher` en la cabecera Desktop y Mobile de `AppShell.tsx` permite alternar la privada activa.
- Server Action `switchClusterAction(targetClusterId)`:
  * `SUPERUSER`: acceso global irrestricto.
  * `TENANT_ADMIN`: acceso a cualquier clúster del tenant corporativo.
  * `LOCAL_ADMIN` / `RESIDENTES`: restringido a clústeres donde posean membresía explícita (`clusterMemberships` o `userAssignments`).
- Persistencia en cookie `active_cluster_id` (`HttpOnly`, `SameSite=Lax`, `Path=/`), resuelta por `getCurrentClusterContext()`.

## Sistema Integral de Notificaciones: Web Push VAPID + In-App Dual Sync (2026-11-22)
- Protocolo: Web Push RFC 8292 con llaves VAPID (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` normalizado con prefijo `mailto:` o `https:` para compatibilidad con Apple APNs).
- Endpoints:
  * `GET /api/push/public-key`: retorna clave pública en runtime.
  * `POST /api/push/subscribe`: registra/actualiza suscripción de dispositivo en tabla `push_subscriptions` mediante upsert por `endpoint`, vinculando la terminal a la sesión del usuario activo.
  * `DELETE /api/push/subscribe`: elimina suscripción del usuario en su terminal.
- Service Worker (`worker/index.ts` compilado por `@ducanh2912/next-pwa`): escucha `push` con `renotify: true` y tags dinámicos para evitar que iOS Notification Center colapse alertas consecutivas, y `notificationclick` navegando a `data.url`.
- Despachadores (`src/shared/lib/web-push.ts`):
  * `sendPushToUser(userId, payload)`: inserta en `notifications` (buzón in-app), despacha Web Push con `Promise.allSettled`, poda suscripciones 404/410 y registra logs estructurados con conteo de éxito/fallo.
  * `sendPushToClusterAdmins(clusterId, payload)`: notifica a todos los administradores del clúster.
  * `sendPushToTenantAdmins(tenantId, payload)`: notifica a administradores de la desarrolladora/tenant.
- Disparadores en vivo y Tags Únicos:
  * Caseta/Accesos: ingreso de visita validado (`visit-entry-${passId}-${Date.now()}`), QR no vigente o denegado (`resident-qr-denied-${unitId}-${Date.now()}` / `visit-invalid-${passId}-${Date.now()}`).
  * Paquetería: paquete recibido con PIN (`parcel-received-${parcelId}-${Date.now()}`) y paquete entregado (`parcel-delivered-${parcelId}-${Date.now()}`).
  * Finanzas: comprobante reportado por residente (`proof-new-${paymentId}-${Date.now()}`); comprobante aprobado con folio (`proof-approved-${proofId}-${Date.now()}`); comprobante rechazado con motivo (`proof-rejected-${proofId}-${Date.now()}`); recordatorio de adeudo 1-Click (`payment-reminder-${invoiceId}-${Date.now()}`) enviado a todos los inquilinos y propietarios activos; reversión de pago (`reversal-${invoiceId}-${Date.now()}`).
  * Comunicados: publicación masiva (`announcement-${announcementId}-${Date.now()}`).
  * Amenidades: solicitud de reservación (`booking-new-${bookingId}-${Date.now()}`); resolución de aprobación/rechazo (`booking-review-${bookingId}-${Date.now()}`).
  * Incidencias y Garantías: nueva incidencia (`ticket-${ticketId}-${Date.now()}`); actualización técnica de estatus (`ticket-update-${ticketId}-${Date.now()}`).
- Auto-sincronización y UI Silenciosa (`PushAutoSync.tsx` y `AccountView.tsx`):
  * Componente `PushAutoSync` montado en `AppShell.tsx`: sincroniza automáticamente en segundo plano el token del dispositivo con el usuario en sesión cuando ya existe permiso. Si el permiso está en `default`, despliega un banner discreto estilo iOS Liquid Glass con opción de activar o descartar con persistencia en `localStorage`.
  * `AccountView.tsx`: interfaz limpia sin botones técnicos de depuración, con estado en vivo (*Activadas en este dispositivo*, *Bloqueadas en el navegador*, *Pendiente de activar*, *En iOS: agrega la app a Inicio primero*) y tarjetas informativas orientadas a usuario final.

## Auditoría del Uso de Supabase (2026-11-22)
- PostgreSQL: se utiliza como motor relacional primario mediante `DATABASE_URL` (o Docker local) administrado exclusivamente con Drizzle ORM.
- Storage: inactivo en Supabase; los comprobantes y archivos se almacenan en el sistema de archivos local (`UPLOAD_DIR`) y se sirven por `/api/payments/receipt-view/[...path]`.
- Auth: gestionado internamente con bcrypt y JWT en cookie `qore_living_session`; sincronización opcional con `@supabase/supabase-js` si se configuran llaves de servicio.
- Realtime: inactivo en Supabase; la plataforma utiliza optimismo en Server Actions, revalidación de caché Next.js y Web Push para segundo plano.

## Oleada 1 UX/UI: Ergonomía Global & Navegación Mobile PWA (2026-11-22)
- **Barra de Navegación Móvil (`AppShell.tsx`):**
  * Resuelto el recorte ciego de módulos (`slice(0, 4)`): ahora se muestran los 4 primeros accesos directos más un 5to botón interactivo **"Más"** con icono `LayoutGrid`.
  * Al pulsar **"Más"**, se abre un **iOS Bottom Sheet** deslizante desde abajo (`SheetContent side="bottom"`) con fondo Liquid Glass (`bg-white/95 dark:bg-slate-950/95 backdrop-blur-2xl border-t border-white/80 dark:border-white/10`) que despliega la lista completa de módulos del rol activo (permitiendo que `LOCAL_ADMIN` acceda a *Conciliación IA* e *Incidencias*, `RESIDENT` a *Atención y Reportes*, y `TENANT_ADMIN` a *Configuración*), selector de clúster activo al alcance ergonómico del pulgar y accesos a *Mi Cuenta* y *Cerrar Sesión*.
- **Homologación de Layouts de Rol:**
  * Creados los layouts oficiales `src/app/tenant/layout.tsx`, `src/app/seguridad/layout.tsx` y `src/app/clubhouse/layout.tsx` encapsulando la autorización y `<AppShell context={context}>` a nivel de ruta.
  * Eliminadas las llamadas duplicadas a `<AppShell>` en las páginas de `tenant/`, `seguridad/` y `clubhouse/`, evitando desmontajes y parpadeos visuales al navegar entre rutas del mismo rol.
- **Compactación del Hero Residente (`quick-access-hero.tsx`):**
  * En dispositivos móviles (`< 640px`), las acciones principales (*Ver Carnet QR* y *Nuevo Pase*) se disponen lado a lado en cuadrícula de 2 columnas (`grid-cols-2 gap-2.5`), reduciendo el relleno vertical de la tarjeta y recuperando más de 100px para visualizar el estado de cuenta y comunicados urgentes sin desplazamiento excesivo.

## Oleada 2 UX/UI: Densidad de Información, Tablas Adaptables y Flujos Táctiles (2026-11-22)
- **Padrón de Residentes (`src/modules/residents/residents-view.tsx`):**
  * **Conmutador de Vista en Desktop (`hidden md:inline-flex`):** Permite alternar entre **Vista de Tarjetas** y **Vista de Tabla Densa**, facilitando auditar decenas o cientos de viviendas de forma escaneable (número de casa, propietario/inquilino, teléfonos/correos, estatus de ocupación y solvencia, saldo en MXN y accesos directos a detalle y restablecimiento de credenciales).
  * **Buscador y Filtros Pegajosos en Móvil (`< 768px`):** Se añade `sticky top-16 z-20 backdrop-blur-xl` a la barra de búsqueda y filtros segmentados, permitiendo filtrar y localizar viviendas sin perder el control al desplazarse verticalmente.
- **Tablero de Incidencias Administrativas (`src/modules/tickets/admin-ticket-board.tsx`):**
  * **Selector Segmentado Móvil (`< 768px`):** Reemplaza el desplazamiento horizontal del tablero Kanban por un selector táctil de pestañas (`Abiertas` | `En Proceso` | `Resueltas` con sus respectivos contadores), desplegando una lista vertical fluida y ergonómica.
  * **Kanban 3 Columnas en Desktop (`>= 768px`):** Mantiene la vista ejecutiva en 3 columnas (*Abiertas*, *En Proceso*, *Resueltas*) con soporte integral Dark y Light Mode.
- **Incidencias Residente (`src/modules/tickets/resident-ticket-form.tsx` y `src/app/residente/incidencias/page.tsx`):**
  * Eliminado el ancla `#new` que forzaba desplazamiento al pie de página.
  * Botón **"Nuevo Reporte"** reubicado en la cabecera superior mediante `<ResidentTicketModalTrigger />`, desplegando un modal / sheet interactivo Liquid Glass (`Dialog`) accesible desde cualquier punto.
- **Comprobante de Pago Móvil con Captura Rápida (`src/modules/finance/resident-receipt-conciliator.tsx`):**
  * En dispositivos móviles, se habilitó un botón táctil directo **"Tomar Foto"** / **"Foto"** con activación de cámara trasera (`capture="environment"`), junto a la opción tradicional **"Subir Captura / PDF"**, agilizando el reporte de transferencias bancarias y practicajas desde iPhone y Android.

## Oleada 3 UX/UI: Experiencia Desktop Avanzada, Previews en Vivo y Compartición Nativa (2026-11-22)
- **Configuración de Privada con Pestañas y Vista Previa en Vivo (`src/app/admin/configuracion/page.tsx` y `cluster-settings-tabs.tsx`):**
  * División semántica en 3 pestañas: *Cobranza y Cuotas* (monto mensual, día de corte, días de gracia, capacidad total), *Contactos y Caseta* (teléfonos de WhatsApp y caseta) e *Identidad del Recibo Oficial* (razón social, responsable, prefijo correlativo, dirección).
  * En Desktop (`lg:grid-cols-12`), se integró un **Live Receipt Preview** (5 columnas fijas a la derecha) que renderiza en tiempo real la maqueta del recibo institucional mientras el administrador edita cualquiera de los parámetros de cobranza y emisión.
- **Expediente de Vivienda con Cajón Lateral de Recibos (`src/app/admin/residentes/[id]/page.tsx` y `resident-receipt-drawer.tsx`):**
  * Se incorporó el botón **"Detalle"** en cada cuota pagada para abrir un cajón lateral deslizante (`Sheet` / Drawer Liquid Glass), permitiendo auditar montos, fechas, método de pago aplicado y sellos sin abandonar la ficha de la vivienda, con botones directos para abrir o imprimir el recibo oficial completo (`/recibos/[folio]`).
- **Compartición Nativa Web Share API en Pases y Recibos Públicos (`public-visitor-pass-view.tsx` y `public-receipt-view.tsx`):**
  * En pases de visitante y recibos públicos se integró el botón prioritario **"Compartir por WhatsApp / App"** / **"Compartir Recibo"**, invocando `navigator.share()` nativo en iOS Safari y Android Chrome, con fallback automático a copiar al portapapeles y confirmación visual instantánea en Desktop.

## Auditoría Funcional y Blindaje de Portales Radix, Logout y Conmutación de Clúster (2026-11-23)
- **Cierre de Sesión Seguro (`logoutAction`, `UserAccountMenu`, `AppShell`, `/cuenta`):**
  * Se eliminó el riesgo de desmontaje prematuro de portal en Radix `DropdownMenu` y `Sheet`. En lugar de envolver formularios que se desmontaban antes del despacho de la Server Action, se implementó `onSelect={(e) => { e.preventDefault(); startTransition(...) }}` en `UserAccountMenu` y `startLogoutTransition` en `AppShell` y `AccountView`, con spinner `Loader2` y estado de carga deshabilitado.
  * `logoutAction` purga cookies de sesión y clúster activo (`qoreliving_session`, `qore_session`, `qore_active_cluster_id`, `qoreliving_active_cluster_id`) con opciones explícitas (`path: '/'`, `maxAge: 0`, `expires: new Date(0)`) antes de ejecutar `redirect('/login')` fuera de bloques try/catch.
- **Conmutador de Privadas (`ClusterSwitcher`):**
  * `onSelect` previene cierre abrupto del dropdown en escritorios y sheets móviles antes de iniciar la transición asíncrona de conmutación.
- **Configuración de Privada (`/admin/configuracion`):**
  * Pestañas permanentemente montadas en el DOM con `${activeTab === '...' ? 'block' : 'hidden'}` para envío consolidado de campos de cobranza, contactos y recibo en una sola transacción.
  * Server Action dedicada en `src/app/admin/configuracion/actions.ts` con actualización atómica en PostgreSQL (`clusters`, `developments`, `cluster_billing_profiles`), revalidaciones completas y feedback visual inmediato (`router.refresh()`).
- **Defensiva en Revisión de Amenidades (`/admin/amenidades`):**
  * `decideBooking` y `saveRules` capturan errores con manejo controlado y advertencias en logs sin quebrar el render de la página.

## Segmentación Estricta de Notificaciones y Contraste Dark Mode en Administradores (2026-11-23)
- **Consola Global de Administradores (`/superuser/administradores` & `AdminMembershipsClient`):**
  * Los botones de acción (*Desactivar Cuenta*, *Restablecer clave*, *Gestionar Privadas*) adoptan tokens semánticos adaptables (`bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 dark:text-slate-100 dark:border-slate-700`), eliminando fondos blancos fijos con texto claro en Dark Mode.
  * Filtro de roles acotado: la vista de superusuario consulta exclusivamente perfiles administrativos (`TENANT_ADMIN` y `LOCAL_ADMIN`), y se añade un selector segmentado interactivo de roles (*Todos*, *Tenant Admins*, *Admins Locales*, *Operativos*).
- **Segmentación Estricta de Notificaciones por Rol y `clusterId` (`web-push.ts`):**
  * `sendPushToClusterAdmins`: acotado exclusivamente a `LOCAL_ADMIN` activos del `clusterId`. Excluye estrictamente a `SUPERUSER`, `TENANT_ADMIN`, guardias y otros clústeres.
  * `sendPushToClusterAmenityManagers`: notifica a `LOCAL_ADMIN` y `CLUBHOUSE_STAFF` activos del `clusterId`.
  * `sendPushToClusterSecurityAndAdmins`: alerta a `SECURITY_GUARD` y `LOCAL_ADMIN` del `clusterId` ante accesos denegados o pases no vigentes en caseta.
  * `sendPushToUnitResidents`: notifica exclusivamente a residentes activos (`RESIDENT_OWNER`, `RESIDENT_TENANT`) de la vivienda (`unitId`) para actualizaciones de tickets, comprobantes validados/rechazados, recordatorios de adeudo, llegadas de visitas y paquetería con PIN.
  * `CLUSTER_BROADCAST`: difunde únicamente a residentes activos del clúster seleccionado, excluyendo a `SUPERUSER` y `TENANT_ADMIN`.

## Convenciones de trabajo
- Antes de cambiar código, revisar CONTEXT.md, README.md, AGENTS.md y `.skills/HALLMARK.md`.
- Código en TypeScript tipado, Tailwind y componentes de `@/components/ui/*`.
- El prompt original mencionó Go; el repo es Next.js/TypeScript, así que Go solo aplicaría si el backend de producción (`qoreapi.ojial.com`) o `worker/` lo usan (por verificar).
