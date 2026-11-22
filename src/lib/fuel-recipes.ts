import type { Food } from '@/lib/food-catalog';
import type { Meal } from '@/types/database';

export interface FoodRecipeDetails {
  prepTimeMin: number;
  ingredients: string[];
  instructions: string[];
}

import indianBreakfastImg from '@/assets/images/food_indian_breakfast_1795366946874.jpg';
import avocadoOatsImg from '@/assets/images/food_avocado_oats_1795366947102.jpg';
import chickenSaladImg from '@/assets/images/food_chicken_salad_1795366947787.jpg';
import indianBowlImg from '@/assets/images/nutrition_indian_bowl_1795366134627.jpg';
import healthySpreadImg from '@/assets/images/fuel_healthy_spread_1795366134197.jpg';
import homeNutritionImg from '@/assets/images/home_nutrition_spotlight_1795368704519.jpg';
import salmonDinnerImg from '@/assets/images/food_salmon_dinner_1795366947670.jpg';
import wrapsSnacksImg from '@/assets/images/food_wraps_snacks_1795366947436.jpg';
import fruitParfaitImg from '@/assets/images/food_fruit_parfait_1795366947522.jpg';
import berryMangoImg from '@/assets/images/food_berry_mango_smoothies_1795366947148.jpg';
import chocShakeImg from '@/assets/images/food_chocolate_shake_1795366946869.jpg';

import strawberrySmoothieImg from '@/assets/images/food_strawberry_smoothie_1795370590214.jpg';
import mangoShakeImg from '@/assets/images/food_mango_shake_1795370590150.jpg';
import berrySmoothieImg from '@/assets/images/food_berry_smoothie_1795370590052.jpg';
import greenSmoothieImg from '@/assets/images/food_green_smoothie_1795370590802.jpg';
import vanillaWheyImg from '@/assets/images/food_vanilla_whey_1795370589779.jpg';
import overnightOatsImg from '@/assets/images/food_overnight_oats_1795370590058.jpg';
import avocadoToastImg from '@/assets/images/food_avocado_toast_1795370590361.jpg';
import indianThaliImg from '@/assets/images/food_indian_thali_1795370591747.jpg';
import chickenTikkaImg from '@/assets/images/food_chicken_tikka_1795370590305.jpg';
import paneerTikkaImg from '@/assets/images/food_paneer_tikka_1795370589460.jpg';
import dosaChillaImg from '@/assets/images/food_dosa_chilla_1795370592861.jpg';
import nutsDryFruitsImg from '@/assets/images/food_nuts_dryfruits_1795370590519.jpg';
import acaiBowlImg from '@/assets/images/food_acai_bowl_1795370589449.jpg';
import scrambledEggsImg from '@/assets/images/food_scrambled_eggs_1795370589499.jpg';
import bananaShakeImg from '@/assets/images/food_banana_shake_1795370663747.jpg';
import plantShakeImg from '@/assets/images/food_plant_shake_1795370664171.jpg';
import turkeyWrapImg from '@/assets/images/food_turkey_wrap_1795370664247.jpg';
import tofuStirFryImg from '@/assets/images/food_tofu_stirfry_1795370665439.jpg';
import fruitBowlImg from '@/assets/images/food_fruit_bowl_1795370665397.jpg';
import chickenBiryaniImg from '@/assets/images/food_chicken_biryani_1795370665495.jpg';

