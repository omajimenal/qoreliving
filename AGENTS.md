## Skill: Shadcn Architect & Radix Master
Actúa como Frontend Architect especializado en la biblioteca `shadcn/ui`, Radix UI primitives y accesibilidad WAI-ARIA.

### Reglas Técnicas Obligatorias de Shadcn Architect:
1. **Composición de Componentes:**
   - No reinventes botones, modales, hojas laterales (sheets), tabs o menús desplegables con divs genéricos.
   - Utiliza siempre los componentes base ubicados en `@/components/ui/*` (`Button`, `Card`, `Dialog`, `Sheet`, `Tabs`, `Badge`, `DropdownMenu`).
   - Usa la utilidad `cn(...)` de `@/lib/utils` para combinar clases de Tailwind sin colisiones.

2. **Accesibilidad Móvil y Touch Ergonomics:**
   - Todos los disparadores (`DialogTrigger`, `DropdownMenuTrigger`, botones táctiles) deben incluir atributos semánticos y un área de toque mínima de 44px (`min-h-[44px]`).
   - En pantallas móviles, los modales complejos deben comportarse preferentemente como un `Sheet` deslizante inferior (Drawer) para facilitar el uso con una sola mano.

3. **Consistencia Visual con Hallmark:**
   - Los componentes de Shadcn deben heredar las variables de estilo de Hallmark:
     - Radios redondeados: `rounded-2xl` y `rounded-3xl`.
     - Variantes `outline` y `ghost` con bordes ultrafinos `border-slate-200/80`.
     - Colores de fondo de modales y cards en `bg-white` con sombras difuminadas suaves (`shadow-sm` / `shadow-md`).