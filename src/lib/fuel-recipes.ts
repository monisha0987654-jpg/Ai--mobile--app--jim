import { FOOD_CATEGORIES, type Food } from '@/lib/food-catalog';
import type { Meal } from '@/types/database';

import acaiBowlImg from '@/assets/images/food_acai_bowl_1795370589449.jpg';
import avocadoOatsImg from '@/assets/images/food_avocado_oats_1795366947102.jpg';
import avocadoToastImg from '@/assets/images/food_avocado_toast_1795370590361.jpg';
import bananaShakeImg from '@/assets/images/food_banana_shake_1795370663747.jpg';
import berryMangoSmoothiesImg from '@/assets/images/food_berry_mango_smoothies_1795366947148.jpg';
import berrySmoothieImg from '@/assets/images/food_berry_smoothie_1795370590052.jpg';
import chickenBiryaniImg from '@/assets/images/food_chicken_biryani_1795370665495.jpg';
import chickenSaladImg from '@/assets/images/food_chicken_salad_1795366947787.jpg';
import chickenTikkaImg from '@/assets/images/food_chicken_tikka_1795370590305.jpg';
import chocShakeImg from '@/assets/images/food_chocolate_shake_1795366946869.jpg';
import dosaChillaImg from '@/assets/images/food_dosa_chilla_1795370592861.jpg';
import fruitBowlImg from '@/assets/images/food_fruit_bowl_1795370665397.jpg';
import fruitParfaitImg from '@/assets/images/food_fruit_parfait_1795366947522.jpg';
import greenSmoothieImg from '@/assets/images/food_green_smoothie_1795370590802.jpg';
import indianBreakfastImg from '@/assets/images/food_indian_breakfast_1795366946874.jpg';
import indianThaliImg from '@/assets/images/food_indian_thali_1795370591747.jpg';
import mangoShakeImg from '@/assets/images/food_mango_shake_1795370590150.jpg';
import nutsDryFruitsImg from '@/assets/images/food_nuts_dryfruits_1795370590519.jpg';
import overnightOatsImg from '@/assets/images/food_overnight_oats_1795370590058.jpg';
import paneerTikkaImg from '@/assets/images/food_paneer_tikka_1795370589460.jpg';
import plantShakeImg from '@/assets/images/food_plant_shake_1795370664171.jpg';
import salmonDinnerImg from '@/assets/images/food_salmon_dinner_1795366947670.jpg';
import scrambledEggsImg from '@/assets/images/food_scrambled_eggs_1795370589499.jpg';
import strawberrySmoothieImg from '@/assets/images/food_strawberry_smoothie_1795370590214.jpg';
import tofuStirFryImg from '@/assets/images/food_tofu_stirfry_1795370665439.jpg';
import turkeyWrapImg from '@/assets/images/food_turkey_wrap_1795370664247.jpg';
import vanillaWheyImg from '@/assets/images/food_vanilla_whey_1795370589779.jpg';
import wrapsSnacksImg from '@/assets/images/food_wraps_snacks_1795366947436.jpg';
import indianBowlFallbackImg from '@/assets/images/nutrition_indian_bowl_1795366134627.jpg';

