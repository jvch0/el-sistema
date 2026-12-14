# Plan Técnico: Modo Normal vs. Modo Sistema Real (DumbLock)

> Proyecto: `El Sistema` (`~/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness`)
> Origen: Entrevista `/grill-me` (2026-12-14)

## 1. Objetivo y Contexto
Permitir que el jugador elija al iniciar (y alterne libremente cuando no haya un bloqueo activo) entre **Modo Normal** (funcionamiento regular) y **Modo Sistema Real** (castigo físico + restricción del teléfono tipo **DumbLock** en el APK Android y bloqueo total de la app en Web/PWA).

## 2. Registro de Decisiones (ADR)
- **ADR-1 (Arquitectura Híbrida):**
  - **APK Android:** Servicio en primer plano (`DumbLockService.java`) con permiso `SYSTEM_ALERT_WINDOW` (*Mostrar sobre otras apps*), mostrando un overlay oscuro *Solo Leveling* que cubre otras apps durante la duración del bloqueo y deja visible el temporizador + ejercicios de penalización.
  - **Web / PWA:** Bloqueo modal estricto de pantalla completa dentro de la app mientras el DumbLock esté activo.
- **ADR-2 (Selector de Modo y Alternancia):**
  - Al iniciar (onboarding o primer arranque tras actualización) se pregunta **Modo Normal** vs. **Modo Sistema Real**.
  - Se puede alternar entre modos desde Ajustes o barra rápida **en cualquier momento, excepto cuando hay un bloqueo DumbLock ya aceptado y en curso**.
- **ADR-3 (Compuerta de Aceptación Obligatoria):**
  - Si el jugador tiene una `pendingPenalty` activa en **Modo Sistema Real**, al ingresar a la app se muestra la pantalla bloqueante de **Penalización (Bloqueo del Teléfono)**.
  - Para poder usar El Sistema debe pulsar **ACEPTAR BLOQUEO** (o **USAR PASE DE RACHA** si tiene pases disponibles). Sin aceptar, la app queda bloqueada por completo.
- **ADR-4 (Duración Configurable y Ejercicios):**
  - Duración base: **30 minutos**, configurable en Ajustes en **múltiplos de 30 min** (`30, 60, 90, 120, 150, 180`).
  - Una vez aceptado, el bloqueo DumbLock **dura obligatoriamente los `N` minutos completos** aunque termine los ejercicios antes.
  - La pantalla muestra los **ejercicios concretos de penalización** (ej. *10 min de cardio + rutina de penalización acorde a la clase*).
- **ADR-5 (Pases de Inmunidad por Racha):**
  - Al alcanzar **7 días de racha** (`streak >= 7`), se habilitan **2 pases por semana** (`dumbLockPasses`).
  - Usar un pase **levanta únicamente el bloqueo del teléfono (DumbLock)**, manteniendo activa la **Zona de Penalización** (el usuario sigue teniendo 24 h para completar los ejercicios o perder `-10 %` XP).

## 3. Riesgos y Casos Borde
1. **Permiso `SYSTEM_ALERT_WINDOW` denegado en Android:** Antes de activar el Modo Sistema Real en el APK, `AndroidBridge.hasOverlayPermission()` verifica el permiso y `AndroidBridge.requestOverlayPermission()` abre la pantalla de ajustes del sistema para concederlo.
2. **Reiniciar la app durante un bloqueo activo:** El timestamp `dumbLockUntil` persiste en `game.pendingPenalty` (IndexedDB) y en `SharedPreferences` de Android para que cerrar/abrir la app no reinicie ni evada el temporizador.
3. **Llamadas de emergencia en Android:** El overlay no bloquea la pantalla de llamadas entrantes ni el botón de emergencia del sistema.

## 4. Hoja de Ruta (Test → Implement → Verify → Build APK)
1. **Lógica Web (`js/game.js` + `js/data.js` + `js/ui.js` + `js/app.js`):**
   - Añadir `settings.systemMode` (`'normal' | 'real'`), `settings.dumbLockMinutes` (múltiplos de 30, default `30`), `player.dumbLockPasses` (recarga semanal de 2 pases cuando `streak >= 7`).
   - Añadir ejercicios de penalización en `pendingPenalty`, compuerta de aceptación obligatoria al entrar y pantalla DumbLock con cuenta atrás.
   - Conectar `window.AndroidBridge.startDumbLock(untilMs, title, tasksText)` / `stopDumbLock()`.
2. **Nativo Android (`android/AndroidManifest.xml`, `MainActivity.java`, `DumbLockService.java`):**
   - Añadir `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE`, servicio overlay persistente y métodos en `AndroidBridge`.
3. **Pruebas y Compilación:**
   - Tests unitarios en `tests/logic.test.mjs` (aceptación, múltiplos de 30, pases de racha 7 días = 2/semana, bloqueo de cambio de modo durante castigo).
   - Compilar APK v1.4.0 con `./tools/build-apk.sh`.
