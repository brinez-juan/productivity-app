# Hábitos, sueño y finanzas

App web instalable (PWA) para registrar en segundos tres cosas: **hábitos** (buenos y malos), **sueño** y **dinero**. Funciona sin internet, no tiene servidor ni cuentas y los datos viven solo en tu dispositivo.

> **English:** An installable, offline-first PWA to track habits, sleep and personal finances in under 5 seconds per entry. No backend, no accounts: data lives in the browser (IndexedDB). Built with Vite, React, TypeScript, Dexie and Recharts. UI in Spanish. MIT licensed.

Regla de diseño que manda sobre todo lo demás: **registrar cualquier cosa toma menos de 5 segundos.** La interfaz es oscura y plana, con íconos de línea, sin emojis ni degradados, y cada botón dice lo que hace.

## Funciones

**Hoy**: una pantalla que junta todo: tu rutina de mañana o de noche, tus hábitos, el botón de dormir/despertar y cuánto llevas gastado hoy y en el mes contra tu presupuesto.

**Hábitos**
- Hábitos buenos con **meta diaria** (8 vasos de agua) y malos con **límite diario** (máximo 4 cigarros), cada uno con su unidad.
- Tap en la tarjeta = **+1**. Mantener presionado (o **Registrar cantidad** en sus estadísticas) = **cantidad exacta** o deshacer el último registro.
- Racha actual, mejor racha, días limpios (hábitos malos), heatmap de 18 semanas y gráfica de 14 días.
- Un hábito malo celebra estar debajo del límite, no solo el cero absoluto.

**Sueño**
- Dos botones: **"Me voy a dormir"** y **"Me desperté"**, con calidad del 1 al 5 en un tap.
- Si se te olvida, editas o agregas la noche a mano.
- Horas por noche, promedio de 7 días, **consistencia** del horario y **deuda de sueño** semanal contra tu meta.
- Una noche pertenece al día en que despiertas.

**Dinero**
- Cuentas de débito, crédito, efectivo e inversión, con saldo inicial, límite de crédito y día de corte.
- Gastos, ingresos y **transferencias** entre cuentas (pagar la tarjeta desde débito no cuenta doble como gasto).
- Cada gasto se etiqueta como **hormiga, importante o fijo**, aparte de su categoría.
- **Movimientos fijos** (renta, suscripciones) que se registran solos cada semana, mes o año.
- **Presupuesto** mensual total y por categoría, con opción de copiar el del mes pasado.
- La última cuenta y las categorías que más usas aparecen primero.

**Rutina**: checklist de mañana y de noche, editable, con el historial de los últimos 7 días.

**Ajustes**: respaldo completo en JSON (y restaurar), exportar CSV de dinero, hábitos y sueño, y meta de horas de sueño.

Fuera de la v1 a propósito: cuentas de usuario, sincronización en la nube, conexión a bancos, calorías y notificaciones.

## Stack