/** Per-dish bespoke image registry so distinct dishes do not repeat photos */
const SPECIFIC_IMAGES: Record<string, string> = {
  // Indian Breakfast
  idli: indianBreakfastImg,
  'plain-dosa': dosaChillaImg,
  'veg-upma': indianBowlImg,
  poha: indianThaliImg,
  'moong-chilla': dosaChillaImg,
  'paneer-bhurji-roti': paneerTikkaImg,
  'masala-oats': avocadoOatsImg,

  // International Breakfast
  'eggs-toast': scrambledEggsImg,
  'greek-parfait': fruitParfaitImg,
  'overnight-oats': overnightOatsImg,
  'avocado-egg-toast': avocadoToastImg,
  'berry-pancakes': acaiBowlImg,

  // Healthy Lunch & Bowls
  'chicken-quinoa-bowl': homeNutritionImg,
  'chicken-salad': chickenSaladImg,
  'tuna-bean-salad': healthySpreadImg,
  'turkey-wrap': turkeyWrapImg,
  'lentil-soup': indianBowlImg,

  // Indian Meals & Thalis
  'dal-rice-sabzi': indianBowlImg,
  'chana-saag-rice': tofuStirFryImg,
  'chicken-tikka-saag': chickenTikkaImg,
  'veg-thali': indianThaliImg,
  'fish-curry-rice': salmonDinnerImg,
  'paneer-tikka': paneerTikkaImg,
  'chicken-biryani-light': chickenBiryaniImg,

  // Asian
  'tofu-veg-stir-fry': tofuStirFryImg,
  'chicken-teriyaki': homeNutritionImg,
  'miso-edamame': tofuStirFryImg,
  'salmon-poke': salmonDinnerImg,
  'veg-spring-rolls': wrapsSnacksImg,

  // Mediterranean & Dinner
  'salmon-veg': salmonDinnerImg,
  'hummus-plate': wrapsSnacksImg,
  'falafel-wrap': wrapsSnacksImg,
  'souvlaki-plate': chickenTikkaImg,
  'feta-quinoa': chickenSaladImg,

  // High Protein
  'chicken-sweet-potato': homeNutritionImg,
  'egg-white-omelette': scrambledEggsImg,
  'lean-steak': salmonDinnerImg,
  'tofu-scramble': scrambledEggsImg,
  'cottage-cheese-bowl': fruitParfaitImg,

  // Vegetarian & Vegan
  'chickpea-buddha-bowl': healthySpreadImg,
  'tofu-curry-naan': paneerTikkaImg,
  'dal-tadka': indianThaliImg,
  'bean-sweet-potato-tacos': wrapsSnacksImg,

  // Non-Veg
  'fish-tacos': wrapsSnacksImg,
  'turkey-meatballs': chickenTikkaImg,
  'chicken-caesar': chickenSaladImg,

  // Healthy Snacks & Nuts
  'nuts-dry-fruits': nutsDryFruitsImg,
  'roasted-chickpeas': nutsDryFruitsImg,
  'apple-almond-butter': wrapsSnacksImg,
  'hard-boiled-eggs': scrambledEggsImg,
  'rice-cakes-hummus': avocadoToastImg,

  // Fruits, Smoothies & Protein Shakes (100% unique image per drink/bowl)
  'acai-bowl': acaiBowlImg,
  'protein-smoothie': bananaShakeImg,
  'berry-smoothie': berrySmoothieImg,
  'fruit-bowl': fruitBowlImg,
  'green-smoothie': greenSmoothieImg,
  'whey-shake': vanillaWheyImg,
  'plant-protein-shake': plantShakeImg,
  'chocolate-whey-milk': chocShakeImg,
  'strawberry-smoothie': strawberrySmoothieImg,
  'mango-protein-shake': mangoShakeImg,

  // Healthy Desserts
  'dark-chocolate-berries': berrySmoothieImg,
  'honey-yogurt-walnut': fruitParfaitImg,
  'chia-mango-pudding': berryMangoImg,
  'baked-apple': overnightOatsImg,

  // Dinner Light
  'veg-soup-toast': avocadoToastImg,
  'caesar-salad-light': chickenSaladImg,
  'veg-frittata': scrambledEggsImg,
};

