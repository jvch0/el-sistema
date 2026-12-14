# ⟡ EL SISTEMA

PWA local-first de fitness gamificado inspirada en el **Sistema** de *Solo Leveling*. Sin cuentas, sin servidor, sin telemetría: tu progreso vive en este dispositivo. Incluye quests diarios, progresión RPG, registro de peso/IMC y una ventana de nutrición que planifica la semana con tu despensa.

## Arranque rápido

```bash
cd ~/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness
./serve.sh          # http://localhost:8000
```

También vale cualquier servidor estático:

```bash
python3 -m http.server 8000
```

> No abras `index.html` con `file://`: los módulos ES y el service worker requieren HTTP.
> `localhost` es un contexto seguro, así que la PWA y el service worker funcionan sin HTTPS en el escritorio.

## Instalación como app

- **Escritorio (Chrome/Edge/Brave):** icono de instalar en la barra de direcciones → «Instalar El Sistema».
- **Android:** hay un **APK autónomo** que no necesita PC, navegador ni HTTPS (ver *Versión Android*). La PWA también se puede instalar desde un hosting HTTPS con «Añadir a pantalla de inicio».
- **iOS/Safari:** «Compartir → Añadir a pantalla de inicio».

## Versión Android (APK)

`android/el-sistema-1.2.1.apk` empaqueta la app en una WebView y sirve los assets desde un servidor interno en `http://127.0.0.1:47831`. Funciona sin conexión y conserva los datos en el móvil.

- **Instalar:** `adb install -r android/el-sistema-1.2.1.apk` o copiar el APK y abrirlo permitiendo «orígenes desconocidos».
- **Compilar:** `JAVA_HOME=/ruta/jdk17 ANDROID_HOME=$HOME/Android/Sdk ./tools/build-apk.sh` (JDK 17 + Android SDK 34).
- **Exportar/Importar:** usan los diálogos nativos del sistema (el APK añade un puente `AndroidBridge`; la PWA mantiene la descarga normal).
- **Clave de firma:** `android/keystore.jks` debe conservarse para actualizar sin desinstalar; desinstalar borra IndexedDB. Exporta un JSON antes de cada actualización.
- Detalles técnicos y estructura en [`android/README.md`](android/README.md).

## Reglas del juego

### Quest diario

Cinco tareas manuales, escaladas un **+12 % por nivel** (redondeo a múltiplos de 5 reps/s o 0,1 km):

| Tarea | Base nivel 1 | Stat(s) |
|---|---|---|
| Flexiones | 20 reps | FUE |
| Abdominales | 20 reps | VIT + FUE |
| Sentadillas | 30 reps | FUE + AGI |
| Trote | 1,5 km | VIT + AGI |
| Plancha | 30 s | VIT |

La XP de cada tarea escala con su objetivo. El quest base nivel 1 vale **120 XP**.

- Marca cada tarea al terminarla y pulsa **FINALIZAR QUEST** cuando estén las cinco.
- El quest se cierra a medianoche (hora local). Si queda activo al cambiar el día, se marca como **fallido**.

### Niveles, rangos y stats

- `xpToNext(nivel) = round(100 × nivel^1.5)`.
- Cada nivel otorga **3 puntos de stat** para repartir entre FUE, AGI, VIT, INT y PER.
- Rangos: **E** 1–9, **D** 10–19, **C** 20–29, **B** 30–39, **A** 40–49, **S** 50+.
- Completar el quest también sube las stats implicadas (bonus pequeño y acumulativo).

### Racha y descansos

- Completar el quest suma **+1** a la racha (una vez por día).
- Fallar o dejar huecos sin justificar **reinicia** la racha a 0.
- Cada semana tienes **1 descanso** configurable (0–2) que mantiene la racha sin dar XP.

### Zona de Penalización

Si fallas el quest:

1. Se abre la **Zona de Penalización** con **24 h** de cuenta atrás.
2. Debes hacer **10 minutos de cardio** (registro manual, botón «CUMPLIR PENALIZACIÓN»).
3. Cumplirla da **+10 XP**. Si el contador llega a cero, pierdes el **10 % de tu XP actual**.

La evaluación del día es perezosa: se ejecuta al abrir la app o al volver a ella (pestaña visible / tick cada 15 s).

## Cuerpo

La pestaña **CUERPO** registra altura, peso y evolución:

