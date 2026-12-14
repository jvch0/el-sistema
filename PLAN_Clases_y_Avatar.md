# Plan de Implementación: Entrenamientos por Clase y Cuerpo Humano Evolutivo

> Copia espejo en Obsidian del plan aprobado/propuesto para `Sistema_Fitness`.

## Objetivo
1. **Entrenamientos personalizados por clase:** Que cada clase (`Luchador`, `Tanque`, `Explorador`, `Erudito`) genere un quest diario con 5 ejercicios acordes a su descripción y estadística principal, manteniendo el escalado `+12%` por nivel.
2. **Cuerpo humano anatómico evolutivo:** Reemplazar el esqueleto de líneas actual en `js/avatar.js` por un cuerpo humano anatómico en SVG (100 % offline, compatible con PWA y APK) que se adapte visualmente a medida que el jugador sube de nivel/rango y mejora sus stats.

## Cambios Propuestos
- `js/data.js`: Añadir `CLASS_EXERCISES` para `fighter`, `tank`, `ranger`, `scholar` (5 ejercicios cada uno).
- `js/quests.js`: Usar `CLASS_EXERCISES[player.classId]` en `generateQuest(player, date)`.
- `js/avatar.js`: Reemplazar el esqueleto de líneas por una silueta anatómica humana SVG con evolución muscular y de aura/armadura por etapa (`E`–`S`).
- `tests/logic.test.mjs`: Verificar generación de quests por clase y renderizado del avatar anatómico.
