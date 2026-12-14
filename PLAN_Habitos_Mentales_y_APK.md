# Plan Técnico: Misiones Mentales / Hábitos Diarios y APK v1.4.0

> Proyecto: `El Sistema` (`~/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness`)
> Origen: Entrevista `/grill-me` (2 rondas completadas el 2026-12-14)

## 1. Objetivo y Contexto
Actualmente las 5 tareas del Quest Diario ejercitan principalmente `FUE`, `VIT` y `AGI`, dejando `INT` y `PER` sin flujo diario orgánico. Se incorporan **Misiones Mentales / Hábitos diarios** (como en las referencias *Solo Leveling*: *Sueño*, *Deep Work / Estudio*, *Hidratación / Lectura*) con un bloque dedicado en el Dashboard, más la recompilación del **APK Android v1.4.0** con las nuevas imágenes, música y funciones.

## 2. Registro de Decisiones (ADR)
- **ADR-1 (Misiones secundarias bonificadas):** Los hábitos diarios son **misiones secundarias**: completarlos otorga **XP (`+15 XP` c/u)** e incremento directo en **`INT` y `PER` (`+0.25` / `+0.2`)**, pero **no** disparan la Zona de Penalización si quedan pendientes a medianoche.
- **ADR-2 (Catálogo base + editable):** Se inicializan 3 hábitos base (*Sueño reparador 7–8 h*, *Enfoque / Estudio 30 min*, *Hidratación / Lectura*) dentro de `game.habits.items` y el usuario puede **añadir, editar o eliminar** hábitos propios (tope recomendado: 6 hábitos activos para evitar farmeo excesivo).
- **ADR-3 (Anti-farmeo e hidratación):** El progreso diario vive en `game.habits.log[date]` (mapa de `habitId -> true`). Desmarcar un hábito en el mismo día **revierte** su XP/stat otorgado o solo acredita una vez por día por ID (`credited[date]`), garantizando cero explotación. Partidas antiguas se hidratan sin migración destructiva.
- **ADR-4 (Entrega Android):** Al terminar e integrar las Misiones Mentales, se recompila `android/el-sistema-1.4.0.apk` mediante `./tools/build-apk.sh` incluyendo `img/` y `sounds/`.

## 3. Riesgos y Casos Borde
1. **Edición o borrado tras completar hoy:** Guardar en `credited[date]` el registro de XP/stat ya otorgado hoy para no duplicar si se borra y re-crea un hábito.
2. **Alineación corporal:** La XP de los hábitos pasa por `addXp(game.player, xp, { canLevelUp: evaluateBodyAlignment(game).canLevelUp })` para respetar la regla de peso objetivo y constancia.
3. **Peso del APK:** Las carpetas `img/` (~5.5 MB) y `sounds/` (~1.7 MB) incrementarán el APK de `~515 KB` a `~7.5 MB`, totalmente manejable para instalación local.

## 4. Hoja de Ruta (Test → Implement → Verify → APK)
1. **Modelo (`js/habits.js` + `js/game.js`):** Crear `js/habits.js` (catálogo por defecto, sanitización, `toggleHabitToday(game, id, date)`, CRUD de hábitos) e integrarlo en `hydrateGame` / `createGame`.
2. **Interfaz (`js/ui.js` + `js/app.js` + `css/redesign.css`):** Añadir panel **MISIONES MENTALES** en el dashboard y modal editor de hábitos propios; actualizar `sw.js` (`el-sistema-v20`).
3. **Pruebas (`tests/logic.test.mjs`):** Cubrir creación, marcado único por día, no penalización y CRUD de hábitos.
4. **Compilación APK:** Ejecutar `./tools/build-apk.sh` (verificando JDK 17 y Android SDK).
