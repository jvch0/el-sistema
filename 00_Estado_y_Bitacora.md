# 🧭 Estado Actual y Bitácora: El Sistema (Fitness Gamificado)

PWA personal de fitness gamificado inspirada en el **Sistema** de *Solo Leveling*. Local-first, sin cuentas ni servidor: quests diarios, XP, niveles, rangos E–S, stats, rachas, Zona de Penalización, registro de peso/IMC y planificador nutricional local.

---

## 📍 ¿En qué paso estoy?

- **Fase / Hito Actual:** ✅ **MVP + Cuerpo + Nutrición v1.2 + APK Android autónomo v1.2.1** implementados el 2026-12-13.
- **Ubicación:** [`/home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness`](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness)
- **Estado de salud:** 🟢 Estable en `localhost`. APK firmado (515 KB) y verificado en laboratorio; pendiente instalarlo en el móvil físico.
- **Stack:** HTML + CSS + JS ES modules, IndexedDB, Service Worker y WebAudio. Sin framework ni dependencias. El APK usa WebView + servidor loopback y se compila con `tools/build-apk.sh`.

### Últimos logros consolidados

- [x] Onboarding con nombre y 4 clases (Luchador, Tanque, Explorador, Erudito) con bonus de stats.
- [x] Ventana de Estado con nivel, rango, XP, racha y asignación de puntos.
- [x] Quest diario de 5 tareas escalado +12 % por nivel; cierre a medianoche.
- [x] Progresión `xpToNext = round(100 × nivel^1.5)`, rangos E–S y 3 puntos de stat por nivel.
- [x] Rachas, descansos semanales configurables y evaluación perezosa del día.
- [x] Zona de Penalización: 10 min de cardio en 24 h o −10 % de XP; cumplirla da +10 XP.
- [x] Historial con calendario de 8 semanas, ajustes, exportación/importación JSON y reinicio.
- [x] PWA: manifest, iconos 192/512/maskable y service worker network-first (offline, caché v4).
- [x] **Cuerpo:** altura, peso por fecha, IMC, tendencia 30 d, objetivo con ritmo, gráfico SVG 30/90/365 e historial editable.
- [x] **Nutrición v1.1:** perfil, 73 alimentos, despensa con cantidades, BMR/TDEE, macros y plan de 7 días × 3–5 comidas con cambio de receta y lista de compra.
- [x] **Nutrición v1.2:** dos planes comparables (con despensa y recomendado), unidades `g/kg/lb/oz/ml/L/unidad`, ingredientes propios, recetas propias y 23 recetas nuevas (82 alimentos, 75 recetas).
- [x] Compatibilidad: `body`, `pantry` y `nutrition` se hidratan dentro del mismo registro `game`; las partidas antiguas y los respaldos JSON siguen funcionando.
- [x] QA: **60/60** tests unitarios y **31/31** comprobaciones E2E en Firefox headless (29/29 del MVP previas); responsive verificado a 390 y 500 px.
- [x] **APK Android v1.2.1:** WebView con servidor loopback fijo (`127.0.0.1:47831`), tema oscuro, iconos adaptativos, exportación por diálogo nativo e importación por selector del sistema; firmado con esquema v2/v3 y assets verificados con WebDriver.
- [x] Registro en `Proyectos_Registrados.md` y plan ampliado en `Planes/PLAN_El_Sistema.md`.

---

## 🎯 ¿Qué es lo siguiente?

1. **[Recordatorio — Imágenes por etapa (`E`–`S`)]** Al restablecerse la cuota de generación de imágenes (~18:05 del 2026-12-14), generar en tandas pequeñas: `img/stages/medium/stage_1..5.jpg`, `img/stages/tan/stage_1..5.jpg` y `img/stages/dark/stage_0..4.jpg`, y registrarlas en `STAGE_OVERRIDES` (`js/avatar.js`) y `sw.js`.
2. **[Inmediato] Recompilar e instalar el APK:** conectar el móvil por USB, activar depuración y `adb install -r android/el-sistema-1.2.1.apk` (o copiar el APK). Probar modo avión, exportar/importar y persistencia al cerrar.
2. **[Uso] Primer ciclo real:** despertar como Jugador, completar el quest de hoy, registrar peso y generar el primer plan semanal con la despensa real.
3. **[Ajuste] Validar el nutricionista:** comprobar que las raciones y recetas encajan con el gusto real; ajustar alimentos, recetas y tiempos de cocina.
4. **[Opcional] Respaldo:** exportar el JSON periódicamente y guardarlo en el HDD (`/run/media/jvch0/ADATA HD330`).
5. **[Fase 5] Extras:** registro de comidas reales, XP por adherencia, mazmorras semanales, habilidades, IA conversacional y recordatorios push.