const FOOD_IMAGE_BY_ID: Record<string, string> = {
  idli: dosaChillaImg,
  'plain-dosa': dosaChillaImg,
  'moong-chilla': dosaChillaImg,
  'veg-upma': indianBreakfastImg,
  poha: indianBreakfastImg,
  'masala-oats': avocadoOatsImg,
  'paneer-bhurji-roti': paneerTikkaImg,
  'paneer-bhurji-bowl': paneerTikkaImg,
  'paneer-tikka': paneerTikkaImg,
  'soya-tikka-saag': paneerTikkaImg,
  'eggs-toast': scrambledEggsImg,
  'egg-white-omelette': scrambledEggsImg,
  'hard-boiled-eggs': scrambledEggsImg,
  'egg-bhurji-roti': scrambledEggsImg,
  'veg-frittata': scrambledEggsImg,
  'avocado-egg-toast': avocadoToastImg,
  'greek-parfait': fruitParfaitImg,
  'honey-yogurt-walnut': fruitParfaitImg,
  'cottage-cheese-bowl': fruitParfaitImg,
  'overnight-oats': overnightOatsImg,
  'berry-pancakes': fruitParfaitImg,
  'chicken-quinoa-bowl': chickenSaladImg,
  'chicken-salad': chickenSaladImg,
  'chicken-caesar': chickenSaladImg,
  'caesar-salad-light': chickenSaladImg,
  'tuna-bean-salad': chickenSaladImg,
  'turkey-wrap': turkeyWrapImg,
  'falafel-wrap': turkeyWrapImg,
  'bean-sweet-potato-tacos': turkeyWrapImg,
  'fish-tacos': turkeyWrapImg,
  'lentil-soup': indianBowlFallbackImg,
  'veg-soup-toast': indianBowlFallbackImg,
  'dal-rice-sabzi': indianThaliImg,
  'chana-saag-rice': indianThaliImg,
  'veg-thali': indianThaliImg,
  'dal-tadka': indianThaliImg,
  'rajma-quinoa-bowl': indianThaliImg,
  'chicken-tikka-saag': chickenTikkaImg,
  'chicken-sweet-potato': chickenTikkaImg,
  'souvlaki-plate': chickenTikkaImg,
  'fish-tikka-kachumber': chickenTikkaImg,
  'fish-curry-rice': salmonDinnerImg,
  'salmon-poke': salmonDinnerImg,
  'salmon-veg': salmonDinnerImg,
  'lean-steak': salmonDinnerImg,
  'turkey-meatballs': salmonDinnerImg,
  'chicken-biryani-light': chickenBiryaniImg,
  'chicken-teriyaki': chickenBiryaniImg,
  'tofu-veg-stir-fry': tofuStirFryImg,
  'tofu-scramble': tofuStirFryImg,
  'tofu-curry-naan': tofuStirFryImg,
  'chickpea-buddha-bowl': tofuStirFryImg,
  'miso-edamame': tofuStirFryImg,
  'hummus-plate': wrapsSnacksImg,
  'feta-quinoa': chickenSaladImg,
  'veg-spring-rolls': wrapsSnacksImg,
  'rice-cakes-hummus': wrapsSnacksImg,
  'nuts-dry-fruits': nutsDryFruitsImg,
  'roasted-chickpeas': nutsDryFruitsImg,
  'apple-almond-butter': nutsDryFruitsImg,
  'acai-bowl': acaiBowlImg,
  'fruit-bowl': fruitBowlImg,
  'baked-apple': fruitBowlImg,
  'dark-chocolate-berries': berryMangoSmoothiesImg,
  'chia-mango-pudding': berryMangoSmoothiesImg,
  'berry-smoothie': berrySmoothieImg,
  'green-smoothie': greenSmoothieImg,
  'strawberry-smoothie': strawberrySmoothieImg,
  'protein-smoothie': bananaShakeImg,
  'whey-shake': vanillaWheyImg,
  'plant-protein-shake': plantShakeImg,
  'sattu-protein-cooler': plantShakeImg,
  'chocolate-whey-milk': chocShakeImg,
  'mango-protein-shake': mangoShakeImg,
};

export function getFoodImage(item: Food | Meal): string {
  const id = 'id' in item ? item.id : item.food_id;
  if (id && FOOD_IMAGE_BY_ID[id]) {
    return FOOD_IMAGE_BY_ID[id];
  }
  if ('image_url' in item && item.image_url) {
    return item.image_url;
  }
  const catKey = 'category' in item ? item.category : item.image_query;
  const cat = FOOD_CATEGORIES.find(c => c.key === catKey);
  return cat?.image_url ?? indianBowlFallbackImg;
}

export interface StructuredIngredient {
  amount: number | null;
  unit: string;
  item: string;
  scalable?: boolean;
}

export interface FoodRecipeDetails {
  prepTimeMin: number;
  ingredients: string[];
  structuredIngredients?: StructuredIngredient[];
  instructions: string[];
}