export function getFoodImage(item: {
  id?: string;
  food_id?: string;
  name?: string;
  category?: string;
  image_query?: string;
  meal_type?: string;
}): string {
  const id = (item.id || item.food_id || '').toLowerCase();
  if (id && SPECIFIC_IMAGES[id]) {
    return SPECIFIC_IMAGES[id];
  }

  const name = (item.name || '').toLowerCase();
  const cat = (item.category || item.image_query || '').toLowerCase();

  if (name.includes('strawberry')) return strawberrySmoothieImg;
  if (name.includes('mango') && (name.includes('shake') || name.includes('smoothie'))) return mangoShakeImg;
  if (name.includes('banana') && (name.includes('peanut') || name.includes('smoothie') || name.includes('shake'))) return bananaShakeImg;
  if (name.includes('berry') && name.includes('smoothie')) return berrySmoothieImg;
  if (name.includes('green') && name.includes('smoothie')) return greenSmoothieImg;
  if (name.includes('chocolate') && (name.includes('whey') || name.includes('shake'))) return chocShakeImg;
  if (name.includes('plant') && name.includes('shake')) return plantShakeImg;
  if (name.includes('whey')) return vanillaWheyImg;
  if (name.includes('acai')) return acaiBowlImg;
  if (name.includes('fruit')) return fruitBowlImg;
  if (name.includes('oats') || name.includes('oatmeal')) return overnightOatsImg;
  if (name.includes('avocado') && name.includes('toast')) return avocadoToastImg;
  if (name.includes('thali')) return indianThaliImg;
  if (name.includes('biryani') || name.includes('pulao')) return chickenBiryaniImg;
  if (name.includes('paneer')) return paneerTikkaImg;
  if (name.includes('tikka') || name.includes('tandoori')) return chickenTikkaImg;
  if (name.includes('chilla') || name.includes('dosa')) return dosaChillaImg;
  if (name.includes('idli') || name.includes('upma') || name.includes('poha')) return indianBreakfastImg;
  if (name.includes('dal') || name.includes('curry') || name.includes('roti')) return indianBowlImg;
  if (name.includes('nuts') || name.includes('almond') || name.includes('walnut') || name.includes('chickpeas')) return nutsDryFruitsImg;
  if (name.includes('wrap') || name.includes('sandwich') || name.includes('taco') || name.includes('hummus')) return turkeyWrapImg;
  if (name.includes('tofu') || name.includes('stir fry') || name.includes('miso')) return tofuStirFryImg;
  if (name.includes('scrambled') || name.includes('omelette') || name.includes('frittata') || name.includes('egg')) return scrambledEggsImg;
  if (name.includes('parfait') || name.includes('yogurt') || name.includes('cottage')) return fruitParfaitImg;
  if (name.includes('salmon') || name.includes('fish') || name.includes('steak')) return salmonDinnerImg;
  if (name.includes('quinoa') || name.includes('sweet potato') || name.includes('chicken')) return homeNutritionImg;
  if (name.includes('salad') || name.includes('bowl')) return chickenSaladImg;

  if (cat === 'indian_breakfast') return indianBreakfastImg;
  if (cat === 'indian_meals') return indianBowlImg;
  if (cat === 'protein_shakes') return chocShakeImg;
  if (cat === 'fruits_smoothies') return berryMangoImg;
  if (cat === 'healthy_snacks') return nutsDryFruitsImg;

  // Slot-specific appetizing food image fallback so Breakfast, Lunch, Dinner & Snacks remain visually distinct
  if (item.meal_type === 'breakfast') return avocadoOatsImg;
  if (item.meal_type === 'lunch') return homeNutritionImg;
  if (item.meal_type === 'dinner') return salmonDinnerImg;
  if (item.meal_type === 'snack') return nutsDryFruitsImg;

  return healthySpreadImg;
}