---

## ▶️ Cómo ejecutar

```bash
cd ~/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness
./serve.sh            # http://localhost:8000
```

- No usar `file://`: los módulos ES y el service worker requieren HTTP.
- `localhost` es contexto seguro: la PWA se puede instalar en el escritorio sin HTTPS.
- Pruebas: `node --test tests/logic.test.mjs tests/nutrition.test.mjs` (Node ≥ 18; el proyecto no instala dependencias).
- APK: `JAVA_HOME=/ruta/jdk17 ANDROID_HOME=$HOME/Android/Sdk ./tools/build-apk.sh` y `adb install -r android/el-sistema-1.2.1.apk`.

## 📋 Enlaces clave

- [README del proyecto](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/README.md)
- [README del APK](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/android/README.md)
- [APK firmado](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/android/el-sistema-1.2.1.apk)
- [Script de compilación](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/tools/build-apk.sh)
- [Plan técnico](file:///home/jvch0/Escritorio/Segundo_Cerebro/Planes/PLAN_El_Sistema.md)
- [Pruebas del MVP](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/tests/logic.test.mjs)
- [Pruebas de cuerpo y nutrición](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/tests/nutrition.test.mjs)
- App: abrir `http://localhost:8000` tras lanzar `serve.sh`.

## 🧠 Decisiones registradas

- **2026-12-12:** Se elige PWA sin build (HTML/CSS/JS modules) en lugar de React/Vite para evitar toolchain Node y mantener el proyecto versionado dentro de la bóveda.
- **2026-12-12:** Persistencia exclusiva en IndexedDB; respaldo manual por JSON. Sin backend ni cuentas.
- **2026-12-12:** Evaluación del día perezosa al abrir/volver a la app (no hay procesos en segundo plano).
- **2026-12-12:** Penalización de 10 min de cardio en 24 h; si expira, −10 % de XP (en lugar de muerte o bloqueo total).
- **2026-12-12:** El quest falla al cambiar de fecha si no se finalizó; es una regla visible del Sistema.
- **2026-12-12:** El nutricionista es **100 % local y determinista** (sin IA ni red). La IA conversacional queda como opción futura.
- **2026-12-12:** La despensa guarda **cantidades y unidades** (`g`, `ml`, `unidades`), no solo presencia/ausencia.
- **2026-12-12:** `body`, `pantry` y `nutrition` viven dentro del mismo registro `game`; exportar/importar JSON sigue funcionando sin migraciones.
- **2026-12-12:** Fórmulas del nutricionista: Mifflin-St Jeor, TDEE por actividad, déficit/superávit con topes de seguridad, proteína 1,6–2,2 g/kg y grasas 25–30 %.
- **2026-12-12:** Dos planes semanales: **con mi despensa** (prioriza cobertura y descuenta stock comida a comida) y **recomendado** (mejor ajuste de macros, completa con compra). El plan recomendado anterior se conserva como variante.
- **2026-12-12:** La despensa admite `g`, `kg`, `lb`, `oz`, `ml`, `L` y `unidades`; internamente se normaliza a gramos y se conserva la unidad para mostrar y editar.
- **2026-12-12:** Ingredientes y recetas propias se guardan en el mismo registro `game` (`nutrition.customFoods`, `nutrition.customRecipes`) y entran al planificador con las mismas reglas de dieta, alergias y tiempo.
- **2026-12-12:** Las recetas fitness de inspiración externa se curan en desarrollo y se embeben en `recipes.js`; la app no consulta internet en ejecución.
- **2026-12-12:** Sin XP por registrar comidas en esta fase; se decidirá tras un ciclo de uso real.
- **2026-12-12:** Los cálculos de IMC y nutrición son orientativos y muestran un aviso de que no sustituyen a un profesional sanitario.
- **2026-12-13:** La entrega móvil se hace como **APK autónomo** (WebView + servidor HTTP en `127.0.0.1:47831`) porque los módulos ES no cargan desde `file://` y Android exige HTTPS para instalar una PWA fuera de `localhost`.
- **2026-12-13:** El puerto del servidor interno es **fijo**: el origen `http://127.0.0.1:47831` identifica el IndexedDB. Nunca se elige otro puerto automáticamente.
- **2026-12-13:** La exportación usa `AndroidBridge.saveJson` con `ACTION_CREATE_DOCUMENT`; el import usa el selector de archivos de la WebView. La PWA conserva la descarga por Blob.
- **2026-12-13:** El APK se compila sin Gradle (`aapt2` → `javac` → `d8` → `zipalign` → `apksigner`) y se firma con `android/keystore.jks`, que debe conservarse para futuras actualizaciones.