- Altura en cm (80–250) y peso con fecha (20–400 kg); cintura, % de grasa y nota son opcionales.
- Un registro por día: si repites la fecha, se actualiza.
- **IMC** = kg / m², con categoría orientativa (bajo peso, normopeso, sobrepeso, obesidad).
- **Tendencia 30 días** por regresión lineal simple (kg/semana).
- **Objetivo**: bajar, mantener o subir; peso meta y ritmo de 0,25 / 0,50 / 0,75 kg por semana. Se muestra progreso y semanas estimadas.
- Gráfico SVG de 30 / 90 / 365 días con línea de meta e historial editable.

> El IMC y las estimaciones son orientativos y no sustituyen el consejo de un profesional sanitario.

## Ventana del Nutricionista

Planificador **100 % local y determinista** (sin IA ni red). Genera **dos propuestas de 7 días** a partir del perfil, el objetivo de peso y la despensa.

**Perfil:** sexo, edad, nivel de actividad, dieta (omnívoro / vegetariano / vegano), alergias e intolerancias, alimentos no deseados, comidas al día (3–5) y tiempo máximo de cocina.

**Despensa:** alimentos con cantidad y **unidad flexible** (g, kg, lb, oz, ml, L o unidades). Se guarda el equivalente en gramos y se conserva la unidad elegida para mostrar y editar. La lista de compra descuenta lo disponible.

**Ingredientes propios:** puedes registrar alimentos que no están en la base (nombre, categoría, unidad, gramos por unidad, macros por 100 y alérgenos) y usarlos en la despensa y en tus recetas.

**Recetas propias:** crea recetas con nombre, comida, minutos, ingredientes (en cualquier unidad) y pasos. Se suman al planificador respetando dieta, alergias y tiempo de cocina.

**Cálculos:**

1. **BMR** con Mifflin-St Jeor y **TDEE** según actividad.
2. **Calorías objetivo** con déficit o superávit según el ritmo elegido y topes de seguridad (suelo de 1.500/1.200 kcal y superávit máximo del 15 % del TDEE).
3. **Macros:** proteína 1,6–2,2 g/kg, grasas 25–30 % y carbohidratos el resto.
4. Reparto por comida: 3 comidas (30/40/30 %), 4 (25/35/10/30 %) o 5.

**Dos planes semanales:** las pestañas **CON MI DESPENSA** y **RECOMENDADO** permiten comparar dos semanas completas.

- **Con mi despensa:** puntúa la cobertura real de cada receta y **descuenta el stock** comida a comida, de modo que prioriza lo que ya tienes y avisa de las comidas incompletas.
- **Recomendado:** busca el mejor ajuste de calorías y macros, prioriza la despensa y completa con la lista de compra.

Cada plan incluye totales diarios y semanales, ingredientes marcados según la despensa, preparación, botón **CAMBIAR** por comida (en la variante activa) y su propia **lista de compra** agrupada por categoría.

**Base local:** 82 alimentos (con arroces, yuca, plátano verde, fréjol, lentejas, pollo, pavo, pescados, huevos, lácteos, frutas y frutos secos) y 75 recetas (18 desayunos, 24 almuerzos, 18 cenas y 15 meriendas), incluidas propuestas fitness de inspiración externa adaptadas a ingredientes locales.

## Datos y respaldo

- Persistencia en **IndexedDB** (base `el-sistema`, almacén `game`, clave `main`).
- **Ajustes → EXPORTAR JSON** descarga un respaldo con fecha (`el-sistema-AAAA-MM-DD.json`).
- **IMPORTAR JSON** reemplaza el progreso tras confirmación.
- **REINICIAR PROGRESO** borra todo en este dispositivo (no se puede deshacer).
- El service worker cachea la app para usarla **offline**; las actualizaciones usan estrategia *network-first*.

## Estructura

```
Sistema_Fitness/
├── index.html
├── manifest.json
├── sw.js
├── css/styles.css
├── js/
│   ├── app.js          # arranque, acciones y eventos del día
│   ├── ui.js           # pantallas, ventanas, modales, sonido
│   ├── ui-body.js      # pantalla CUERPO y formularios de peso
│   ├── ui-nutrition.js # perfil, despensa, plan y lista de compra
│   ├── game.js         # estado, evaluación diaria, quests, penalti, stats
│   ├── body.js         # peso, IMC, tendencia y objetivo
│   ├── nutrition.js    # BMR, TDEE, calorías y macros
│   ├── planner.js      # generación del plan, cambios y compra
│   ├── foods.js        # base de 82 alimentos, unidades y conversiones
│   ├── recipes.js      # 75 recetas plantilla + recetas propias
│   ├── progression.js  # XP, niveles, rangos
│   ├── quests.js       # generación y escalado del quest
│   ├── db.js           # IndexedDB
│   ├── data.js         # clases, ejercicios, rangos
│   └── util.js         # fechas, formato, escape
├── icons/
├── android/            # APK autónomo: WebView + servidor loopback
│   ├── AndroidManifest.xml
│   ├── src/local/elsistema/app/  # MainActivity y AssetServer
│   ├── res/            # tema oscuro e iconos
│   └── el-sistema-1.2.1.apk
├── tools/
│   └── build-apk.sh    # aapt2 → javac → d8 → zipalign → apksigner
├── tests/
│   ├── logic.test.mjs      # MVP: fechas, progresión, quests, racha, penalización
│   └── nutrition.test.mjs  # cuerpo, nutrición, planificador y compatibilidad
├── package.json        # solo metadatos + script de test (sin dependencias)
├── serve.sh
└── README.md
```