const SPECIFIC_RECIPES: Record<string, FoodRecipeDetails> = {
  'moong-chilla': {
    prepTimeMin: 15,
    ingredients: ['1 cup soaked yellow moong dal', '1/4 cup finely chopped onion & coriander', '1/2 tsp cumin & turmeric', '1 tsp cold-pressed oil', 'Mint coriander chutney'],
    instructions: [
      'Blend soaked moong dal with fresh ginger, green chili, and water into a smooth pourable batter.',
      'Stir in finely diced onions, chopped coriander, cumin seeds, and sea salt.',
      'Ladle onto a hot seasoned skillet, drizzle lightly with oil, and crisp 2 minutes per side.',
      'Serve hot folded beside fresh mint coriander chutney and warm sambar.',
    ],
  },
  'paneer-tikka': {
    prepTimeMin: 18,
    ingredients: ['180g low-fat malai paneer cubes', '1/2 cup hung Greek curd marinade', '1 cup diced red & yellow bell peppers', '1 tsp Kashmiri chili, chaat masala & ginger-garlic', 'Mint coriander chutney'],
    instructions: [
      'Whisk strained yogurt with ginger-garlic paste, cumin, Kashmiri chili, and lemon juice.',
      'Coat paneer cubes and bell pepper squares gently and rest 15 minutes.',
      'Char in an air-fryer or hot grill pan until smoky golden edges appear.',
      'Plate with sliced pickled red onions and chilled green mint chutney.',
    ],
  },
  'veg-thali': {
    prepTimeMin: 25,
    ingredients: ['1 bowl yellow dal tadka', '2 whole-wheat multigrain phulkas', '1 bowl sautéed spinach greens', '1/2 cup cucumber mint raita', 'Fresh diced kachumber salad'],
    instructions: [
      'Simmer yellow moong/toor dal with turmeric and temper lightly with cumin seeds and garlic.',
      'Quickly sauté chopped greens with crushed garlic and a splash of lemon.',
      'Prepare crisp phulka rotis on a dry tawa and arrange with cool raita and fresh salad.',
    ],
  },
  'avocado-egg-toast': {
    prepTimeMin: 8,
    ingredients: ['1 thick slice seeded sourdough bread', '1/2 ripe Hass avocado', '1 pasture-raised poached egg', 'Chili flakes, sesame seeds, lemon & sea salt'],
    instructions: [
      'Toast thick-cut seeded sourdough until deeply golden and crisp.',
      'Mash ripe avocado with fresh lemon juice and flaky salt, then spread generously.',
      'Top with a warm soft-poached egg, chili flakes, toasted sesame, and microgreens.',
    ],
  },
  'overnight-oats': {
    prepTimeMin: 5,
    ingredients: ['1/2 cup old-fashioned rolled oats', '1/2 cup Greek yogurt & 1/2 cup milk', '1 tbsp organic chia seeds', '1/2 cup blueberries, raspberries & sliced strawberries', '1 tbsp toasted sliced almonds'],
    instructions: [
      'Whisk rolled oats, milk, Greek yogurt, and chia seeds together in a chilled glass jar.',
      'Refrigerate overnight (or minimum 4 hours) until thick, silky, and spoonable.',
      'Layer fresh berries and crisp toasted almonds right before breakfast.',
    ],
  },
  'chicken-quinoa-bowl': {
    prepTimeMin: 18,
    ingredients: ['160g herb-marinated chicken breast', '3/4 cup cooked tricolor quinoa', '1 cup baby arugula & roasted sweet potato', 'Cherry tomatoes, cucumber & 1 tbsp tahini lemon dressing'],
    instructions: [
      'Season chicken breast with oregano, lemon zest, and cracked pepper, then sear 5 minutes per side.',
      'Layer fluffy quinoa, charred veggies, arugula, and tomatoes in a deep ceramic bowl.',
      'Slice chicken breast over top and finish with creamy lemon tahini.',
    ],
  },
  'chicken-salad': {
    prepTimeMin: 14,
    ingredients: ['170g grilled chicken breast strips', '2 cups crisp romaine & baby greens', '8 Kalamata olives, cherry tomatoes & cucumber', '30g crumbled Greek feta & lemon oregano vinaigrette'],
    instructions: [
      'Toss crisp washed greens with cucumber, tomatoes, olives, and lemon olive-oil dressing.',
      'Slice warm grilled herb chicken across the salad and crown with crumbled feta.',
    ],
  },
  'turkey-wrap': {
    prepTimeMin: 8,
    ingredients: ['1 large whole-wheat flatbread', '120g sliced roasted turkey or grilled chicken', '1/3 sliced ripe avocado & crisp baby spinach', 'Roasted red bell peppers & 2 tbsp herb Greek yogurt dip'],
    instructions: [
      'Spread herb yogurt evenly across a warm whole-wheat flatbread.',
      'Layer baby spinach, turkey, avocado slices, cucumber, and roasted peppers tightly.',
      'Roll firmly, slice diagonally on the bias, and serve with yogurt dip.',
    ],
  },
  'chicken-tikka-saag': {
    prepTimeMin: 20,
    ingredients: ['180g tandoori-spiced chicken tikka', '2 cups blanched baby spinach puree', '1 tsp ginger-garlic paste, cumin & garam masala', 'Pickled red onion rings & fresh lime'],
    instructions: [
      'Grill yogurt-spiced chicken tikka pieces until lightly charred on edges.',
      'Temper ginger, garlic, and spices gently, then simmer velvety spinach puree for 5 minutes.',
      'Nestle hot charred chicken beside the saag and garnish with lime and red onions.',
    ],
  },
  'salmon-veg': {
    prepTimeMin: 20,
    ingredients: ['170g wild salmon fillet', '150g roasted sweet potato wedges', '1 cup charred broccolini florets', '1 tsp olive oil, fresh dill & lemon wedges'],
    instructions: [
      'Roast seasoned sweet potato wedges at 210°C for 15 minutes until caramelized.',
      'Pan-sear salmon fillet skin-side down with sea salt, dill, and lemon until tender.',
      'Char broccolini in the hot pan for 3 minutes and plate cleanly.',
    ],
  },
  'tofu-veg-stir-fry': {
    prepTimeMin: 16,
    ingredients: ['160g extra-firm cubed tofu', '1 cup broccoli florets, bok choy & bell peppers', '1/3 cup shelled edamame & 3/4 cup brown rice', '1 tbsp low-sodium tamari, grated ginger & toasted sesame'],
    instructions: [
      'Press and pan-sear tofu cubes in a hot wok until golden and crisp.',
      'Flash-stir broccoli, bok choy, peppers, and edamame with ginger-tamari glaze.',
      'Serve hot over steamed brown rice topped with sesame seeds.',
    ],
  },
  'nuts-dry-fruits': {
    prepTimeMin: 2,
    ingredients: ['15g roasted California almonds', '15g raw walnut halves & pistachios', '2 plump Medjool dates & 1 dried fig', '10g golden raisins & spiced crispy chickpeas'],
    instructions: [
      'Portion almonds, walnuts, pistachios, and crispy chickpeas into a small snack bowl.',
      'Pair with chopped Medjool dates, figs, and golden raisins for balanced sustained energy.',
    ],
  },
  'chocolate-whey-milk': {
    prepTimeMin: 3,
    ingredients: ['1 scoop dark chocolate whey isolate (33g protein)', '250ml cold skimmed or almond milk', '1/2 frozen banana (optional for creaminess)', '1 tsp dark cacao nibs & ice cubes'],
    instructions: [
      'Pour chilled milk into a high-speed blender and add chocolate whey isolate and ice.',
      'Blend 25 seconds until thick, frosty, and restaurant-velvety.',
      'Pour into a chilled glass and dust lightly with cacao nibs.',
    ],
  },
  'strawberry-smoothie': {
    prepTimeMin: 4,
    ingredients: ['1 cup sweet fresh or frozen strawberries', '1 scoop vanilla whey isolate (22g protein)', '200ml chilled unsweetened almond milk', '1 tsp chia seeds & fresh mint'],
    instructions: [
      'Combine strawberries, vanilla whey, cold almond milk, and ice in a blender.',
      'Blend on high until silky pink and frothy.',
      'Garnish with fresh sliced strawberries and a crisp mint sprig.',
    ],
  },
  'protein-smoothie': {
    prepTimeMin: 4,
    ingredients: ['1 scoop vanilla or chocolate whey (30g protein)', '1 ripe banana', '1 tbsp natural unsweetened peanut butter', '250ml cold almond milk & crushed roasted peanuts'],
    instructions: [
      'Blend cold almond milk, sliced banana, peanut butter, protein powder, and ice until creamy.',
      'Pour into a rocks glass and crown with banana slices and crushed roasted peanuts.',
    ],
  },
  'berry-smoothie': {
    prepTimeMin: 4,
    ingredients: ['1/2 cup blackberries & blueberries', '1/2 cup raspberries', '2 tbsp rolled oats & 1 tsp white chia seeds', '250ml cold oat milk or water'],
    instructions: [
      'Place mixed berries, oats, and chilled oat milk in a blender.',
      'Blend until deep violet and smooth, then scatter fresh berries and chia on top.',
    ],
  },
  'mango-protein-shake': {
    prepTimeMin: 4,
    ingredients: ['1 cup ripe Alphonso mango cubes', '150g plain strained Greek yogurt', '1/2 scoop vanilla whey isolate', '150ml cold water & fresh mint'],
    instructions: [
      'Blend chilled mango cubes, thick Greek yogurt, vanilla whey, and water until velvety golden.',
      'Serve over ice topped with fresh diced mango and mint leaves.',
    ],
  },
  'green-smoothie': {
    prepTimeMin: 4,
    ingredients: ['1 large handful baby spinach', '1 crisp green apple, cored & sliced', '1/4 ripe avocado & 1/3 cucumber', '250ml chilled coconut water & lime juice'],
    instructions: [
      'Blend spinach, green apple, cucumber, avocado, and cold coconut water until bright emerald.',
      'Serve chilled immediately garnished with crisp green apple slices.',
    ],
  },
  'whey-shake': {
    prepTimeMin: 2,
    ingredients: ['1 scoop pure Madagascar vanilla whey isolate', '300ml ice-cold filtered water or almond milk', 'Pinch of sea salt & cracked ice'],
    instructions: [
      'Shake or blend vanilla whey isolate vigorously with ice-cold liquid for 20 seconds.',
      'Pour over chilled glass immediately after training for rapid absorption.',
    ],
  },
  'plant-protein-shake': {
    prepTimeMin: 3,
    ingredients: ['1 scoop organic pea & cacao plant protein', '250ml unsweetened oat milk', '1 tsp hemp hearts & 1 tsp raw cacao nibs', 'Ice cubes'],
    instructions: [
      'Blend oat milk, plant protein, and ice for 30 seconds until smooth and airy.',
      'Pour into a chilled glass and finish with hemp seeds and cacao nibs.',
    ],
  },
};