| Pieza | Elección |
| --- | --- |
| Lenguaje | TypeScript |
| UI | React 19 |
| Herramienta | Vite |
| Datos | IndexedDB con [Dexie.js](https://dexie.org) |
| Instalable y sin internet | [vite-plugin-pwa](https://vite-pwa-org.netlify.app) (Workbox) |
| Íconos | [Lucide](https://lucide.dev) (de línea) |
| Gráficas | Recharts |
| Pruebas | Vitest, Testing Library, fake-indexeddb |
| Hosting | GitHub Pages (GitHub Actions) |

## Correr en local

Necesitas [Node.js](https://nodejs.org) 20 o más nuevo.

```bash
npm install
npm run dev
```

Abre la URL que imprime Vite. `npm run dev` también la expone en tu red local, así que puedes abrirla en el iPhone con la IP de tu compu mientras programas (para instalarla como app necesitas HTTPS, o sea, la versión publicada).

Otros comandos:

```bash
npm test          # pruebas (rachas, sueño, saldos, presupuestos, recurrentes y la app completa)
npm run lint      # ESLint
npm run build     # verifica tipos y genera dist/
npm run preview   # sirve el build de producción
npm run icons     # regenera los íconos PNG
```

## Publicar en GitHub Pages

El workflow `.github/workflows/deploy.yml` corre lint, pruebas y build en cada push, y publica en Pages desde `main`.

1. El repo debe ser público (en el plan gratis de GitHub, Pages no funciona con repos privados).
2. En el repo, ve a **Settings → Pages → Build and deployment → Source** y elige **GitHub Actions**.
3. Haz push a `main` (o corre el workflow a mano en la pestaña **Actions**).
4. La app queda en `https://<tu-usuario>.github.io/<nombre-del-repo>/`.

El build toma la ruta base del nombre del repo, así que si lo renombras sigue funcionando.

## Instalar en iPhone

1. Abre la URL de GitHub Pages en **Safari**.
2. Toca **Compartir** y luego **Agregar a pantalla de inicio**.
3. Ábrela siempre desde el ícono. Así abre sin barra del navegador, funciona sin internet y Safari no borra sus datos: los sitios que no visitas en 7 días pueden perder sus datos, pero las apps agregadas a la pantalla de inicio están exentas.

En Windows o Android, Chrome y Edge muestran un botón de **Instalar** en la barra de direcciones.

## Respaldo semanal

Los datos viven **solo en el dispositivo** donde usas la app. Si borras la app o los datos de Safari, se pierden. Una vez por semana ve a **Ajustes → Respaldo completo (JSON)** y guarda el archivo en Archivos o iCloud Drive. Con **Restaurar desde respaldo JSON** lo recuperas en el mismo o en otro dispositivo. Los CSV sirven para abrir tus datos en Excel o Google Sheets.

## Modelo de datos

La idea central: **guarda eventos y calcula todo lo demás.** Rachas, saldos y totales nunca se guardan; se calculan de los registros, así nunca se desincronizan.

| Entidad | Campos principales | Notas |
| --- | --- | --- |
| `Habit` | nombre, tipo (bueno/malo), unidad, meta o límite, ícono, color, archivado, creado el | Un hábito malo usa el límite; uno bueno, la meta |
| `HabitLog` | hábito, momento, día, cantidad | Cada tap es un registro; nunca un contador que se edita |
| `SleepLog` | hora de acostarse, hora de despertar, día, calidad 1–5, nota | Las horas se calculan; la noche es del día en que despiertas |
| `Account` | nombre, tipo, saldo inicial, límite de crédito, día de corte, archivada | Saldo = saldo inicial + movimientos |
| `Category` | nombre, ícono, tipo (ingreso/gasto), archivada | Se siembran unas por defecto |
| `Transaction` | tipo, monto, día, cuenta, cuenta destino, categoría, tipo de gasto, nota | Con cuenta destino es transferencia |
| `Recurring` | plantilla de transacción, frecuencia, próxima fecha, día ancla, activo | Genera las transacciones fijas |
| `Budget` | mes, categoría (o total), monto | Se compara contra los gastos del mes |
| `RoutineItem` / `RoutineCheck` | paso de la rutina (mañana/noche) / paso marcado en un día | Checklist de mañana y noche |

Decisiones de diseño:

1. **Dinero en centavos enteros.** En JavaScript `0.1 + 0.2 !== 0.3`; $125.50 se guarda como `12550` y los montos escritos se convierten sin aritmética de punto flotante.
2. **"Hoy" es la hora local del dispositivo.** Los días se guardan como `YYYY-MM-DD` local, así un hábito registrado a las 11:30 pm cae en el día correcto.
3. **Archivar en vez de borrar.** Hábitos, cuentas y categorías se archivan para no perder su historial.
4. **Los recurrentes no se duplican.** Se generan al abrir la app dentro de una transacción de IndexedDB y se revisa que cada fecha no exista; el día 31 vuelve a ser 31 después de febrero.

La lógica pura vive en `src/lib/` (fechas, dinero, hábitos, sueño, finanzas, recurrentes, CSV) y tiene sus pruebas al lado. El esquema de Dexie está en `src/db.ts` y las escrituras en `src/actions.ts`.

```
src/
  lib/          lógica pura + pruebas
  components/   tarjetas, formularios, hoja modal, heatmap
  views/        Hoy, Hábitos, Sueño, Dinero, Rutina, Ajustes
  db.ts         esquema de IndexedDB
  actions.ts    escrituras, recurrentes y respaldo
```

## Licencia

[MIT](LICENSE) © 2026 Juan Pablo Briñez
