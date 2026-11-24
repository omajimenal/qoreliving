# Manual Operativo Visual: Portal del Residente (PWA Móvil)
## Versión Móvil (Mobile 390×844 — iPhone / Android) — QoreLiving v2.4

---

### Portada y Ficha Técnica

- **Sistema:** QoreLiving — Plataforma de Gestión Residencial y Condominal
- **Roles Destinatarios:** Propietario (`RESIDENT_OWNER`) y Arrendatario / Inquilino (`RESIDENT_TENANT`)
- **Dispositivo de Referencia:** Smartphone (Viewport 390×844, escala Retina @2x, iOS Liquid Glass)
- **Privada de Ejemplo:** Senderos Mz 18 Lt 1 (Los Héroes Tecámac)
- **Fecha de Emisión:** Noviembre 2026
- **Elaborado por:** Departamento de Experiencia del Usuario (UX) e Ingeniería QoreLiving / OJIAL Consulting

---

## 1. Introducción y Tipos de Residente

Bienvenido a **QoreLiving**. Esta aplicación móvil progresiva (PWA) te permite gestionar el acceso a tu privada, invitar visitas por WhatsApp, consultar y pagar tus cuotas de mantenimiento, reservar amenidades y reportar incidencias comunitarias directamente desde tu teléfono.

### Diferencia Práctica entre Roles de Vivienda

| Concepto | Propietario (`RESIDENT_OWNER`) | Inquilino (`RESIDENT_TENANT`) |
| :--- | :--- | :--- |
| **Acceso Personal (Carnet QR)** | Sí (acceso vehicular y peatonal). | Sí (acceso vehicular y peatonal). |
| **Generación de Pases de Visita** | Ilimitados con vigencia personalizada. | Ilimitados con vigencia personalizada. |
| **Recepción de Paquetería en Caseta** | Notificación push instantánea y código PIN. | Notificación push instantánea y código PIN. |
| **Consulta y Pago de Mantenimiento** | Estado de cuenta completo, envío de comprobantes y recibos oficiales. | Puede consultar solvencia y subir comprobantes si está acordado. |
| **Reserva de Amenidades (Casa Club)** | Habilitada sujeta a solvencia de la casa. | Habilitada si la administración o titular lo autorizan. |
| **Derechos de Votación / Asamblea** | Titular pleno de derechos condominales. | Participación comunitaria de acuerdo al reglamento interno. |

---

## 2. Instalación en tu Teléfono (PWA) y Notificaciones Push

QoreLiving no requiere descargar un archivo pesado de la App Store ni de Google Play; funciona como una **Progressive Web App (PWA)** de última generación que se actualiza automáticamente:

### Instalación en iPhone (Safari):
1. Abre **Safari** y navega a `https://app.qoreliving.xyz`.
2. Presiona el botón **Compartir** (icono de cuadro con flecha hacia arriba en la barra inferior).
3. Desliza hacia abajo y selecciona **"Agregar a pantalla de inicio"** (*Add to Home Screen*).
4. Pulsa **"Agregar"**. La app aparecerá con su icono oficial en tu pantalla principal.

### Instalación en Android (Chrome):
1. Abre **Google Chrome** y navega a `https://app.qoreliving.xyz`.
2. Toca el menú de tres puntos en la esquina superior derecha.
3. Elige **"Instalar aplicación"** o **"Agregar a la pantalla principal"**.

### Activación de Notificaciones en Pantalla Bloqueada:
En tu primer acceso, la aplicación te solicitará permiso para **"Permitir Notificaciones"**. Pulsa **Permitir** para recibir alertas de arribo de visitantes en caseta, paquetes recibidos y comprobantes conciliados.

---

## 3. Acceso al Portal Móvil (`/login`)

Para ingresar:
1. Abre el icono de **QoreLiving** en tu pantalla de inicio.
2. Ingresa tu correo electrónico registrado y tu contraseña temporal o personalizada.
3. Toca el botón **"Iniciar Sesión"**.