export function getFoodRecipeDetails(item: Food | Meal): FoodRecipeDetails {
  const key = 'id' in item ? item.id : (item.food_id ?? '');
  if (key && SPECIFIC_RECIPES[key]) {
    return SPECIFIC_RECIPES[key];
  }

  const name = item.name;
  const ingredientsFromMeal = 'ingredients' in item && item.ingredients?.length ? item.ingredients : null;
  if (ingredientsFromMeal) {
    return {
      prepTimeMin: 12,
      ingredients: ingredientsFromMeal,
      instructions: [
        `Prepare and portion ${name} according to your serving target.`,
        'Combine fresh ingredients cleanly and season to taste without excess oil.',
      ],
    };
  }

  const cat = 'category' in item ? item.category : item.image_query;
  if (cat === 'protein_shakes' || cat === 'fruits_smoothies') {
    return {
      prepTimeMin: 4,
      ingredients: [item.description, 'Cold filtered water or unsweetened milk', 'Ice cubes'],
      instructions: [
        `Add all ingredients for ${name} into a blender with a handful of ice.`,
        'Blend for 20–30 seconds until smooth and serve chilled immediately.',
      ],
    };
  }
  if (cat === 'healthy_snacks' || cat === 'healthy_desserts') {
    return {
      prepTimeMin: 5,
      ingredients: [item.description, 'Pinch of sea salt or cinnamon (optional)'],
      instructions: [
        `Measure a balanced portion of ${name} (${'serving_label' in item ? item.serving_label : item.serving_size ?? '1 serving'}).`,
        'Plate cleanly and pair with a glass of water for steady satiety.',
      ],
    };
  }

  return {
    prepTimeMin: 15,
    ingredients: [item.description, 'Fresh herbs, lemon or spices to taste', '1 tsp cold-pressed olive or mustard oil'],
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