function formatScaledAmount(amount: number, unit: string): string {
  const cleanUnit = unit.trim();
  if (cleanUnit === 'g' || cleanUnit === 'ml') {
    const rounded = Math.max(1, Math.round(amount));
    return `${rounded}${cleanUnit}`;
  }
  // Quarter-step rounding keeps fractions/teaspoons/cups clean
  const q = Math.round(amount * 4) / 4;
  if (q === 0.25) return cleanUnit ? `1/4 ${cleanUnit}` : '1/4';
  if (q === 0.5) return cleanUnit ? `1/2 ${cleanUnit}` : '1/2';
  if (q === 0.75) return cleanUnit ? `3/4 ${cleanUnit}` : '3/4';
  const numStr = Number.isInteger(q) ? String(q) : String(Number(q.toFixed(2)));
  return cleanUnit ? `${numStr} ${cleanUnit}` : numStr;
}

export function formatIngredientLine(ing: StructuredIngredient, portion = 1): string {
  if (ing.amount === null || ing.scalable === false) {
    return ing.unit ? `${ing.unit} ${ing.item}` : ing.item;
  }
  const scaled = ing.amount * portion;
  const qtyLabel = formatScaledAmount(scaled, ing.unit);
  return `${qtyLabel} ${ing.item}`;
}

interface StructuredRecipeEntry {
  prepTimeMin: number;
  ingredients: StructuredIngredient[];
  instructions: string[];
}

