# Plan Técnico: Despliegue Web Multiplataforma en GitHub Pages

> Proyecto: `El Sistema` (`~/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness`)
> Origen: Entrevista `/grill-me` (2026-12-14)

## 1. Objetivo y Contexto
Publicar **El Sistema** como página web / PWA instalable en `https://jvch0.github.io/el-sistema/` para que cualquier usuario pueda usarla desde **Android, iOS, Windows, macOS o Linux**, con progreso aislado en su propio navegador (IndexedDB local).

## 2. Registro de Decisiones (ADR)
- **ADR-1 (GitHub Actions → GitHub Pages):** Crear `.github/workflows/pages.yml` para empaquetar y desplegar **únicamente** los archivos web (`index.html`, `manifest.json`, `sw.js`, `css/`, `js/`, `icons/`, `img/`, `sounds/`) sin exponer archivos de desarrollo, pruebas ni documentación interna.
- **ADR-2 (Modo Sistema Real en Web):** Mantener disponible el **Modo Sistema Real** en navegador (con bloqueo estricto dentro de la app al fallar un quest) y mostrar una nota con enlace al APK de GitHub Releases (`https://github.com/jvch0/el-sistema/releases/latest`) para quienes deseen bloqueo DumbLock sobre otras apps en Android.

## 3. Riesgos y Casos Borde
1. **Rutas relativas en subcarpeta `/el-sistema/`:** El proyecto ya usa rutas relativas (`./js/...`, `./css/...`, `./img/...`, `./sounds/...`, `./sw.js`), lo que es 100 % compatible con GitHub Pages en subruta `/el-sistema/`.
2. **Habilitación de Pages en el repo:** Se habilitará GitHub Pages con `build_type: workflow` vía API (`gh api`).

## 4. Hoja de Ruta
1. Crear `.github/workflows/pages.yml`.
2. Añadir la nota + enlace al APK en `modePromptHTML()` ([ui.js](file:///home/jvch0/Escritorio/Segundo_Cerebro/02_Proyectos/Sistema_Fitness/js/ui.js)) cuando no esté corriendo dentro de `AndroidBridge`.
3. Subir a `jvch0/el-sistema`, habilitar Pages por `workflow` y verificar que `https://jvch0.github.io/el-sistema/` responda `200 OK`.

## 5. Modo App Independiente (PWA Standalone)
- `manifest.json` (`"display": "standalone"`, `theme_color: "#06050c"`) permite instalarla en Windows, macOS, Linux, Android e iOS para abrirse en ventana propia sin barra de navegador.
- Botón `⬇ INSTALAR` automático vía `beforeinstallprompt` cuando se abre desde navegador sin instalar.
