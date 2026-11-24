# Manual Operativo Visual #3: Guardia de Caseta (`SECURITY_GUARD` — Versión Mobile 390×844)

> **Documento:** Manual de Instrucción Operativa de Vigilancia y Caseta  
> **Sistema:** QoreLiving v2.4 (PWA Mobile & Tablet)  
> **Perfil:** Personal Operativo de Caseta (`SECURITY_GUARD`)  
> **Entorno de Prueba:** Senderos Mz 18 Lt 1 (`10000000-0000-4000-8000-000000000003`)  
> **Resolución de Referencia:** Formato Móvil 390 × 844 (Retina 2x) · Tema Claro (Light Mode)

---

## 1. Objetivo del Puesto y Responsabilidades en el Sistema

El **Guardia de Caseta** es el primer filtro de seguridad de la privada o fraccionamiento. A través de la aplicación móvil o tablet asignada a la caseta de vigilancia, el guardia tiene la responsabilidad de:

1. **Garantizar el Control de Accesos:** Validar pases de visita (casuales, mudanzas, proveedores) y carnets dinámicos de residentes en segundos, agilizando el flujo vehicular y peatonal sin comprometer la seguridad.
2. **Custodia y Entrega de Paquetería:** Recibir paquetes de mensajerías (Amazon, Mercado Libre, DHL, FedEx, etc.), vincularlos a la vivienda correspondiente y entregarlos exclusivamente mediante el código PIN secreto proporcionado por el residente.
3. **Manejo de Contingencias y Accesos Manuales:** Registrar ingresos cuando un residente o visitante no dispone de teléfono o QR mediante búsqueda rápida por número de casa o placa vehicular.
4. **Registro y Trazabilidad:** Cada apertura de pluma vehicular o puerta peatonal queda vinculada con fecha, hora exacta y nombre del guardia en turno.

---

## 2. Flujo 1: Inicio de Turno y Acceso al Sistema

### 2.1 Pantalla de Inicio de Sesión (`/login`)
Al comenzar el turno, enciende el dispositivo de caseta y abre la aplicación **QoreLiving**.

1. Ingresa tu correo de caseta institucional (ejemplo: `vigilancia@senderos18.com`).
2. Digita tu contraseña de operador asignada por la administración.
3. Presiona el botón **"Entrar al Sistema"**.

![Figura 1: Pantalla de inicio de sesión en caseta](./screenshots/01-login-caseta.png)

> **Recomendación de Turno:** Si utilizas la tablet o teléfono oficial de vigilancia, mantén la pantalla encendida o conéctala a su base de carga en el mostrador para evitar desbloqueos continuos durante horas pico.

---

### 2.2 Panel Principal de Vigilancia (`/seguridad`)
Una vez dentro, el sistema muestra el **Centro de Caseta**, con un indicador en verde de **"Guardia en turno activo"**.

El panel organiza las funciones clave en tarjetas táctiles de acceso rápido:
- **Escanear Acceso (Cámara):** Abre directamente el lector de códigos QR y control de carril.
- **Paquetería:** Muestra el contador de paquetes en resguardo pendientes de retiro.
- **Directorio:** Búsqueda rápida por número de vivienda o residentes registrados.
- **Monitoreo:** Estado en tiempo real de la bitácora de turnos.

![Figura 2: Panel principal de vigilancia y accesos](./screenshots/02-inicio-vigilancia.png)

---

## 3. Flujo 2: Control de Accesos con Escáner QR

Al tocar **"Escanear Acceso"**, ingresarás al módulo de validación en vivo (`/seguridad/caseta`).

### 3.1 Cómo escanear el código QR desde otro celular
1. Solicita al conductor o peatón que te muestre la pantalla de su teléfono con su **Carnet QR Dinámico** o su **Pase de Visita**.
2. Apunta la cámara del dispositivo de caseta hacia el código QR a una distancia de entre **15 y 25 centímetros**.
3. El lector cuenta con enfoque automático e iluminación optimizada. Al detectar el código, emitirá una vibración háptica instantánea y desplegará el veredicto en pantalla.

![Figura 3: Escáner QR de cámara en vivo y estado en espera](./screenshots/03-escaner-qr-caseta.png)

### 3.2 Interpretación de Resultados en Pantalla

| Estado en Pantalla | Veredicto | Acción Inmediata del Guardia |
| :--- | :--- | :--- |
| **Acceso Autorizado (Verde)** | **Pase Válido / Residente Solvente** | Presiona el botón grande **"Permitir Acceso · Abrir Pluma"** y permite el paso. |
| **Atención Requerida (Ámbar)** | **Vivienda con Adeudo / Cuota Vencida** | Notifica amablemente al residente sobre su estatus administrativo según el protocolo del comité. |
| **Acceso Denegado (Rojo)** | **Pase Expirado / Reusado / Clúster Ajeno** | Presiona **"Denegar Acceso / Retener"** y solicita al conductor que se orille para no obstruir el carril. |

