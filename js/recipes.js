// Recetas plantilla. Los macros y la compatibilidad de dieta se calculan desde los alimentos.

import { foodById } from './foods.js';
import { round1 } from './util.js';

const CUSTOM_RECIPES = new Map();

function recipe(id, name, meal, minutes, ingredients, steps) {
  return {
    id,
    name,
    meal,
    minutes,
    ingredients: ingredients.map(([foodId, grams]) => ({ foodId, grams })),
    steps,
  };
}

export const RECIPES = [
  // Desayunos
  recipe('avena-banano', 'Avena con banano y nueces', 'breakfast', 10, [
    ['avena', 60], ['leche-entera', 200], ['banano', 100], ['nuez', 10],
  ], ['Cocina la avena con la leche 5 minutos.', 'Añade el banano en rodajas y las nueces.']),
  recipe('avena-banano-vegan', 'Avena con banano y maní', 'breakfast', 10, [
    ['avena', 60], ['leche-soja', 200], ['banano', 100], ['mani', 10],
  ], ['Cocina la avena con la leche de soya.', 'Añade el banano y el maní triturado.']),
  recipe('avena-frutas-agua', 'Avena con frutas y chía', 'breakfast', 10, [
    ['avena', 60], ['banano', 80], ['manzana', 100], ['chia', 10],
  ], ['Cocina la avena con agua.', 'Mezcla la fruta picada y la chía.']),
  recipe('huevos-pan', 'Huevos revueltos con pan integral', 'breakfast', 12, [
    ['huevo', 100], ['pan-integral', 60], ['tomate', 50], ['aceite-oliva', 5],
  ], ['Revuelve los huevos en la sartén con el aceite.', 'Sirve con pan tostado y tomate.']),
  recipe('tortilla-espinaca', 'Tortilla de espinaca y queso', 'breakfast', 15, [
    ['huevo', 100], ['espinaca', 60], ['queso-fresco', 30], ['aceite-oliva', 5],
  ], ['Saltea la espinaca y añade los huevos batidos.', 'Agrega el queso y cuaja la tortilla.']),
  recipe('yogur-granola', 'Yogur griego con granola y fresas', 'breakfast', 5, [
    ['yogur-griego', 200], ['granola', 40], ['fresa', 80],
  ], ['Sirve el yogur en un bol.', 'Añade la granola y las fresas picadas.']),
  recipe('smoothie-avena', 'Batido de avena y banano', 'breakfast', 6, [
    ['leche-entera', 250], ['banano', 120], ['avena', 40], ['mantequilla-mani', 10],
  ], ['Licúa la leche, el banano, la avena y la mantequilla de maní.']),
  recipe('arepa-queso', 'Arepa con queso y huevo', 'breakfast', 12, [
    ['arepa-maiz', 150], ['queso-fresco', 40], ['huevo', 50],
  ], ['Calienta la arepa y rellénala con queso.', 'Acompaña con el huevo cocido.']),
  recipe('tostada-aguacate', 'Tostada de aguacate y huevo', 'breakfast', 12, [
    ['pan-integral', 60], ['aguacate', 80], ['huevo', 100], ['tomate', 50],
  ], ['Tuesta el pan y unta el aguacate.', 'Añade el huevo y el tomate en rodajas.']),
  recipe('revuelto-tofu', 'Revuelto de tofu con verduras', 'breakfast', 15, [
    ['tofu', 180], ['tomate', 80], ['cebolla', 30], ['aceite-oliva', 5],
    ['pan-integral', 60], ['aguacate', 30],
  ], ['Desmenuza el tofu y saltea con cebolla y tomate.', 'Sirve con pan y aguacate.']),
  recipe('pan-queso', 'Pan con queso fresco y tomate', 'breakfast', 6, [
    ['pan-integral', 80], ['queso-fresco', 50], ['tomate', 60], ['aguacate', 30],
  ], ['Tuesta el pan y coloca el queso y el tomate.', 'Añade el aguacate.']),
  recipe('quinoa-frutas', 'Quinoa con frutas y almendras', 'breakfast', 10, [
    ['quinoa', 60], ['banano', 100], ['manzana', 80], ['almendra', 10],
  ], ['Cocina la quinoa y deja templar.', 'Mezcla con la fruta y las almendras.']),
  recipe('avena-cacao', 'Avena con cacao y banano', 'breakfast', 10, [
    ['avena', 60], ['leche-soja', 200], ['banano', 80], ['cacao-polvo', 5], ['mani', 8],
  ], ['Cocina la avena con la leche de soya y el cacao.', 'Añade el banano y el maní.']),

  // Almuerzos
  recipe('pollo-arroz-ensalada', 'Pollo a la plancha con arroz y ensalada', 'lunch', 25, [
    ['pollo-pechuga', 180], ['arroz-blanco', 70], ['lechuga', 80], ['tomate', 80], ['aceite-oliva', 10],
  ], ['Cocina el arroz y asa el pollo.', 'Prepara la ensalada y aliña con aceite de oliva.']),
  recipe('arroz-pollo-verduras', 'Arroz con pollo y verduras', 'lunch', 30, [
    ['pollo-pechuga', 150], ['arroz-blanco', 70], ['zanahoria', 60], ['pimiento', 60], ['aceite-oliva', 10],
  ], ['Sofríe el pollo con las verduras.', 'Añade el arroz cocido y mezcla.']),
  recipe('lentejas-arroz', 'Lentejas guisadas con arroz', 'lunch', 30, [
    ['lentejas', 80], ['arroz-blanco', 50], ['cebolla', 40], ['tomate', 50], ['aceite-oliva', 10],
  ], ['Sofríe cebolla y tomate, añade las lentejas y agua.', 'Cocina hasta ablandar y sirve con arroz.']),
  recipe('frejol-arroz-huevo', 'Fréjol con arroz y huevo', 'lunch', 25, [
    ['frejol', 80], ['arroz-blanco', 60], ['huevo', 100], ['cebolla', 30], ['aceite-oliva', 10],
  ], ['Guisa el fréjol con cebolla.', 'Sirve con arroz y el huevo frito o cocido.']),
  recipe('atun-arroz-aguacate', 'Atún con arroz y aguacate', 'lunch', 15, [
    ['atun', 150], ['arroz-blanco', 60], ['aguacate', 50], ['tomate', 60], ['aceite-oliva', 5],
  ], ['Mezcla el atún con tomate y aceite.', 'Sirve sobre arroz con aguacate.']),
  recipe('pescado-yuca', 'Pescado con yuca y ensalada', 'lunch', 30, [
    ['pescado-blanco', 200], ['yuca', 150], ['lechuga', 60], ['tomate', 60], ['aceite-oliva', 10],
  ], ['Cocina la yuca y asa el pescado.', 'Acompaña con ensalada aliñada.']),
  recipe('res-quinoa-brocoli', 'Res con quinoa y brócoli', 'lunch', 30, [
    ['carne-res-magra', 150], ['quinoa', 70], ['brocoli', 120], ['aceite-oliva', 10],
  ], ['Cocina la quinoa y saltea el brócoli.', 'Asa la carne y sirve todo junto.']),
  recipe('wrap-pollo', 'Wrap de pollo', 'lunch', 15, [
    ['tortilla-trigo', 80], ['pollo-pechuga', 150], ['lechuga', 50], ['tomate', 50], ['yogur-natural', 30],
  ], ['Asa el pollo y corta en tiras.', 'Rellena la tortilla con pollo, verduras y yogur.']),
  recipe('garbanzos-atun', 'Ensalada de garbanzos y atún', 'lunch', 15, [
    ['garbanzo', 80], ['atun', 120], ['tomate', 80], ['pepino', 60], ['aceite-oliva', 10],
  ], ['Cocina los garbanzos y deja enfriar.', 'Mezcla con atún, verduras y aceite.']),
  recipe('seco-pollo', 'Seco de pollo con arroz', 'lunch', 35, [
    ['pollo-muslo', 180], ['arroz-blanco', 70], ['zanahoria', 50], ['cebolla', 40], ['tomate', 50], ['aceite-oliva', 10],
  ], ['Sofríe cebolla, tomate y zanahoria.', 'Añade el pollo y cocina hasta servir con arroz.']),
  recipe('estofado-res-papa', 'Estofado de res con papa', 'lunch', 40, [
    ['carne-res-magra', 150], ['papa', 200], ['zanahoria', 60], ['tomate', 50], ['aceite-oliva', 10],
  ], ['Sella la carne y añade las verduras.', 'Cocina con agua hasta que la papa esté tierna.']),
  recipe('pasta-pollo', 'Pasta integral con pollo y tomate', 'lunch', 25, [
    ['pasta-integral', 80], ['pollo-pechuga', 150], ['salsa-tomate', 100], ['aceite-oliva', 8],
  ], ['Cocina la pasta.', 'Saltea el pollo, añade la salsa y mezcla con la pasta.']),
  recipe('quinoa-vegetales', 'Quinoa con garbanzos y vegetales', 'lunch', 25, [
    ['quinoa', 80], ['garbanzo', 60], ['calabacin', 100], ['pimiento', 60], ['aceite-oliva', 10],
  ], ['Cocina la quinoa y los garbanzos.', 'Saltea las verduras y mezcla todo.']),
  recipe('tortilla-papa', 'Tortilla de papa con ensalada', 'lunch', 30, [
    ['huevo', 150], ['papa', 200], ['cebolla', 40], ['aceite-oliva', 10], ['lechuga', 100],
  ], ['Cocina la papa y mezcla con huevo batido.', 'Cuaja la tortilla y sirve con ensalada.']),
  recipe('pasta-verduras', 'Pasta integral con verduras', 'lunch', 25, [
    ['pasta-integral', 80], ['calabacin', 100], ['pimiento', 60], ['tomate', 80], ['aceite-oliva', 10],
  ], ['Cocina la pasta.', 'Saltea las verduras y mezcla con la pasta y el aceite.']),
  recipe('lentejas-verduras', 'Lentejas con verduras', 'lunch', 30, [
    ['lentejas', 80], ['zanahoria', 60], ['calabacin', 80], ['cebolla', 30], ['aceite-oliva', 10],
  ], ['Sofríe cebolla y zanahoria.', 'Añade lentejas, calabacín y agua; cocina hasta ablandar.']),

  // Cenas
  recipe('sopa-verduras-huevo', 'Sopa de verduras con huevo', 'dinner', 25, [
    ['papa', 150], ['zanahoria', 60], ['calabacin', 80], ['huevo', 100], ['cebolla', 30],
    ['aceite-oliva', 5], ['pan-integral', 60],
  ], ['Cocina las verduras en agua.', 'Añade el huevo y sirve con pan.']),
  recipe('tortilla-espinaca-queso', 'Tortilla de espinaca y queso', 'dinner', 18, [
    ['huevo', 150], ['espinaca', 100], ['queso-fresco', 40], ['aceite-oliva', 5], ['pan-integral', 50],
  ], ['Saltea la espinaca y añade el huevo.', 'Agrega el queso, cuaja y sirve con pan.']),
  recipe('pollo-horno-verduras', 'Pollo al horno con verduras', 'dinner', 35, [
    ['pollo-pechuga', 180], ['brocoli', 150], ['zanahoria', 80], ['aceite-oliva', 10], ['papa', 150],
  ], ['Hornea el pollo y la papa con aceite.', 'Añade el brócoli y la zanahoria al final.']),
  recipe('ensalada-quinoa', 'Ensalada de quinoa y garbanzos', 'dinner', 20, [
    ['quinoa', 70], ['garbanzo', 60], ['lechuga', 80], ['tomate', 80], ['aguacate', 40], ['aceite-oliva', 8],
  ], ['Cocina la quinoa y los garbanzos.', 'Mezcla con la ensalada, el aguacate y el aceite.']),
  recipe('sanduche-pollo', 'Sánduche de pollo y aguacate', 'dinner', 12, [
    ['pan-integral', 80], ['pollo-pechuga', 120], ['lechuga', 40], ['tomate', 50],
    ['yogur-natural', 30], ['aguacate', 40],
  ], ['Asa el pollo y corta en tiras.', 'Arma el sánduche con verduras, yogur y aguacate.']),
  recipe('crema-zapallo', 'Crema de zapallo', 'dinner', 30, [
    ['zapallo', 300], ['leche-entera', 150], ['cebolla', 30], ['aceite-oliva', 8],
    ['pan-integral', 60], ['queso-fresco', 30],
  ], ['Cocina el zapallo con cebolla y licúa con la leche.', 'Sirve con pan y queso.']),
  recipe('pescado-ensalada', 'Pescado con ensalada y pan', 'dinner', 25, [
    ['pescado-blanco', 200], ['lechuga', 80], ['tomate', 80], ['aguacate', 50],
    ['aceite-oliva', 10], ['pan-integral', 50],
  ], ['Asa el pescado.', 'Sirve con ensalada, aguacate y pan.']),
  recipe('tofu-salteado', 'Tofu salteado con arroz', 'dinner', 20, [
    ['tofu', 200], ['arroz-blanco', 50], ['brocoli', 100], ['zanahoria', 60], ['aceite-oliva', 10],
  ], ['Cocina el arroz.', 'Saltea el tofu y las verduras; mezcla con el arroz.']),
  recipe('revuelto-lentejas', 'Revuelto de lentejas y huevo', 'dinner', 20, [
    ['lentejas', 70], ['huevo', 100], ['cebolla', 30], ['tomate', 60], ['aceite-oliva', 8], ['pan-integral', 50],
  ], ['Saltea cebolla, tomate y lentejas cocidas.', 'Añade el huevo y sirve con pan.']),
  recipe('papa-atun', 'Papa al horno con atún', 'dinner', 30, [
    ['papa', 250], ['atun', 120], ['lechuga', 60], ['tomate', 60], ['aceite-oliva', 8], ['aguacate', 40],
  ], ['Hornea la papa y ábrela.', 'Rellena con atún y acompaña con ensalada y aguacate.']),
  recipe('sopa-lentejas', 'Sopa de lentejas', 'dinner', 30, [
    ['lentejas', 70], ['papa', 100], ['zanahoria', 60], ['cebolla', 30], ['aceite-oliva', 8], ['pan-integral', 60],
  ], ['Sofríe cebolla y zanahoria.', 'Añade lentejas, papa y agua; cocina y sirve con pan.']),
  recipe('verduras-salteadas-arroz', 'Verduras salteadas con arroz', 'dinner', 20, [
    ['arroz-blanco', 60], ['calabacin', 100], ['pimiento', 60], ['zanahoria', 60], ['aceite-oliva', 10],
  ], ['Cocina el arroz.', 'Saltea las verduras y mezcla con el arroz.']),
  recipe('camote-pollo', 'Camote con pollo y espinaca', 'dinner', 30, [
    ['camote', 250], ['pollo-pechuga', 150], ['espinaca', 80], ['aceite-oliva', 8],
  ], ['Hornea el camote y asa el pollo.', 'Saltea la espinaca y sirve todo junto.']),

  // Meriendas
  recipe('banano-mani', 'Banano con maní', 'snack', 3, [
    ['banano', 120], ['mani', 20],
  ], ['Corta el banano y espolvorea el maní.']),
  recipe('yogur-nueces', 'Yogur con nueces y fresas', 'snack', 5, [
    ['yogur-griego', 150], ['nuez', 15], ['fresa', 60],
  ], ['Mezcla el yogur con la fruta y las nueces.']),
  recipe('manzana-almendras', 'Manzana con almendras', 'snack', 3, [
    ['manzana', 150], ['almendra', 15],
  ], ['Corta la manzana y acompaña con almendras.']),
  recipe('huevo-cocido', 'Huevo cocido con pan', 'snack', 12, [
    ['huevo', 100], ['tomate', 60], ['pan-integral', 40],
  ], ['Cocina el huevo 10 minutos.', 'Sirve con tomate y pan.']),
  recipe('batido-avena', 'Batido de avena', 'snack', 5, [
    ['leche-entera', 200], ['avena', 30], ['banano', 80],
  ], ['Licúa todos los ingredientes.']),
  recipe('zanahoria-hummus', 'Zanahoria con hummus', 'snack', 5, [
    ['zanahoria', 120], ['hummus', 60],
  ], ['Corta la zanahoria en bastones y sirve con hummus.']),
  recipe('tostada-queso', 'Tostada con queso fresco', 'snack', 5, [
    ['pan-integral', 40], ['queso-fresco', 30], ['tomate', 40],
  ], ['Tuesta el pan y coloca el queso y el tomate.']),
  recipe('fruta-picada', 'Fruta picada', 'snack', 5, [
    ['banano', 80], ['manzana', 100], ['papaya', 100],
  ], ['Pica la fruta y mezcla.']),
  recipe('yogur-banano', 'Yogur con banano y avena', 'snack', 5, [
    ['yogur-natural', 150], ['banano', 100], ['avena', 20],
  ], ['Mezcla el yogur con el banano y la avena.']),
  recipe('tofu-tomate', 'Tofu con tomate y pan', 'snack', 10, [
    ['tofu', 100], ['tomate', 100], ['pan-integral', 40],
  ], ['Saltea el tofu con tomate.', 'Sirve con pan tostado.']),

  // Recetas fitness de inspiración externa (BBC Good Food y cocina high-protein
  // habitual), adaptadas a los alimentos y unidades locales.
  recipe('pancakes-proteina', 'Pancakes de proteína y banano', 'breakfast', 15, [
    ['avena', 60], ['huevo', 100], ['banano', 80], ['proteina-whey', 25],
    ['leche-entera', 50], ['aceite-oliva', 5],
  ], ['Licúa avena, huevo, banano, proteína y leche.', 'Cocina pequeñas tortitas en la sartén engrasada y sirve apiladas.']),
  recipe('tostada-pavo-aguacate', 'Tostada de pavo y aguacate', 'breakfast', 10, [
    ['pan-integral', 60], ['pavo', 80], ['aguacate', 50], ['tomate', 50],
  ], ['Tuesta el pan y unta el aguacate.', 'Coloca el pavo y el tomate en rodajas.']),
  recipe('tortilla-claras-champinon', 'Tortilla de claras con champiñones', 'breakfast', 15, [
    ['clara-huevo', 200], ['champinon', 80], ['espinaca', 50], ['aceite-oliva', 5],
    ['pan-integral', 40],
  ], ['Saltea los champiñones y la espinaca.', 'Añade las claras batidas, cuaja y sirve con pan.']),
  recipe('batido-proteina-avena', 'Batido de proteína, avena y banano', 'breakfast', 5, [
    ['proteina-whey', 30], ['avena', 40], ['banano', 100], ['leche-entera', 250],
  ], ['Licúa todos los ingredientes hasta obtener una mezcla homogénea.']),
  recipe('burrito-huevo-frejol', 'Burrito de huevo y fréjol', 'breakfast', 15, [
    ['tortilla-maiz', 80], ['huevo', 100], ['frejol', 60], ['tomate', 40], ['cebolla', 20],
  ], ['Calienta el fréjol y revuélvelo con el huevo.', 'Rellena la tortilla y añade tomate y cebolla picados.']),

  recipe('pollo-arroz-brocoli', 'Bowl de pollo, arroz y brócoli', 'lunch', 25, [
    ['pollo-pechuga', 180], ['arroz-blanco', 70], ['brocoli', 120], ['aceite-oliva', 10],
  ], ['Cocina el arroz y cocina al vapor el brócoli.', 'Asa el pollo, córtalo y monta el bowl con el aceite.']),
  recipe('atun-garbanzo-pepino', 'Ensalada de atún, garbanzo y pepino', 'lunch', 15, [
    ['atun', 150], ['garbanzo', 80], ['pepino', 80], ['tomate', 60], ['aceite-oliva', 10],
  ], ['Cocina el garbanzo y deja enfriar.', 'Mezcla con atún, pepino, tomate y aceite.']),
  recipe('pavo-camote-ejotes', 'Pavo con camote y ejotes', 'lunch', 30, [
    ['pavo', 170], ['camote', 200], ['ejote', 100], ['aceite-oliva', 10],
  ], ['Hornea el camote en cubos y cocina los ejotes al vapor.', 'Asa el pavo y sirve todo con un hilo de aceite.']),
  recipe('salmon-quinoa-esparragos', 'Salmón con quinoa y espárragos', 'lunch', 25, [
    ['salmon', 150], ['quinoa', 70], ['esparragos', 120], ['aceite-oliva', 8],
  ], ['Cocina la quinoa y asa los espárragos.', 'Sella el salmón y sirve con la quinoa y los espárragos.']),
  recipe('tempeh-arroz-verduras', 'Tempeh salteado con arroz y verduras', 'lunch', 25, [
    ['tempeh', 150], ['arroz-blanco', 60], ['pimiento', 60], ['calabacin', 80], ['aceite-oliva', 10],
  ], ['Cocina el arroz y saltea el tempeh en cubos.', 'Añade las verduras y mezcla con el arroz.']),
  recipe('seitan-papa-ensalada', 'Seitán con papa y ensalada', 'lunch', 30, [
    ['seitan', 150], ['papa', 200], ['lechuga', 60], ['tomate', 60], ['aceite-oliva', 10],
  ], ['Cocina la papa y dora el seitán.', 'Sirve con la ensalada aliñada.']),
  recipe('bowl-res-arroz-pimiento', 'Bowl de res, arroz y pimiento', 'lunch', 25, [
    ['carne-res-magra', 150], ['arroz-blanco', 70], ['pimiento', 80], ['cebolla', 30], ['aceite-oliva', 10],
  ], ['Cocina el arroz y saltea el pimiento con la cebolla.', 'Asa la carne, córtala y monta el bowl.']),
  recipe('ensalada-lentejas-atun-huevo', 'Ensalada de lentejas, atún y huevo', 'lunch', 20, [
    ['lentejas', 70], ['atun', 100], ['huevo', 50], ['tomate', 80], ['lechuga', 60], ['aceite-oliva', 10],
  ], ['Cocina las lentejas y el huevo.', 'Mezcla con atún, verduras y aceite; sirve templado.']),

  recipe('salmon-horno-verduras', 'Salmón al horno con verduras', 'dinner', 30, [
    ['salmon', 160], ['brocoli', 120], ['zanahoria', 80], ['papa', 150], ['aceite-oliva', 8],
  ], ['Hornea la papa y la zanahoria con aceite.', 'Añade el salmón y el brócoli en los últimos minutos.']),
  recipe('camote-relleno-pavo', 'Camote relleno de pavo y cottage', 'dinner', 30, [
    ['camote', 250], ['pavo', 150], ['queso-cottage', 50], ['espinaca', 60],
  ], ['Hornea el camote hasta que esté tierno y ábrelo.', 'Rellénalo con pavo salteado, espinaca y cottage.']),
  recipe('tortilla-claras-atun', 'Tortilla de claras con atún', 'dinner', 20, [
    ['clara-huevo', 200], ['atun', 100], ['espinaca', 60], ['tomate', 60], ['aceite-oliva', 5],
    ['pan-integral', 40],
  ], ['Saltea la espinaca y el tomate.', 'Añade las claras y el atún, cuaja y sirve con pan.']),
  recipe('salteado-camaron-arroz', 'Salteado de camarón con arroz', 'dinner', 20, [
    ['camaron', 150], ['arroz-blanco', 60], ['brocoli', 100], ['pimiento', 60], ['aceite-oliva', 8],
  ], ['Cocina el arroz y saltea el camarón.', 'Añade las verduras y mezcla todo.']),
  recipe('sopa-pollo-verduras', 'Sopa de pollo con verduras', 'dinner', 30, [
    ['pollo-pechuga', 150], ['papa', 100], ['zanahoria', 60], ['ejote', 60], ['cebolla', 30],
    ['aceite-oliva', 5],
  ], ['Sofríe la cebolla y añade agua, pollo y papa.', 'Incorpora zanahoria y ejote; cocina hasta que todo esté tierno.']),

  recipe('yogur-almendras', 'Yogur griego con almendras y arándanos', 'snack', 3, [
    ['yogur-griego', 170], ['almendra', 15], ['arandano', 50],
  ], ['Sirve el yogur y añade las almendras y los arándanos.']),
  recipe('edamame-snack', 'Edamame al vapor', 'snack', 5, [
    ['edamame', 120],
  ], ['Cocina el edamame al vapor 4 minutos y sazona.']),
  recipe('batido-proteina-leche', 'Batido de proteína con leche', 'snack', 3, [
    ['proteina-whey', 30], ['leche-descremada', 250],
  ], ['Mezcla la proteína con la leche fría.']),
  recipe('requeson-pina', 'Requesón con piña', 'snack', 3, [
    ['requeson', 150], ['pina', 100],
  ], ['Sirve el requesón con la piña en trozos.']),
  recipe('manzana-mantequilla-mani', 'Manzana con mantequilla de maní', 'snack', 3, [
    ['manzana', 150], ['mantequilla-mani', 20],
  ], ['Corta la manzana y úntala con la mantequilla de maní.']),
];

