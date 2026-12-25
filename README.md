# 🌱 Khrion

Planner modular y amable con el TDAH. Empiezas con pocos módulos y agregas más desde **Explorar**. Todo lo que hacen los módulos se junta en una sola lista: **Hoy**.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Pantallas

- **Hoy**: tira de la semana, una lista unificada de tareas, eventos, hábitos y recordatorios, filtros por tipo y progreso ("2 de 5 hechos").
- **Asistente**: escribe en lenguaje natural. "dentista el jueves a las 3, recoger vitaminas el viernes a las 5, gym cada lunes a las 6" → evento + recordatorio + hábito semanal. Nada se guarda hasta que lo apruebas. Si un módulo no está activo, se guarda en uno compatible (p. ej. recordatorio → tarea).
- **Botón +**: creación rápida de cualquier tipo.
- **Vida**: cuadrícula de módulos activos, con acceso a Explorar y Ajustes.

## Módulos

- **Tareas** · **Recordatorios** · **Pomodoro** · **Gym**
- **Calendario**: importa/exporta `.ics` (Apple Calendar, Google Calendar, Outlook)
- **Hábitos**: diarios o ciertos días, check o contador, rachas y mapa de calor
- **Metas**: hitos + hábitos enlazados (racha y % de constancia)
- **Notas** y **Diario**: organizar, resumir, extraer tareas (local, en el dispositivo)
- **Medicación**: horarios, aviso a la hora de la toma, registro tomada/omitida, adherencia semanal
- **Biblioteca**: libros, películas, series, juegos, podcasts, cursos

## Arquitectura

```
src/
  core/
    types.ts       # ModuleDefinition, AgendaItem, Draft
    assistant.ts   # parser de lenguaje natural ES/EN (local, sin red)
    textTools.ts   # organizar / resumir / extraer tareas de un texto
    ics.ts         # exportar / importar iCalendar
    modules.tsx    # useAgenda(date), useCapture(): unen módulos sin acoplarlos
    appStore.ts    # módulos activos, navegación, tema
    ui.tsx         # TopBar, Sheet, Segmented, AgendaRow, CheckCircle…
  shell/           # Hoy, Asistente, Vida, Explorar, Ajustes, nav inferior
  modules/<id>/    # cada módulo: su store (zustand + localStorage) y su página
  modules/registry.ts
```

Un módulo puede implementar:

```ts
export const waterModule: ModuleDefinition = {
  id: 'water', name: 'Agua', icon: GlassWater, color: '#4cc9f0',
  description: 'Cuenta vasos de agua.',
  Page: WaterPage,                                  // pantalla completa
  agenda: { subscribe, getItems: (date) => [...] }, // opcional: aparece en Hoy y Calendario
  capture: { kinds: ['habit'], create: (draft) => {} }, // opcional: recibe del asistente y del +
  Background: Ticker,                               // opcional: timers / avisos
};
```

Después, agrégalo a `MODULES` en `src/modules/registry.ts`.

## Asistente: siguiente paso con IA

`parse(text): Draft[]` en `core/assistant.ts` es la costura. Hoy usa reglas locales. Puede reemplazarse por una llamada a un LLM con tool use que devuelva la misma estructura `Draft[]`, sin tocar la UI de vista previa ni el flujo de aprobación.

## Lo que no hace (todavía)

- Integración nativa con Apple/Google Calendar y Reminders: una web no puede leerlos directamente; por ahora se usa `.ics`. Con una app nativa (Capacitor/React Native) o OAuth de Google se puede.
- Cuentas/sync, widgets y plan Pro: fuera del alcance del prototipo.
- Los avisos (recordatorios, medicación, pomodoro) suenan solo con la pestaña abierta.

## Próximos pasos

- PWA instalable y notificaciones en segundo plano
- Sincronización y cuentas (Supabase / PocketBase)
- Asistente con LLM y edición conversacional ("cámbialo a las 8")