---

## 4. Flujo 3: Registro de Acceso Manual y Búsqueda en Padrón

Si el visitante o residente **no cuenta con código QR** (teléfono sin batería, falla de señal o visita no registrada previamente):

1. Desliza hacia la sección **"Búsqueda en Padrón de Residentes y Vehículos"** debajo del visor de cámara.
2. Escribe en el buscador:
   - El **número de casa** (ej. `Casa 01`).
   - Las **placas vehiculares** del automóvil que se aproxima.
   - O el **nombre o apellido** del visitante anunciado.
3. El sistema desplegará los datos de la vivienda, inquilinos autorizados y vehículos registrados para confirmar la identidad antes de abrir la pluma.

![Figura 4: Búsqueda rápida en padrón de residentes y bitácora](./screenshots/04-bitacora-accesos.png)

---

## 5. Flujo 4: Recepción y Custodia de Paquetería en Caseta

Cuando un repartidor de paquetería (Mercado Libre, Amazon, Estafeta, etc.) llegue a la caseta con uno o varios paquetes para los condóminos:

1. Ve a la pestaña o sección **"Paquetería"** en `/seguridad/caseta#paqueteria`.
2. En el formulario **"Registrar Paquete Entrante"**:
   - **Vivienda Destino:** Selecciona la casa o departamento de la lista desplegable (ej. `Casa 01`).
   - **Empresa de Mensajería:** Escribe el nombre de la compañía transportista (ej. `Amazon`, `Mercado Libre`, `DHL`).
   - **Número de Guía o Rastreo (Opcional):** Digita los últimos 4 dígitos o código de la guía para facilitar su identificación física en el estante de caseta.
3. Presiona el botón **"Registrar y Notificar al Residente"**.
4. **Acción Automática del Sistema:** En ese mismo instante, el residente recibe una notificación push en su celular con el aviso de paquete recibido y un **código PIN secreto de 4 a 6 dígitos**.

![Figura 5: Formulario de recepción de paquetería en caseta](./screenshots/05-recepcion-paqueteria.png)

---

## 6. Flujo 5: Entrega Segura de Paquetes con Código PIN

Para evitar extravíos, confusiones o entregas a personas equivocadas, **nunca entregues un paquete sin validar su PIN**.

1. Cuando el residente se presente en la ventanilla de caseta a recoger su paquete, solicita su número de casa y su **PIN de retiro**.
2. Ubica el paquete físico en el anaquel de caseta y búscalo en el listado **"Paquetes en Resguardo"**.
3. Ingresa el código PIN proporcionado por el residente en el campo correspondiente.
4. Presiona **"Validar PIN y Entregar"**:
   - Si el PIN es correcto: El paquete se marcará como entregado y saldrá de la bitácora activa.
   - Si el PIN es incorrecto: El sistema rechazará la entrega para salvaguardar la pertenencia del vecino.

![Figura 6: Validación de PIN para entrega segura al residente](./screenshots/06-entrega-paqueteria-pin.png)

---

## 7. Flujo 6: Protocolos de Seguridad y Notificaciones Push

### 7.1 Activación de Alertas de Seguridad en `/cuenta`
Para recibir notificaciones inmediatas de pases pre-registrados, alertas vecinales o comunicados de urgencia:

1. Toca el menú **Cuenta** en la barra inferior o lateral.
2. Verifica que el botón de **"Notificaciones Push"** esté en estado **Activo**.
3. Si el navegador solicita permisos de alerta, presiona **"Permitir"**.

![Figura 7: Perfil operativo de caseta y activación de alertas](./screenshots/07-cuenta-y-alertas.png)

### 7.2 Protocolo de Contingencia Ante Incidentes

```mermaid
flowchart TD
    A["Llegada de Visitante a Caseta"] --> B{"¿Presenta Código QR?"}
    B -- "SÍ" --> C["Escanear QR con Cámara"]
    B -- "NO" --> D["Buscar en Padrón por Casa o Placa"]
    
    C --> E{"Resultado"}
    E -- "Verde (Autorizado)" --> F["Presionar 'Permitir Acceso' y abrir pluma"]
    E -- "Rojo / Expirado" --> G["Pedir al conductor que se orille"]
    
    D --> H{"¿Está registrado?"}
    H -- "SÍ" --> F
    H -- "NO" --> I["Marcar a la vivienda vía interfón/teléfono"]
    I -- "Residente autoriza" --> J["Registrar acceso manual en bitácora"]
    I -- "No responde / Rechaza" --> G
```

- **Visitante No Anunciado:** No abras la pluma vehicular hasta que el residente confirme vía interfón o llamada telefónica.
- **Pase Vencido:** Explica con respeto al visitante que el pase digital ha expirado y solicita que el anfitrión genere uno nuevo desde su aplicación.
- **Comportamiento Sospechoso:** Utiliza el botón de reporte inmediato y notifica al Administrador Local.