const SPECIFIC_RECIPES: Record<string, StructuredRecipeEntry> = {
  'moong-chilla': {
    prepTimeMin: 15,
    ingredients: [
      { amount: 1, unit: 'cup', item: 'soaked yellow moong dal' },
      { amount: 0.25, unit: 'cup', item: 'finely chopped onion & coriander' },
      { amount: 0.5, unit: 'tsp', item: 'cumin & turmeric' },
      { amount: 1, unit: 'tsp', item: 'cold-pressed oil' },
      { amount: 2, unit: 'tbsp', item: 'mint coriander chutney' },
    ],
    instructions: [
      'Blend soaked moong dal with fresh ginger, green chili, and water into a smooth pourable batter.',
      'Stir in finely diced onions, chopped coriander, cumin seeds, and sea salt.',
      'Ladle onto a hot seasoned skillet, drizzle lightly with oil, and crisp 2 minutes per side.',
      'Serve hot folded beside fresh mint coriander chutney and warm sambar.',
    ],
  },
  'paneer-tikka': {
    prepTimeMin: 18,
    ingredients: [
      { amount: 180, unit: 'g', item: 'low-fat malai paneer cubes' },
      { amount: 0.5, unit: 'cup', item: 'hung Greek curd marinade' },
      { amount: 1, unit: 'cup', item: 'diced red & yellow bell peppers' },
      { amount: 1, unit: 'tsp', item: 'Kashmiri chili, chaat masala & ginger-garlic' },
      { amount: 2, unit: 'tbsp', item: 'mint coriander chutney' },
    ],
    instructions: [
      'Whisk strained yogurt with ginger-garlic paste, cumin, Kashmiri chili, and lemon juice.',
      'Coat paneer cubes and bell pepper squares gently and rest 15 minutes.',
      'Char in an air-fryer or hot grill pan until smoky golden edges appear.',
      'Plate with sliced pickled red onions and chilled green mint chutney.',
    ],
  },
  'veg-thali': {
    prepTimeMin: 25,
    ingredients: [
      { amount: 1, unit: 'bowl', item: 'yellow dal tadka' },
      { amount: 2, unit: '', item: 'whole-wheat multigrain phulkas' },
      { amount: 1, unit: 'bowl', item: 'sautéed spinach greens' },
      { amount: 0.5, unit: 'cup', item: 'cucumber mint raita' },
      { amount: 1, unit: 'cup', item: 'fresh diced kachumber salad' },
    ],
    instructions: [
      'Simmer yellow moong/toor dal with turmeric and temper lightly with cumin seeds and garlic.',
      'Quickly sauté chopped greens with crushed garlic and a splash of lemon.',
      'Prepare crisp phulka rotis on a dry tawa and arrange with cool raita and fresh salad.',
    ],
  },
  'avocado-egg-toast': {
    prepTimeMin: 8,
    ingredients: [
      { amount: 1, unit: 'thick slice', item: 'seeded sourdough bread' },
      { amount: 0.5, unit: '', item: 'ripe Hass avocado' },
      { amount: 1, unit: '', item: 'pasture-raised poached egg' },
      { amount: null, unit: '', item: 'Chili flakes, cracked black pepper, lemon & sea salt', scalable: false },
    ],
    instructions: [
      'Toast thick-cut seeded sourdough until deeply golden and crisp.',
      'Mash ripe avocado with fresh lemon juice and flaky salt, then spread generously.',
      'Top with a warm soft-poached egg, chili flakes, cracked black pepper, and microgreens.',
    ],
  },
  'overnight-oats': {
    prepTimeMin: 5,
    ingredients: [
      { amount: 0.5, unit: 'cup', item: 'old-fashioned rolled oats' },
      { amount: 0.5, unit: 'cup', item: 'Greek yogurt' },
      { amount: 0.5, unit: 'cup', item: 'chilled milk' },
      { amount: 1, unit: 'tbsp', item: 'organic chia seeds' },
      { amount: 0.5, unit: 'cup', item: 'blueberries, raspberries & sliced strawberries' },
      { amount: 1, unit: 'tbsp', item: 'toasted sliced almonds' },
    ],
    instructions: [
      'Whisk rolled oats, milk, Greek yogurt, and chia seeds together in a chilled glass jar.',
      'Refrigerate overnight (or minimum 4 hours) until thick, silky, and spoonable.',
      'Layer fresh berries and crisp toasted almonds right before breakfast.',
    ],
  },
  'chicken-quinoa-bowl': {
    prepTimeMin: 18,
    ingredients: [
      { amount: 160, unit: 'g', item: 'herb-marinated chicken breast' },
      { amount: 0.75, unit: 'cup', item: 'cooked tricolor quinoa' },
      { amount: 1, unit: 'cup', item: 'baby arugula & roasted sweet potato' },
      { amount: 1, unit: 'tbsp', item: 'tahini lemon dressing with cherry tomatoes & cucumber' },
    ],
    instructions: [
      'Season chicken breast with oregano, lemon zest, and cracked pepper, then sear 5 minutes per side.',
      'Layer fluffy quinoa, charred veggies, arugula, and tomatoes in a deep ceramic bowl.',
      'Slice chicken breast over top and finish with creamy lemon tahini.',
    ],
  },
  'chicken-salad': {
    prepTimeMin: 14,
    ingredients: [
      { amount: 170, unit: 'g', item: 'grilled chicken breast strips' },
      { amount: 2, unit: 'cups', item: 'crisp romaine & baby greens' },
      { amount: 8, unit: '', item: 'Kalamata olives with cherry tomatoes & cucumber' },
      { amount: 30, unit: 'g', item: 'crumbled Greek feta & lemon oregano vinaigrette' },
    ],
    instructions: [
      'Toss crisp washed greens with cucumber, tomatoes, olives, and lemon olive-oil dressing.',
      'Slice warm grilled herb chicken across the salad and crown with crumbled feta.',
    ],
  },
  'turkey-wrap': {
    prepTimeMin: 8,
    ingredients: [
      { amount: 1, unit: 'large', item: 'whole-wheat flatbread' },
      { amount: 120, unit: 'g', item: 'sliced roasted turkey or grilled chicken' },
      { amount: 0.35, unit: '', item: 'sliced ripe avocado & crisp baby spinach' },
      { amount: 2, unit: 'tbsp', item: 'herb Greek yogurt dip & roasted red peppers' },
    ],
    instructions: [
      'Spread herb yogurt evenly across a warm whole-wheat flatbread.',
      'Layer baby spinach, turkey, avocado slices, cucumber, and roasted peppers tightly.',
      'Roll firmly, slice diagonally on the bias, and serve with yogurt dip.',
    ],
  },
  'chicken-tikka-saag': {
    prepTimeMin: 20,
    ingredients: [
      { amount: 180, unit: 'g', item: 'tandoori-spiced chicken tikka' },
      { amount: 2, unit: 'cups', item: 'blanched baby spinach puree' },
      { amount: 1, unit: 'tsp', item: 'ginger-garlic paste, cumin & garam masala' },
      { amount: 1, unit: 'tbsp', item: 'ghee / cooking oil, pickled onion & lime' },
    ],
    instructions: [
      'Grill yogurt-spiced chicken tikka pieces until lightly charred on edges.',
      'Temper ginger, garlic, and spices gently, then simmer velvety spinach puree for 5 minutes.',
      'Nestle hot charred chicken beside the saag and garnish with lime and red onions.',
    ],
  },
  'salmon-veg': {
    prepTimeMin: 20,
    ingredients: [
      { amount: 170, unit: 'g', item: 'wild salmon fillet' },
      { amount: 150, unit: 'g', item: 'roasted sweet potato wedges' },
      { amount: 1, unit: 'cup', item: 'charred broccolini florets' },
      { amount: 1, unit: 'tsp', item: 'olive oil, fresh dill & lemon wedges' },
    ],
    instructions: [
      'Roast seasoned sweet potato wedges at 210°C for 15 minutes until caramelized.',
      'Pan-sear salmon fillet skin-side down with sea salt, dill, and lemon until tender.',
      'Char broccolini in the hot pan for 3 minutes and plate cleanly.',
    ],
  },
  'tofu-veg-stir-fry': {
    prepTimeMin: 16,
    ingredients: [
      { amount: 160, unit: 'g', item: 'extra-firm cubed tofu' },
      { amount: 1, unit: 'cup', item: 'broccoli florets, bok choy & bell peppers' },
      { amount: 0.75, unit: 'cup', item: 'steamed brown rice & shelled edamame' },
      { amount: 1, unit: 'tbsp', item: 'low-sodium tamari, grated ginger & toasted sesame' },
    ],
    instructions: [
      'Press and pan-sear tofu cubes in a hot wok until golden and crisp.',
      'Flash-stir broccoli, bok choy, peppers, and edamame with ginger-tamari glaze.',
      'Serve hot over steamed brown rice topped with sesame seeds.',
    ],
  },
  'nuts-dry-fruits': {
    prepTimeMin: 2,
    ingredients: [
      { amount: 15, unit: 'g', item: 'roasted California almonds' },
      { amount: 15, unit: 'g', item: 'raw walnut halves & pistachios' },
      { amount: 2, unit: '', item: 'plump Medjool dates & dried fig' },
      { amount: 10, unit: 'g', item: 'golden raisins & spiced crispy chickpeas' },
    ],
    instructions: [
      'Portion almonds, walnuts, pistachios, and crispy chickpeas into a small snack bowl.',
      'Pair with chopped Medjool dates, figs, and golden raisins for balanced sustained energy.',
    ],
  },
  'chocolate-whey-milk': {
    prepTimeMin: 3,
    ingredients: [
      { amount: 1, unit: 'scoop', item: 'dark chocolate whey isolate (33g protein)' },
      { amount: 250, unit: 'ml', item: 'cold skimmed or oat milk' },
      { amount: 0.5, unit: '', item: 'frozen banana (optional for creaminess)' },
      { amount: 1, unit: 'tsp', item: 'dark cacao nibs & ice cubes' },
    ],
    instructions: [
      'Pour chilled milk into a high-speed blender and add chocolate whey isolate and ice.',
      'Blend 25 seconds until thick, frosty, and restaurant-velvety.',
      'Pour into a chilled glass and dust lightly with cacao nibs.',
    ],
  },
  'strawberry-smoothie': {
    prepTimeMin: 4,
    ingredients: [
      { amount: 1, unit: 'cup', item: 'sweet fresh or frozen strawberries' },
      { amount: 1, unit: 'scoop', item: 'vanilla whey isolate (22g protein)' },
      { amount: 200, unit: 'ml', item: 'chilled unsweetened almond milk' },
      { amount: 1, unit: 'tsp', item: 'chia seeds & fresh mint' },
    ],
    instructions: [
      'Combine strawberries, vanilla whey, cold almond milk, and ice in a blender.',
      'Blend on high until silky pink and frothy.',
      'Garnish with fresh sliced strawberries and a crisp mint sprig.',
    ],
  },
  'protein-smoothie': {
    prepTimeMin: 4,
    ingredients: [
      { amount: 1, unit: 'scoop', item: 'vanilla or chocolate whey (30g protein)' },
      { amount: 1, unit: '', item: 'ripe banana' },
      { amount: 1, unit: 'tbsp', item: 'natural unsweetened peanut butter' },
      { amount: 250, unit: 'ml', item: 'cold almond milk & crushed roasted peanuts' },
    ],
    instructions: [
      'Blend cold almond milk, sliced banana, peanut butter, protein powder, and ice until creamy.',
      'Pour into a rocks glass and crown with banana slices and crushed roasted peanuts.',
    ],
  },
  'berry-smoothie': {
    prepTimeMin: 4,
    ingredients: [
      { amount: 0.5, unit: 'cup', item: 'blackberries & blueberries' },
      { amount: 0.5, unit: 'cup', item: 'fresh or frozen raspberries' },
      { amount: 2, unit: 'tbsp', item: 'rolled oats & 1 tsp white chia seeds' },
      { amount: 250, unit: 'ml', item: 'cold oat milk or water' },
    ],
    instructions: [
      'Place mixed berries, oats, and chilled oat milk in a blender.',
      'Blend until deep violet and smooth, then scatter fresh berries and chia on top.',
    ],
  },
  'mango-protein-shake': {
    prepTimeMin: 4,
    ingredients: [
      { amount: 1, unit: 'cup', item: 'ripe Alphonso mango cubes' },
      { amount: 150, unit: 'g', item: 'plain strained Greek yogurt' },
      { amount: 0.5, unit: 'scoop', item: 'vanilla whey isolate' },
      { amount: 150, unit: 'ml', item: 'cold water & fresh mint' },
    ],
    instructions: [
      'Blend chilled mango cubes, thick Greek yogurt, vanilla whey, and water until velvety golden.',
      'Serve over ice topped with fresh diced mango and mint leaves.',
    ],
  },
  'green-smoothie': {
    prepTimeMin: 4,
    ingredients: [
      { amount: 40, unit: 'g', item: 'fresh baby spinach leaves' },
      { amount: 1, unit: '', item: 'crisp green apple, cored & sliced' },
      { amount: 0.25, unit: '', item: 'ripe avocado & 1/3 cucumber' },
      { amount: 250, unit: 'ml', item: 'chilled coconut water & lime juice' },
    ],
    instructions: [
      'Blend spinach, green apple, cucumber, avocado, and cold coconut water until bright emerald.',
      'Serve chilled immediately garnished with crisp green apple slices.',
    ],
  },
  'whey-shake': {
    prepTimeMin: 2,
    ingredients: [
      { amount: 1, unit: 'scoop', item: 'pure Madagascar vanilla whey isolate' },
      { amount: 300, unit: 'ml', item: 'ice-cold filtered water or oat milk' },
      { amount: null, unit: '', item: 'Pinch of sea salt & cracked ice', scalable: false },
    ],
    instructions: [
      'Shake or blend vanilla whey isolate vigorously with ice-cold liquid for 20 seconds.',
      'Pour over chilled glass immediately after training for rapid absorption.',
    ],
  },
  'plant-protein-shake': {
    prepTimeMin: 3,
    ingredients: [
      { amount: 1, unit: 'scoop', item: 'organic pea & cacao plant protein' },
      { amount: 250, unit: 'ml', item: 'unsweetened oat milk' },
      { amount: 1, unit: 'tsp', item: 'hemp hearts & raw cacao nibs' },
      { amount: null, unit: '', item: 'Ice cubes', scalable: false },
    ],
    instructions: [
      'Blend oat milk, plant protein, and ice for 30 seconds until smooth and airy.',
      'Pour into a chilled glass and finish with hemp seeds and cacao nibs.',
    ],
  },
  'egg-bhurji-roti': {
    prepTimeMin: 12,
    ingredients: [
      { amount: 3, unit: '', item: 'whole pasture eggs, whisked' },
      { amount: 2, unit: 'medium', item: 'whole-grain phulka rotis' },
      { amount: 0.5, unit: 'cup', item: 'diced red onion, tomato & green chili' },
      { amount: 1, unit: 'tsp', item: 'cold-pressed mustard oil, turmeric & coriander' },
    ],
    instructions: [
      'Sauté chopped onion, tomato, turmeric, and green chili in 1 tsp mustard oil for 3 minutes.',
      'Pour in whisked eggs and scramble gently over medium-low heat until soft and fluffy.',
      'Finish with chopped fresh coriander and serve warm with 2 multigrain rotis.',
    ],
  },
  'paneer-bhurji-bowl': {
    prepTimeMin: 12,
    ingredients: [
      { amount: 130, unit: 'g', item: 'crumbled medium-fat cottage cheese (paneer)' },
      { amount: 7, unit: 'g', item: 'ghee or cold-pressed mustard oil (~1.5 tsp)' },
      { amount: 100, unit: 'g', item: 'diced bell peppers, onions & tomatoes' },
      { amount: 1, unit: 'tsp', item: 'cumin, turmeric & crushed ginger' },
      { amount: null, unit: '', item: 'Fresh coriander & lemon wedge', scalable: false },
    ],
    instructions: [
      'Warm ghee/oil over medium heat, temper cumin seeds, and sauté ginger, onions, tomatoes, and bell peppers until tender.',
      'Fold in crumbled paneer and turmeric, tossing gently for 3 minutes without overcooking.',
      'Garnish with fresh coriander and squeeze fresh lemon juice before serving.',
    ],
  },
  'soya-tikka-saag': {
    prepTimeMin: 18,
    ingredients: [
      { amount: 65, unit: 'g', item: 'dry high-protein soya chunks, hydrated & squeezed' },
      { amount: 15, unit: 'g', item: 'cold-pressed mustard or olive oil (~1 tbsp)' },
      { amount: 200, unit: 'g', item: 'blanched baby spinach, onion & tomato puree' },
      { amount: 1, unit: 'tsp', item: 'ginger-garlic paste, cumin & garam masala' },
      { amount: null, unit: '', item: 'Fresh mint coriander chutney & lemon', scalable: false },
    ],
    instructions: [
      'Marinate hydrated soya chunks with ginger-garlic, roasted cumin, chili, and oil, then pan-char until crisp.',
      'Simmer spiced baby spinach puree gently for 5 minutes with a pinch of garam masala.',
      'Serve charred soya tikka beside emerald palak saag with fresh mint chutney.',
    ],
  },
  'rajma-quinoa-bowl': {
    prepTimeMin: 18,
    ingredients: [
      { amount: 1, unit: 'cup', item: 'cooked red kidney beans (rajma)' },
      { amount: 0.75, unit: 'cup', item: 'steamed tri-color quinoa' },
      { amount: 0.5, unit: 'cup', item: 'spiced tomato onion masala & cumin' },
      { amount: 100, unit: 'g', item: 'crisp cucumber tomato kachumber salad' },
    ],
    instructions: [
      'Simmer cooked rajma in spiced onion-tomato masala with cumin and coriander for 8 minutes.',
      'Serve warm over steamed quinoa alongside fresh cucumber-tomato kachumber.',
    ],
  },
  'fish-tikka-kachumber': {
    prepTimeMin: 16,
    ingredients: [
      { amount: 190, unit: 'g', item: 'firm white fish fillets, cubed' },
      { amount: 15, unit: 'g', item: 'cold-pressed mustard oil (~1 tbsp)' },
      { amount: 8, unit: 'g', item: 'roasted besan, ajwain, turmeric & Kashmiri chili rub' },
      { amount: 130, unit: 'g', item: 'diced cucumber, tomato & red onion kachumber' },
      { amount: null, unit: '', item: 'Fresh coriander & lime wedges', scalable: false },
    ],
    instructions: [
      'Marinate fish cubes in mustard oil, roasted besan, ginger-garlic, ajwain, turmeric, and lime juice for 10 minutes.',
      'Grill or air-fry on skewers for 6–8 minutes until lightly charred and flaky.',
      'Serve hot alongside crisp lemon kachumber salad.',
    ],
  },
  'sattu-protein-cooler': {
    prepTimeMin: 3,
    ingredients: [
      { amount: 90, unit: 'g', item: 'roasted Bengal gram flour (sattu)' },
      { amount: 350, unit: 'ml', item: 'ice-cold filtered water' },
      { amount: 0.5, unit: '', item: 'squeezed fresh lemon & crushed mint leaves' },
      { amount: 0.25, unit: 'tsp', item: 'roasted cumin powder & black salt' },
    ],
    instructions: [
      'Whisk 90g roasted sattu gradually into cold water until completely lump-free and frothy.',
      'Stir in fresh lemon juice, roasted cumin, black salt, and crushed mint over ice.',
    ],
  },
};