<p align="center">
  <img src="./screenshots/01-login-residente.png" alt="Pantalla de Acceso Móvil" width="300" />
</p>

> **Nota:** Si es tu primer ingreso con una clave temporal (`Qore-XXXX`), el sistema te pedirá definir tu nueva contraseña segura antes de continuar.

---

## 4. Flujo 1: Inicio Rápido y Estado de Solvencia (`/residente`)

El panel principal está diseñado con ergonomía táctil para que realices tus acciones diarias con un solo toque:

- **Tarjeta de Estatus Financiero:** En la parte superior visualizas el número de tu vivienda (ej. *Casa 01*), tu estatus (*Al Corriente* en verde o *Adeudo Pendiente* en naranja) y el saldo total a pagar.
- **Acceso Rápido Hero:** Dos botones táctiles de máxima prioridad:
  * **"Ver Carnet QR"**: Abre inmediatamente tu código de ingreso personal para mostrarlo en caseta.
  * **"Nuevo Pase de Visita"**: Genera una invitación digital para amigos, familiares o paquetería.
- **Barra de Navegación Inferior:** Acceso constante con un toque a *Inicio*, *Accesos*, *Finanzas*, *Amenidades* y *Más*.

<p align="center">
  <img src="./screenshots/02-inicio-residente.png" alt="Dashboard Principal Móvil" width="300" />
</p>

---

## 5. Flujo 2: Carnet QR y Pases de Visita por WhatsApp (`/residente/qr`)

### 5.1 Tu Carnet QR Digital Dinámico
- Tu carnet digital cuenta con un código QR seguro que se actualiza cada 60 segundos con firma criptográfica.
- Al llegar a la caseta vehicular o peatonal, coloca la pantalla de tu celular frente a la cámara del guardia.
- El semáforo de caseta leerá tu carnet en menos de un segundo y abrirá la pluma automáticamente si tu casa se encuentra al corriente.

<p align="center">
  <img src="./screenshots/03-carnet-qr-dinamico.png" alt="Carnet QR Dinámico" width="300" />
</p>

---

### 5.2 Generación y Envío de Pase de Visita
Para invitar a una persona o autorizar un servicio (Uber, delivery, mudanza):
1. En `/residente/qr`, selecciona la pestaña **"Pases de Visita"**.
2. Escribe el **nombre completo de tu visitante**.
3. Selecciona el **tipo de visita** (*Social*, *Delivery*, *Proveedor*).
4. Elige si ingresa **a pie** o **en vehículo** (si es vehículo, ingresa las placas).
5. Toca **"Generar Pase Digital"**.
6. Se abrirá la opción de **"Compartir por WhatsApp"**, la cual envía un mensaje preformateado con el enlace directo al pase oficial para que tu invitado lo muestre en caseta sin bajarse de su auto.

<p align="center">
  <img src="./screenshots/04-crear-pase-visita.png" alt="Crear Pase de Visita" width="300" />
</p>

---

## 6. Flujo 3: Finanzas, Subida de Comprobante y Recibos (`/residente/finanzas`)

En este módulo mantienes el control de tus aportaciones y cuotas ordinarias o extraordinarias:

### 6.1 Consulta de Estado de Cuenta
- Revisa las cuotas pendientes, fechas límite de pago y el historial de pagos previamente aprobados por la administración.

<p align="center">
  <img src="./screenshots/05-finanzas-estado-cuenta.png" alt="Finanzas y Estado de Cuenta" width="300" />
</p>

---

### 6.2 Envío de Comprobante de Pago
Cuando realices una transferencia bancaria o pago móvil:
1. Toca el botón **"Subir Comprobante"**.
2. Selecciona si deseas tomar una fotografía con la cámara de tu teléfono o adjuntar un archivo PDF desde tus documentos.
3. El motor de inteligencia artificial de QoreLiving pre-validará los datos bancarios y notificará al administrador local para su conciliación inmediata.
4. En cuanto el administrador aprueba el pago, recibirás una notificación push y podrás descargar tu **Recibo Oficial Foliado** con validez institucional.

