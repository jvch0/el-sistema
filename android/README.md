# El Sistema · Android (APK autónomo)

App local para Android que empaqueta la PWA dentro de una `WebView`. No necesita
PC, navegador, HTTPS ni conexión: los assets viajan dentro del APK y se sirven
desde un servidor interno en `http://127.0.0.1:47831`.

## Por qué un servidor loopback

Los módulos ES (`<script type="module">`) no cargan desde `file://`. El APK
levanta un servidor HTTP mínimo en `127.0.0.1` con un **puerto fijo** (`47831`)
porque el origen `http://127.0.0.1:47831` define el almacenamiento de IndexedDB.
Si el puerto cambiara entre arranques, se perdería el progreso. Si el puerto está
ocupado, la app avisa y se cierra en vez de elegir otro.

## Estructura

```
android/
├── AndroidManifest.xml
├── src/local/elsistema/app/
│   ├── MainActivity.java   # WebView, tema oscuro, selector de archivos y puente de exportación
│   └── AssetServer.java    # servidor HTTP loopback de solo lectura
├── res/                    # strings, colores, tema e iconos mipmap/adaptive
├── assets/www/             # copia generada de la PWA (sin sw.js)
├── keystore.jks            # clave de firma (¡conservar!)
├── keystore.properties     # credenciales locales de la clave
└── el-sistema-1.2.1.apk    # salida firmada
```

## Compilar

Requisitos: JDK 17, Android SDK con `platforms/android-34` y `build-tools/34.0.0`.

```bash
export JAVA_HOME=/ruta/al/jdk17
export ANDROID_HOME=$HOME/Android/Sdk
./tools/build-apk.sh
```

El script copia la app a `assets/www`, compila recursos con `aapt2`, Java con
`javac`, convierte a DEX con `d8`, alinea con `zipalign` y firma con `apksigner`.
La salida es `android/el-sistema-<versión>.apk`.

> **Keystore:** `android/keystore.jks` y `android/keystore.properties` deben
> conservarse. Android rechaza actualizar un APK firmado con otra clave; habría
> que desinstalar (y eso borra los datos). Exporta un JSON antes de actualizar.

## Instalar

Con el móvil conectado por USB y depuración activada:

```bash
adb install -r android/el-sistema-1.2.1.apk
```

O copia el APK al teléfono y ábrelo, permitiendo «instalar apps desconocidas»
para el gestor de archivos.

## Diferencias con la PWA

- **Sin service worker:** los assets ya son locales; el registro existente falla
  silenciosamente (`.catch`). No se cachea nada.
- **Exportar:** usa el diálogo nativo «Guardar como» vía `AndroidBridge.saveJson`
  (la WebView no descarga blobs con `<a download>`).
- **Importar:** usa el selector de archivos del sistema (`WebChromeClient`).
- **Sin permisos de almacenamiento:** todo pasa por el Storage Access Framework.

## Verificado

- APK firmado (v2/v3), `minSdk 24`, `targetSdk 34`, 515 KB.
- Assets del APK servidos en local: onboarding, dashboard, ajustes y exportación
  por puente probados en Firefox headless con WebDriver, sin errores JS.
- 60/60 pruebas unitarias y `node --check` sobre todos los módulos.

La instalación en un dispositivo real queda pendiente de conectar el móvil.