export const RECIPE_MAP = new Map(RECIPES.map((item) => [item.id, item]));

export function recipeById(id) {
  return RECIPE_MAP.get(id) || CUSTOM_RECIPES.get(id) || null;
}

export function allRecipes() {
  return [...RECIPES, ...CUSTOM_RECIPES.values()];
}

export function customRecipes() {
  return [...CUSTOM_RECIPES.values()];
}

function customRecipeId(name, reserved) {
  const base = `custom-receta-${String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'receta'}`;
  let id = base;
  let index = 2;
  while (reserved.has(id)) {
    id = `${base}-${index}`;
    index += 1;
  }
  return id;
}

export function sanitizeCustomRecipe(raw, reserved = new Set()) {
  if (!raw || typeof raw !== 'object') return null;

  const name = String(raw.name || '').trim().slice(0, 60);
  if (name.length < 2) return null;
  if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(raw.meal)) return null;

  const minutes = Number(raw.minutes);
  if (!Number.isFinite(minutes) || minutes < 3 || minutes > 180) return null;

  const merged = new Map();
  for (const ingredient of Array.isArray(raw.ingredients) ? raw.ingredients : []) {
    const food = foodById(ingredient?.foodId);
    const grams = Number(ingredient?.grams);
    if (!food || !Number.isFinite(grams) || grams <= 0 || grams > 3000) continue;
    merged.set(food.id, round1((merged.get(food.id) || 0) + grams));
  }

  if (merged.size < 1 || merged.size > 14) return null;

  const steps = (Array.isArray(raw.steps) ? raw.steps : String(raw.steps || '').split('\n'))
    .map((step) => String(step).trim())
    .filter(Boolean)
    .slice(0, 8);
  if (!steps.length) return null;

  const id =
    typeof raw.id === 'string' &&
    /^custom-receta-[a-z0-9-]{1,70}$/.test(raw.id) &&
    !RECIPE_MAP.has(raw.id) &&
    !reserved.has(raw.id)
      ? raw.id
      : customRecipeId(name, reserved);

  return {
    id,
    name,
    meal: raw.meal,
    minutes: Math.round(minutes),
    ingredients: [...merged.entries()].map(([foodId, grams]) => ({ foodId, grams })),
    steps,
    custom: true,
  };
}

export function sanitizeCustomRecipes(raw) {
  if (!Array.isArray(raw)) return [];
  const reserved = new Set(RECIPE_MAP.keys());
  const recipes = [];

  for (const item of raw.slice(0, 80)) {
    const recipe = sanitizeCustomRecipe(item, reserved);
    if (!recipe) continue;
    reserved.add(recipe.id);
    recipes.push(recipe);
  }

  return recipes;
}

export function setCustomRecipes(raw) {
  CUSTOM_RECIPES.clear();
  for (const recipe of sanitizeCustomRecipes(raw)) CUSTOM_RECIPES.set(recipe.id, recipe);
}

export function createCustomRecipe(raw) {
  const reserved = new Set([...RECIPE_MAP.keys(), ...CUSTOM_RECIPES.keys()]);
  return sanitizeCustomRecipe(raw, reserved);
}