<p align="center">
  <img src="./screenshots/06-subir-comprobante.png" alt="Subir Comprobante de Pago" width="300" />
</p>

---

## 7. Flujo 4: Amenidades y Reservas de Casa Club (`/residente/amenidades`)

Disfruta de las instalaciones de tu desarrollo de forma ordenada y equitativa:

### 7.1 Catálogo de Áreas Comunes
- Consulta el reglamento, aforos máximos permitidos y políticas de reservación para la Casa Club, alberca o asadores.

<p align="center">
  <img src="./screenshots/07-amenidades-catalogo.png" alt="Catálogo de Amenidades" width="300" />
</p>

---

### 7.2 Mis Reservas y Pase QR de Ingreso
- Selecciona la fecha y horario disponible.
- Una vez confirmada tu reserva, en la sección **"Mis Reservas"** (`/residente/amenidades/mis-reservas`) tendrás tu pase digital con código QR para presentarlo ante el staff de Casa Club el día de tu evento.

<p align="center">
  <img src="./screenshots/08-mis-reservas-qr.png" alt="Mis Reservas y Pase QR" width="300" />
</p>

---

## 8. Flujo 5: Reporte de Incidencias con Fotografía (`/residente/incidencias`)

Si detectas una anomalía en áreas comunes (fuga de agua, luminaria fundida, portón averiado):
1. Ingresa a **Incidencias** desde el menú inferior.
2. Toca **"Nuevo Reporte"**.
3. Selecciona la categoría (*Alumbrado*, *Portón*, *Jardinería*, etc.).
4. Describe brevemente la situación y toma una fotografía directa del desperfecto.
5. Da seguimiento en tiempo real al estatus de reparación (*Pendiente*, *En Proceso*, *Resuelto*).

<p align="center">
  <img src="./screenshots/09-incidencias-reporte.png" alt="Reporte de Incidencias" width="300" />
</p>

---

## 9. Flujo 6: Paquetería y Código PIN de Entrega (`/residente/paquetes`)

Evita extravíos o confusiones con tus compras en línea (Amazon, Mercado Libre, paqueterías):
1. Cuando el repartidor entrega un paquete en caseta, el guardia lo registra con fotografía.
2. El sistema te envía una notificación push instantánea a tu teléfono con un **Código PIN único de 4 a 6 dígitos**.
3. Al pasar por tu paquete a la caseta, muestra tu PIN en pantalla. El guardia validará el código en su sistema y te entregará tu paquete con firma digital.

<p align="center">
  <img src="./screenshots/10-paqueteria-pin.png" alt="Paquetería y Código PIN" width="300" />
</p>

---

## 10. Flujo 7: Comunicados Comunitarios y Ajustes (`/residente/comunicados`)

- **Buzón de Comunicados:** Mantente informado sobre asambleas vecinales, cortes programados de agua o luz y avisos de seguridad comunitaria.
- **Configuración de Cuenta (`/cuenta`):** Verifica que tus notificaciones push estén activadas y ajusta el tema de la aplicación entre modo Claro (*Light*) y modo Oscuro (*Dark*).

<p align="center">
  <img src="./screenshots/11-comunicados-y-cuenta.png" alt="Comunicados y Mi Cuenta" width="300" />
</p>

---

## 11. Resumen de Buenas Prácticas para Vecinos

1. **Mantén tu Solvencia al Día:** Paga tu cuota de mantenimiento antes del día límite para garantizar el acceso automático vehicular y peatonal sin detenciones en caseta.
2. **Genera Pases Previos a tus Visitas:** Envía el pase por WhatsApp antes de que tu invitado llegue a la privada; esto agiliza el tráfico en la caseta y evita filas en horas pico.
3. **Guarda tus PINs de Paquetería:** No compartas tu PIN con personas ajenas para asegurar que solo tú o tus familiares autorizados retiren las encomiendas.

---
*Manual Operativo #2 — QoreLiving Mobile v2.4.*
