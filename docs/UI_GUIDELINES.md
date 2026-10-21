# QoreLiving UI/UX Guidelines & Mobile-First Design System

## 1. Filosofía de Diseño
- Mobile-First Real: La experiencia principal debe lucir y sentirse como una aplicación móvil nativa (iOS/Android) con viewport restringido (`max-w-md mx-auto` en escritorio).
- Interfaz Ergonómica: Botones y tarjetas interactivos con altura mínima táctil de 48px, esquinas redondeadas (`rounded-2xl` y `rounded-3xl`) y espaciado generoso (`gap-3`, `p-4`).
- Iconografía Funcional: Cada tarjeta o módulo debe ir acompañado de un icono representativo de Lucide Icons con fondos sutiles con opacidad (`bg-blue-500/10 text-blue-400`).

## 2. Paleta de Colores Oficial (QoreLiving Dark Theme)
- Fondo de pantalla (Canvas): `bg-slate-950` (#020617) o `bg-slate-900` (#0F172A).
- Tarjetas y Contenedores (Surfaces): `bg-slate-900/80` con bordes sutiles `border border-slate-800/80`.
- Gradiente del Header de Residente: `bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950/40` con badge sutil de estatus.
- Colores de Acento y Semáforo:
  - Verde Solvencia / Aprobado: `emerald-500` / `emerald-400`
  - Rojo Morosidad / Alerta / Denegado: `rose-500` / `rose-400`
  - Azul Acción Primaria: `sky-500` / `blue-600`
  - Ámbar Pendiente / Aprobación: `amber-500` / `amber-400`

## 3. Patrones de Componentes Móviles
- Header Principal:
  - Selector de Unidad arriba a la izquierda (ej. "SENDEROS MZ18 LT1") con selector desplegable.
  - Badge de Rol a la derecha (ej. "Residente" con icono de casa).
- Grilla de Acceso Rápido (Home Residente):
  - Grid de 3 columnas (`grid grid-cols-3 gap-3`).
  - Tarjetas blancas/claras o de alto contraste con icono centrado, etiqueta corta en texto de 12-14px en semibold, y feedback táctil (`active:scale-95 transition-transform`).
  - Módulos requeridos: [QR], [Finanzas], [Amenidades], [Calendario], [Documentos], [Contactos], [Mi Unidad], [Incidencias], [Ver todas].
- Barra de Navegación Inferior (Bottom Navigation Bar):
  - Fija al pie (`fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-slate-900/95 backdrop-blur-md border-t border-slate-800`).
  - 4 a 5 pestañas: [Muro/Avisos], [Casa/Inicio], [Notificaciones con badge rojo], [Menú].
- Tarjetas de Amenidades:
  - Imagen de fondo suave o ilustración abstracta en degradado.
  - Título en mayúsculas negritas (ej. "ASADORES", "ALBERCA").
  - Badges tipo chip: "Requiere Aprobación" o "Acceso Libre".
  - Cuadrícula semanal de días (Lun-Dom) con estados ✓ (verde) y ✕ (rojo).