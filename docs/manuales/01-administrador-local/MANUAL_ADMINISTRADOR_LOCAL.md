# Manual Operativo Visual: Administrador Local (LOCAL_ADMIN)
## Versión de Escritorio (Desktop 1440×900) — QoreLiving v2.4

---

### Portada y Ficha Técnica

- **Sistema:** QoreLiving — Plataforma de Gestión Residencial y Condominal
- **Rol de Operación:** Administrador Local (`LOCAL_ADMIN`)
- **Entorno Evaluado:** Desktop 1440×900, Tema Claro (*Light Mode*), iOS Liquid Glass
- **Privada de Ejemplo:** Senderos Mz 18 Lt 1 (Los Héroes Tecámac)
- **Fecha de Emisión:** Noviembre 2026
- **Elaborado por:** Departamento de Ingeniería y Operaciones QoreLiving / OJIAL Consulting

---

## 1. Introducción y Alcance del Rol

El rol de **Administrador Local (`LOCAL_ADMIN`)** constituye el núcleo operativo cotidiano en la privada o condominio. A diferencia de los administradores directivos corporativos (`TENANT_ADMIN`) o de soporte global (`SUPERUSER`), el Administrador Local tiene jurisdicción directa sobre la convivencia, seguridad física, recaudación financiera y mantenimiento del clúster asignado.

### Matriz de Responsabilidades y Permisos

| Módulo | Alcance de Permisos del Administrador Local |
| :--- | :--- |
| **Gobernanza Multiclúster** | Alternar entre privadas autorizadas en el encabezado sin cerrar sesión. |
| **Finanzas y Cobranza** | Registro manual de cuotas ordinarias/extraordinarias, auditoría de adeudos y recordatorios push. |
| **Conciliación con IA** | Aprobación/rechazo de comprobantes transferidos con lectura de metadatos y emisión de recibos oficiales inmutables. |
| **Padrón de Viviendas** | Gestión integral de propietarios e inquilinos, alta de residentes y auditoría de solvencia. |
| **Equipo Operativo** | Alta, suspensión y reseteo de claves para Guardias de Caseta (`SECURITY_GUARD`) y Staff (`CLUBHOUSE_STAFF`). |
| **Comunicados** | Publicación segmentada o masiva con entrega instantánea al Notification Center móvil. |
| **Incidencias y Reportes** | Seguimiento Kanban de reportes comunitarios y atención técnica de áreas comunes. |
| **Amenidades** | Validación y aprobación de reservaciones de Casa Club, alberca o asadores y aforo. |
| **Configuración** | Personalización de montos, días de gracia, contactos de emergencia y Live Receipt Preview. |

---

## 2. Flujo 1: Acceso, Conmutador Multiclúster y Configuración de Cuenta

### 2.1 Acceso Inicial (`/login`)
Para ingresar al sistema:
1. Abre tu navegador de escritorio en `https://app.qoreliving.xyz/login`.
2. Ingresa tu correo electrónico registrado y tu contraseña institucional.
3. Haz clic en **"Iniciar Sesión"**.

![01 - Pantalla de Inicio de Sesión](./screenshots/01-login-primer-ingreso.png)

> **Regla de Seguridad:** Las contraseñas temporales (`Qore-XXXX`) solicitadas por el comité deben cambiarse inmediatamente en el primer acceso para garantizar la integridad operativa.

---

### 2.2 Conmutador de Privada en el Encabezado (`ClusterSwitcher`)
Si administras más de una privada (por ejemplo, a través de una empresa de administración como SECACI), no necesitas cuentas separadas:
- En la barra superior, localiza el selector **"Privada Activa"**.
- Al hacer clic, se despliega la lista de clústeres asignados a tu usuario.
- Al seleccionar una privada, el sistema conmuta instantáneamente el contexto financiero, las viviendas y el personal operativo sin recargar la sesión.

![02 - Panel Principal del Administrador](./screenshots/02-dashboard-admin.png)

---

### 2.3 Preferencias y Notificaciones Push (`/cuenta`)
Desde el menú lateral o el avatar superior, accede a **Mi Cuenta**:
- **Notificaciones Web Push:** Pulsa *"Activar Notificaciones en este equipo"* para recibir alertas en tiempo real sobre nuevos comprobantes subidos por residentes o incidencias de caseta.
- **Preferencia Visual:** Conmuta entre tema Claro (*Light*) y Oscuro (*Dark*).

![11 - Mi Cuenta y Notificaciones Push](./screenshots/11-cuenta-notificaciones.png)

---

## 3. Flujo 2: Padrón de Viviendas y Gestión de Residentes

El padrón de residentes (`/admin/residentes`) permite auditar el estado de ocupación y solvencia de cada casa del desarrollo.

### 3.1 Vista Densa y Filtros Rápidos
- **Conmutador de Vista (Tarjetas vs. Tabla Densa):** En la esquina superior derecha, selecciona la vista tipo **Tabla** para auditar decenas o cientos de viviendas en una sola pantalla escaneable.
- **Filtros de Solvencia:** Filtra con un clic entre *Todas las casas*, *Al corriente*, *Con adeudo pendiente* o *Sin habitar*.
- **Expediente de Vivienda:** Al hacer clic en cualquier casa, se abre el expediente individual con historial de residentes, vehículos registrados y estados de cuenta.

![05 - Padrón de Residentes](./screenshots/05-residentes-padron.png)

---

## 4. Flujo 3: Alta y Control del Equipo Operativo (`/admin/equipo`)