export function getFoodRecipeDetails(item: Food | Meal, portion?: number): FoodRecipeDetails {
  const effectivePortion =
    typeof portion === 'number' && Number.isFinite(portion) && portion > 0
      ? portion
      : 'quantity' in item && typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
      ? item.quantity
      : 1;

  const key = 'id' in item ? item.id : (item.food_id ?? '');
  if (key && SPECIFIC_RECIPES[key]) {
    const spec = SPECIFIC_RECIPES[key];
    return {
      prepTimeMin: spec.prepTimeMin,
      structuredIngredients: spec.ingredients,
      ingredients: spec.ingredients.map(ing => formatIngredientLine(ing, effectivePortion)),
      instructions: spec.instructions,
    };
  }

  const name = item.name;
  const ingredientsFromMeal = 'ingredients' in item && item.ingredients?.length ? item.ingredients : null;
  if (ingredientsFromMeal) {
    return {
      prepTimeMin: 12,
      ingredients:
        effectivePortion !== 1
          ? [`Portion scale: ${effectivePortion}× standard recipe`, ...ingredientsFromMeal]
          : ingredientsFromMeal,
      instructions: [
        `Prepare and portion ${name} according to your serving target (${effectivePortion}×).`,
        'Combine fresh ingredients cleanly and season to taste without excess oil.',
      ],
    };
  }

  const baseGrams = 'serving_grams' in item && item.serving_grams > 0 ? Math.round(item.serving_grams * effectivePortion) : null;
  const portionPrefix =
    baseGrams !== null
      ? `${baseGrams}g portion (${effectivePortion}×) — `
      : effectivePortion !== 1
      ? `${effectivePortion}× serving — `
      : '';

  const cat = 'category' in item ? item.category : item.image_query;
  if (cat === 'protein_shakes' || cat === 'fruits_smoothies') {
    const liquidMl = Math.round(250 * effectivePortion);
    return {
      prepTimeMin: 4,
      ingredients: [`${portionPrefix}${item.description}`, `${liquidMl}ml cold filtered water or unsweetened milk`, 'Ice cubes'],
      instructions: [
        `Add all ingredients for ${name} into a blender with a handful of ice.`,
        'Blend for 20–30 seconds until smooth and serve chilled immediately.',
      ],
    };
  }
  if (cat === 'healthy_snacks' || cat === 'healthy_desserts') {
    return {
      prepTimeMin: 5,
      ingredients: [`${portionPrefix}${item.description}`, 'Pinch of sea salt or cinnamon (optional)'],
      instructions: [
        `Measure a balanced portion of ${name} (${'serving_label' in item ? item.serving_label : item.serving_size ?? '1 serving'}, ${effectivePortion}×).`,
        'Plate cleanly and pair with a glass of water for steady satiety.',
      ],
    };
  }

  const oilTsp = formatScaledAmount(1 * effectivePortion, 'tsp');
  return {
    prepTimeMin: 15,
    ingredients: [`${portionPrefix}${item.description}`, 'Fresh herbs, lemon or spices to taste', `${oilTsp} cold-pressed olive or mustard oil`],
    instructions: [
      `Prep fresh produce and lean protein components for ${name}.`,
      'Cook gently over medium heat to preserve nutrients and texture.',
      'Plate warm and serve immediately.',
    ],
  };
}

export function getGoalMealTip(goal: string): string {
  switch (goal) {
    case 'fat_loss':
      return 'Prioritize high-protein, high-volume plates under 400 kcal to stay full in a deficit.';
    case 'muscle_gain':
      return 'Anchor every main meal with 30g+ complete protein and slow-digesting carbs.';
    case 'strength':
      return 'Fuel training sessions with balanced complex carbohydrates and post-lift protein shakes.';
    case 'body_recomposition':
      return 'Keep protein intake consistently high while balancing carbs around your training window.';
    default:
      return 'Combine colorful whole foods, steady hydration, and lean protein across all four meals.';
  }
}