Sin build, sin framework y sin dependencias en ejecución. Todo es HTML + CSS + JS ES modules. El APK es opcional y se compila con `tools/build-apk.sh`.

## Pruebas

La lógica pura (MVP + cuerpo + nutrición + planificador) tiene **60 pruebas** con el runner nativo de Node:

```bash
node --test tests/logic.test.mjs tests/nutrition.test.mjs
```

Requiere Node ≥ 18; el proyecto no instala paquetes. En esta máquina no hay Node del sistema: se validó con un binario temporal en `/tmp`.

### QA realizado (2026-12-12)

- `node --check` sobre los 15 módulos JS y `sw.js`: OK.
- **60/60 pruebas unitarias**: OK (23 del MVP + 37 de cuerpo, nutrición, unidades, ingredientes y recetas propias, planificador y compatibilidad de guardado).
- **31/31 comprobaciones E2E** en Firefox headless vía WebDriver: registro de altura/peso, IMC, gráfico, perfil, despensa en kg y unidades, ingrediente propio, receta propia, generación de los dos planes, cambio de pestaña, lista de compra por variante, cambio de comida y persistencia tras recarga.
- El MVP conserva su QA previo: **29/29** comprobaciones E2E (onboarding, quest completo, niveles, stats, historial, ajustes, service worker y penalización).
- **Responsive** verificado a 390 y 500 px sin desbordamiento horizontal, incluidos los nuevos formularios y pestañas.

### QA del APK (2026-12-13)

- Compilación reproducible sin Gradle: `aapt2` → `javac` → `d8` → `zipalign` → `apksigner`; APK firmado con esquemas v2/v3 (515 KB).
- Manifiesto validado: `local.elsistema.app`, `minSdk 24`, `targetSdk 34`, solo permiso `INTERNET`.
- Assets extraídos del propio APK servidos en `127.0.0.1:47831`: onboarding, dashboard, ajustes y exportación por `AndroidBridge` probados con WebDriver/Firefox, sin errores JS; el JSON exportado incluye `body` y `nutrition`.
- 60/60 pruebas unitarias y `node --check` OK tras el cambio de exportación.
- Pendiente: instalar en un dispositivo físico y probar el modo avión y el selector de archivos nativo.

## Despliegue (fase 4)

Cualquier hosting estático sirve; no hay backend:

1. Sube el contenido de esta carpeta (excepto `tests/` si no quieres publicarlo).
2. Mantén las rutas relativas (`./`), ya que el manifest y el SW están pensados para subcarpetas.
3. Para Android, usa **HTTPS** (Cloudflare Pages, Netlify, GitHub Pages…). El SW y la instalación PWA lo exigen fuera de `localhost`.
4. Tras desplegar, abre la URL, instala la PWA y exporta/importa tu respaldo si cambias de dispositivo.

## Limitaciones conocidas

- El registro de ejercicio es **manual** (checkbox por tarea); no mide reps ni distancia.
- No hay notificaciones push ni recordatorios en segundo plano (el Sistema solo actúa al abrir la app).
- Un único perfil local por navegador/origen.
- El quest se falla al cambiar de día si no se finalizó, incluso con la app abierta a medianoche.
- El nutricionista usa fórmulas estándar y valores medios de alimentos: no sustituye a un dietista-nutricionista ni tiene en cuenta patologías, medicación o análisis clínicos.
- Las recetas son plantillas locales o creadas por ti; el plan no aprende de lo que realmente cocinas ni registra ingestas.
- Las unidades (lb, oz, unidad) usan equivalencias estándar; el peso real de una pieza puede variar. Los cálculos siguen siendo estimaciones.
- La lista de compra calcula faltantes sobre la despensa declarada, que hay que mantener actualizada a mano.

## Ideas futuras (fase 5)

Mazmorras semanales, habilidades desbloqueables, registro de comidas reales y XP por adherencia, nutricionista conversacional con IA, recordatorios push, sincronización opcional y modo «doble mazmorra» para entrenamientos extra.