El Administrador Local es responsable de autorizar y supervisar al personal de seguridad y mantenimiento en campo.

### 4.1 Roles Operativos Disponibles
1. **Guardia de Caseta (`SECURITY_GUARD`):** Acceso acotado a `/seguridad` para escaneo de códigos QR vehiculares y peatonales, registro de visitas y paquetería con PIN.
2. **Staff de Casa Club (`CLUBHOUSE_STAFF`):** Acceso a `/clubhouse` para escaneo de carnets de amenidades y registro de asistencia (*check-in*).

### 4.2 Operaciones con Personal
- **Alta Inmediata:** Botón *"Agregar Personal"*, captura de nombre, correo y rol operativo.
- **Reseteo de Clave:** Genera automáticamente una clave temporal segura para guardias que hayan olvidado su acceso.
- **Suspensión Preventiva:** Desactiva de forma inmediata el acceso a caseta ante bajas laborales.

![06 - Gestión de Equipo Operativo](./screenshots/06-equipo-operativo.png)

---

## 5. Flujo 4: Operación Financiera, Conciliación con IA y Recibos Oficiales

### 5.1 Registro y Cobranza Manual (`/admin/finanzas`)
Permite registrar pagos recibidos en efectivo o transferencias directas, así como auditar las cuotas del mes:
- **Botón "Registrar Pago Directo":** Selecciona la vivienda, monto, método de pago y fecha. Al guardar, el balance de la casa se actualiza en vivo.
- **Recordatorios de Adeudo:** Presiona el botón de campana junto a una vivienda con mora para disparar un recordatorio al Notification Center del residente.

![03 - Módulo de Finanzas y Cobranza](./screenshots/03-finanzas-cobranza.png)

---

### 5.2 Bandeja de Conciliación Asistida por IA (`/admin/finanzas/conciliaciones`)
Cuando un residente sube su comprobante bancario desde la app móvil:
1. El comprobante entra a la bandeja de pendientes.
2. El motor de visión extrae automáticamente monto, banco emisor, fecha y folio de rastreo.
3. El administrador revisa el visor lateral del recibo bancario y hace clic en **"Aprobar y Emitir Recibo Oficial"** o **"Rechazar con Motivo"**.
4. Al aprobar, el sistema genera el recibo foliado institucional (ej. `REC-MZ18LT1-2026-0042`) y lo notifica al residente.

![04 - Bandeja de Conciliación con IA](./screenshots/04-conciliacion-ia.png)

---

## 6. Flujo 5: Incidencias, Amenidades y Comunicados Oficiales

### 6.1 Tablero de Incidencias (`/admin/incidencias`)
El tablero Kanban organiza los reportes de áreas comunes (luminarias, portones, fugas):
- Columnas: *Pendientes*, *En Proceso*, *Resueltas*.
- Puedes asignar técnicos responsables y agregar notas técnicas de seguimiento.

![08 - Tablero de Incidencias](./screenshots/08-incidencias-kanban.png)

---

### 6.2 Administración de Amenidades y Reservaciones (`/admin/amenidades`)
Supervisa el uso equitativo de las áreas comunes (Casa Club, alberca, asadores):
- **Aprobación de Solicitudes:** Revisa que el residente esté al corriente antes de autorizar eventos privados.
- **Reglas de Apertura:** Consulta calendarios, aforos máximos y periodos de gracia.

![09 - Administración de Amenidades](./screenshots/09-amenidades-reservas.png)

---

### 6.3 Publicación de Comunicados Oficiales (`/admin/comunicados`)
Emite alertas masivas para toda la comunidad:
- Selecciona el nivel de urgencia (*Informativo*, *Mantenimiento*, *Urgente*).
- Define si requiere notificación Push prioritaria en pantallas bloqueadas de los residentes.

![07 - Emisión de Comunicados](./screenshots/07-comunicados.png)

---

## 7. Flujo 6: Configuración de la Privada y Live Receipt Preview

En `/admin/configuracion`, el Administrador Local calibra los parámetros de operación del desarrollo:

1. **Pestaña Cobranza y Cuotas:** Monto mensual de mantenimiento, día de corte y días de gracia antes de aplicar recargos o restricción de caseta.
2. **Pestaña Contactos y Caseta:** Teléfono de administración y número de atención en caseta principal.
3. **Pestaña Identidad del Recibo Oficial:** Razón social, RFC, dirección legal y prefijo de folios oficiales.
4. **Live Receipt Preview (Vista Previa en Vivo):** A la derecha de la pantalla, una maqueta en tiempo real muestra exactamente cómo se generarán los recibos que reciben los condóminos conforme vas modificando los campos del formulario.

![10 - Configuración y Live Receipt Preview](./screenshots/10-configuracion-privada.png)

---

## 8. Buenas Prácticas Operativas y Resumen de Cierre

1. **Revisión Diaria de Conciliaciones:** Se recomienda auditar la bandeja de `/admin/finanzas/conciliaciones` dos veces al día (mañana y tarde) para evitar cuellos de botella en la cobranza.
2. **Supervisión de Caseta:** Valida que el personal de vigilancia esté registrado con sus cuentas oficiales en `/admin/equipo` para mantener la trazabilidad de los accesos.
3. **Mantenimiento del Padrón:** Actualiza los correos de arrendatarios e inquilinos en cuanto exista cambio de ocupante para garantizar la entrega de pases de visita y comprobantes fiscales.

---
*Fin del Manual Operativo #1 — QoreLiving Desktop v2.4.*
