import type { FoodGroupKey } from '@/types/safety';

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type FoodCategoryKey =
  | 'indian_breakfast'
  | 'international_breakfast'
  | 'healthy_lunch'
  | 'indian_meals'
  | 'asian'
  | 'mediterranean'
  | 'high_protein'
  | 'vegetarian_vegan'
  | 'non_vegetarian'
  | 'healthy_snacks'
  | 'fruits_smoothies'
  | 'protein_shakes'
  | 'healthy_desserts'
  | 'dinner_light';

export interface FoodCategory {
  key: FoodCategoryKey;
  label: string;
  image_url: string;
}

export interface Food {
  id: string;
  name: string;
  description: string;
  category: FoodCategoryKey;
  slots: MealSlot[];
  serving_grams: number;
  serving_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  food_groups: FoodGroupKey[];
  vegetarian: boolean;
  vegan: boolean;
  contains_dairy: boolean;
  contains_gluten: boolean;
  contains_nuts: boolean;
  contains_peanuts: boolean;
  contains_egg: boolean;
  contains_soy: boolean;
  contains_fish: boolean;
  contains_shellfish: boolean;
  contains_sesame: boolean;
}

import dosaChillaImg from '@/assets/images/food_dosa_chilla_1795370592861.jpg';
import avocadoToastImg from '@/assets/images/food_avocado_toast_1795370590361.jpg';
import chickenSaladImg from '@/assets/images/food_chicken_salad_1795366947787.jpg';
import indianThaliImg from '@/assets/images/food_indian_thali_1795370591747.jpg';
import tofuStirFryImg from '@/assets/images/food_tofu_stirfry_1795370665439.jpg';
import salmonDinnerImg from '@/assets/images/food_salmon_dinner_1795366947670.jpg';
import chickenTikkaImg from '@/assets/images/food_chicken_tikka_1795370590305.jpg';
import paneerTikkaImg from '@/assets/images/food_paneer_tikka_1795370589460.jpg';
import turkeyWrapImg from '@/assets/images/food_turkey_wrap_1795370664247.jpg';
import nutsDryFruitsImg from '@/assets/images/food_nuts_dryfruits_1795370590519.jpg';
import strawberrySmoothieImg from '@/assets/images/food_strawberry_smoothie_1795370590214.jpg';
import chocShakeImg from '@/assets/images/food_chocolate_shake_1795366946869.jpg';
import fruitParfaitImg from '@/assets/images/food_fruit_parfait_1795366947522.jpg';
import homeNutritionImg from '@/assets/images/home_nutrition_spotlight_1795368704519.jpg';

export const FOOD_CATEGORIES: FoodCategory[] = [
  { key: 'indian_breakfast', label: 'Indian Breakfast', image_url: dosaChillaImg },
  { key: 'international_breakfast', label: 'International Breakfast', image_url: avocadoToastImg },
  { key: 'healthy_lunch', label: 'Healthy Lunch', image_url: chickenSaladImg },
  { key: 'indian_meals', label: 'Indian Meals & Thalis', image_url: indianThaliImg },
  { key: 'asian', label: 'Asian', image_url: tofuStirFryImg },
  { key: 'mediterranean', label: 'Mediterranean', image_url: salmonDinnerImg },
  { key: 'high_protein', label: 'High Protein', image_url: chickenTikkaImg },
  { key: 'vegetarian_vegan', label: 'Vegetarian & Vegan', image_url: paneerTikkaImg },
  { key: 'non_vegetarian', label: 'Non-Vegetarian', image_url: turkeyWrapImg },
  { key: 'healthy_snacks', label: 'Healthy Snacks & Nuts', image_url: nutsDryFruitsImg },
  { key: 'fruits_smoothies', label: 'Fruits & Smoothies', image_url: strawberrySmoothieImg },
  { key: 'protein_shakes', label: 'Protein Shakes', image_url: chocShakeImg },
  { key: 'healthy_desserts', label: 'Healthy Desserts', image_url: fruitParfaitImg },
  { key: 'dinner_light', label: 'Dinner & Light Meals', image_url: homeNutritionImg },
];

// Flags: v = vegetarian, vg = vegan, d = contains dairy, g = contains gluten, n = contains nuts
type Row = [id: string, name: string, category: FoodCategoryKey, slots: MealSlot[], grams: number, servingLabel: string, kcal: number, protein: number, carbs: number, fat: number, fiber: number, flags: string, description: string];

const ROWS: Row[] = [
  ['idli', 'Idli with Sambar & Chutney', 'indian_breakfast', ['breakfast'], 150, '3 pieces', 210, 6, 42, 1, 3, 'vg', 'Soft steamed fermented rice and lentil cakes served with vegetable sambar'],
  ['plain-dosa', 'Crisp Plain Dosa', 'indian_breakfast', ['breakfast'], 160, '2 medium dosa', 280, 7, 46, 8, 2.5, 'vg', 'Golden fermented rice and lentil crepe served with mint chutney'],
  ['veg-upma', 'Vegetable Sooji Upma', 'indian_breakfast', ['breakfast'], 200, '1 bowl', 260, 7, 38, 9, 3.5, 'vg', 'Roasted semolina tempered with mustard seeds, curry leaves and garden peas'],
  ['poha', 'Kanda Poha with Roasted Peanuts', 'indian_breakfast', ['breakfast'], 200, '1 bowl', 290, 7, 46, 9, 3.5, 'vgn', 'Flattened rice tossed with turmeric, onions, green peas and crunchy peanuts'],
  ['moong-chilla', 'Moong Dal Chilla', 'indian_breakfast', ['breakfast'], 180, '2 chilla with chutney', 260, 16, 30, 8, 6, 'vg', 'Savoury golden mung bean chillas served with vibrant mint coriander chutney'],
  ['paneer-bhurji-roti', 'Paneer Bhurji with Multigrain Roti', 'indian_breakfast', ['breakfast', 'dinner'], 280, '1 plate with 2 roti', 430, 24, 40, 18, 6, 'vdg', 'Spiced scrambled cottage cheese folded with herbs and two whole-grain rotis'],
  ['masala-oats', 'Spiced Vegetable Masala Oats', 'indian_breakfast', ['breakfast'], 250, '1 bowl', 270, 12, 42, 6, 5.5, 'vg', 'Whole rolled oats simmered with diced vegetables, turmeric and roasted cumin'],
  ['eggs-toast', 'Soft Scrambled Eggs & Sourdough Toast', 'international_breakfast', ['breakfast'], 320, '1 plate', 380, 26, 28, 18, 4.5, 'v', 'Silky chive scrambled eggs plated beside two crisp slices of seeded whole-grain toast'],
  ['greek-parfait', 'Greek Yogurt Berry Parfait', 'international_breakfast', ['breakfast', 'snack'], 250, '1 bowl', 320, 22, 38, 9, 4, 'vdn', 'Strained Greek yogurt layered with blueberries, toasted granola and raw honey'],
  ['overnight-oats', 'Chia Overnight Oats with Berries', 'international_breakfast', ['breakfast'], 260, '1 jar', 340, 14, 52, 9, 9, 'vdgn', 'Rolled oats and chia seeds steeped overnight in milk with strawberries, blueberries and almonds'],
  ['avocado-egg-toast', 'Avocado Sourdough Toast with Poached Egg', 'international_breakfast', ['breakfast'], 220, '1 slice with egg', 360, 17, 30, 19, 6.5, 'v', 'Whipped Hass avocado on seeded sourdough crowned with a poached pasture egg and chili flakes'],
  ['berry-pancakes', 'Oat & Berry Protein Pancakes', 'international_breakfast', ['breakfast', 'snack'], 200, '2 pancakes', 390, 11, 62, 11, 4.5, 'vdg', 'Fluffy whole-grain pancakes studded with wild berries and light yogurt drizzle'],
  ['chicken-quinoa-bowl', 'Grilled Chicken Quinoa Power Bowl', 'healthy_lunch', ['lunch', 'dinner'], 450, '1 bowl', 520, 42, 50, 14, 7, '', 'Herb-charred chicken breast over fluffy quinoa, greens, cherry tomatoes and tahini'],
  ['chicken-salad', 'Mediterranean Grilled Chicken Salad', 'healthy_lunch', ['lunch'], 380, '1 salad', 440, 38, 18, 22, 3.5, 'd', 'Sliced grilled chicken over crisp romaine, Kalamata olives, cucumber and feta'],
  ['tuna-bean-salad', 'Tuna & White Bean Salad', 'healthy_lunch', ['lunch'], 320, '1 bowl', 390, 34, 28, 14, 7, '', 'Flaked tuna tossed with cannellini beans, heirloom tomatoes and lemon herb dressing'],
  ['turkey-wrap', 'Whole-Wheat Turkey & Chicken Veggie Wrap', 'healthy_lunch', ['lunch'], 300, '1 wrap', 420, 30, 40, 14, 6, 'dg', 'Sliced turkey and grilled chicken layered with avocado, roasted peppers and herb yogurt dip'],
  ['lentil-soup', 'Spiced Red Lentil & Vegetable Soup', 'healthy_lunch', ['lunch', 'dinner'], 400, '1 bowl with bread', 360, 18, 52, 8, 9, 'vg', 'Velvety roasted red lentil soup with carrots, thyme and sourdough toast'],
  ['dal-rice-sabzi', 'Home-Style Dal, Brown Rice & Sabzi', 'indian_meals', ['lunch', 'dinner'], 400, '1 plate', 480, 24, 72, 10, 9, 'vd', 'Tempered yellow lentil dal served with nutty brown rice and seasonal vegetable sabzi'],
  ['chana-saag-rice', 'Chickpea & Spinach Saag Bowl', 'indian_meals', ['lunch', 'dinner'], 380, '1 bowl with brown rice', 420, 22, 60, 10, 10, 'vg', 'Tender chickpeas simmered in spiced baby spinach puree with steamed brown rice'],
  ['chicken-tikka-saag', 'Tandoori Chicken Tikka & Palak Saag', 'indian_meals', ['lunch', 'dinner'], 400, '1 plate', 480, 44, 16, 24, 4.5, 'd', 'Smoky charred chicken tikka skewers alongside rich emerald spinach saag and pickled onions'],
  ['veg-thali', 'Balanced Healthy Indian Thali', 'indian_meals', ['lunch', 'dinner'], 550, '1 thali', 620, 22, 90, 18, 12, 'vdg', 'Dal tadka, sautéed greens, whole-wheat phulka rotis, cucumber raita and fresh kachumber'],
  ['fish-curry-rice', 'Coastal Fish Curry & Steamed Rice', 'indian_meals', ['lunch', 'dinner'], 400, '1 plate', 520, 36, 58, 14, 2.5, '', 'Delicate spiced coconut fish curry served hot with fluffy steamed rice'],
  ['paneer-tikka', 'Charred Paneer Tikka with Mint Chutney', 'indian_meals', ['lunch', 'dinner'], 300, '1 plate', 380, 24, 12, 26, 2.5, 'vd', 'Yogurt-marinated paneer cubes blistered with bell peppers and vibrant green mint chutney'],
  ['chicken-biryani-light', 'Handi Chicken Biryani (Light)', 'indian_meals', ['lunch', 'dinner'], 350, '1 portion', 520, 30, 62, 16, 2.5, 'dn', 'Aromatic saffron basmati layered with lean chicken, toasted almonds and cucumber raita'],
  ['tofu-veg-stir-fry', 'Sesame Ginger Tofu Vegetable Stir Fry', 'asian', ['lunch', 'dinner'], 380, '1 bowl with brown rice', 380, 26, 46, 10, 7.5, 'vgg', 'Crispy seared tofu glazed in ginger tamari with charred broccoli, bok choy and brown rice'],
  ['chicken-teriyaki', 'Chicken Teriyaki Brown Rice Bowl', 'asian', ['lunch', 'dinner'], 400, '1 bowl', 520, 38, 60, 12, 3, 'g', 'Grilled chicken thigh glazed in light teriyaki over steamed rice and crisp greens'],
  ['miso-edamame', 'Warm Miso Broth & Steamed Edamame', 'asian', ['lunch', 'snack'], 250, '1 bowl with edamame', 210, 16, 16, 8, 4.5, 'vgg', 'Savory miso soup paired with sea-salted steamed edamame pods'],
  ['salmon-poke', 'Wild Salmon Poke Bowl', 'asian', ['lunch', 'dinner'], 400, '1 bowl', 540, 36, 58, 18, 5.5, 'g', 'Sashimi-grade salmon over sushi rice with edamame, avocado and crisp cucumber'],
  ['veg-spring-rolls', 'Crispy Baked Vegetable Spring Rolls', 'asian', ['snack'], 150, '3 rolls', 240, 6, 32, 9, 3, 'vgg', 'Light baked rice-paper rolls stuffed with julienned cabbage, carrots and mushrooms'],
  ['salmon-veg', 'Herb-Crusted Grilled Salmon & Sweet Potato', 'mediterranean', ['dinner'], 420, '1 plate', 500, 40, 36, 20, 6, '', 'Pan-seared wild salmon with roasted sweet potato wedges and charred broccolini'],
  ['hummus-plate', 'Artisan Hummus & Crudité Platter', 'mediterranean', ['lunch', 'snack'], 280, '1 plate', 360, 14, 40, 17, 7.5, 'vg', 'Creamy tahini chickpea hummus drizzled with olive oil, warm pita and crisp vegetables'],
  ['falafel-wrap', 'Baked Falafel & Tahini Flatbread Wrap', 'mediterranean', ['lunch'], 320, '1 wrap', 480, 16, 58, 20, 8.5, 'vg', 'Herb-baked chickpea falafel wrapped with crisp greens, pickled turnips and tahini'],
  ['souvlaki-plate', 'Lemon Herb Chicken Souvlaki Plate', 'mediterranean', ['lunch', 'dinner'], 400, '1 plate', 470, 42, 20, 22, 3, 'd', 'Grilled oregano chicken skewers paired with village Greek salad and tzatziki'],
  ['feta-quinoa', 'Feta, Kalamata & Quinoa Salad', 'mediterranean', ['lunch'], 300, '1 bowl', 370, 13, 40, 17, 5, 'vd', 'Fluffy quinoa tossed with cucumber, Kalamata olives, lemon oregano vinaigrette and feta'],
  ['chicken-sweet-potato', 'Grilled Chicken Breast & Sweet Potato', 'high_protein', ['lunch', 'dinner'], 400, '1 plate', 470, 46, 44, 10, 6, '', 'Clean-grilled chicken breast alongside cinnamon roasted sweet potato and green beans'],
  ['egg-white-omelette', 'Spinach & Herb Egg White Omelette', 'high_protein', ['breakfast'], 200, '4 egg whites', 140, 25, 3, 3, 1.5, 'v', 'Light folded egg-white omelette with baby spinach, scallions and black pepper'],
  ['lean-steak', 'Seared Lean Sirloin Steak & Greens', 'high_protein', ['dinner'], 350, '1 plate', 420, 44, 12, 20, 3, '', 'Grass-fed lean steak seared with rosemary alongside garlicky sautéed greens'],
  ['tofu-scramble', 'Turmeric & Pepper Tofu Scramble', 'high_protein', ['breakfast', 'lunch'], 250, '1 plate', 260, 22, 12, 14, 3.5, 'vgg', 'Crumbled high-protein tofu sautéed with turmeric, sweet peppers and baby spinach'],
  ['cottage-cheese-bowl', 'Whipped Cottage Cheese & Pineapple Bowl', 'high_protein', ['snack'], 220, '1 bowl', 220, 20, 16, 9, 2, 'vdn', 'Protein-dense cottage cheese topped with golden pineapple chunks and toasted walnuts'],
  ['chickpea-buddha-bowl', 'Roasted Chickpea Buddha Bowl', 'vegetarian_vegan', ['lunch', 'dinner'], 400, '1 bowl', 480, 18, 66, 16, 11, 'vgg', 'Spiced crispy chickpeas, wild grains, avocado, greens and lemon tahini dressing'],
  ['tofu-curry-naan', 'Simmered Tofu Curry with Whole-Grain Naan', 'vegetarian_vegan', ['dinner'], 400, '1 plate', 440, 26, 46, 16, 6, 'vdg', 'Tofu cubes in rich spiced tomato gravy paired with warm whole-wheat naan'],
  ['dal-tadka', 'Cumin-Tempered Yellow Dal Tadka', 'vegetarian_vegan', ['lunch', 'dinner'], 300, '1 bowl', 230, 14, 34, 5, 7.5, 'vg', 'Slow-simmered yellow lentils finished with roasted garlic, cumin and coriander'],
  ['bean-sweet-potato-tacos', 'Black Bean & Roasted Sweet Potato Tacos', 'vegetarian_vegan', ['dinner'], 300, '2 tacos', 380, 14, 58, 9, 10.5, 'vg', 'Warm corn tortillas filled with spiced black beans, sweet potato and lime slaw'],
  ['fish-tacos', 'Charred White Fish & Lime Slaw Tacos', 'non_vegetarian', ['dinner'], 280, '2 tacos', 360, 28, 34, 12, 3.5, 'g', 'Flaky spiced white fish in warm tortillas with crunchy cabbage slaw and lime'],
  ['turkey-meatballs', 'Lean Turkey Meatballs & Zucchini Ribbons', 'non_vegetarian', ['dinner'], 350, '1 plate', 380, 40, 14, 16, 3, 'g', 'Oven-roasted herb turkey meatballs simmered in San Marzano tomato sauce over zoodles'],
  ['chicken-caesar', 'Grilled Chicken Romaine Caesar', 'non_vegetarian', ['lunch', 'dinner'], 300, '1 salad', 370, 34, 14, 20, 2.5, 'dg', 'Char-grilled chicken sliced over crisp romaine, shaved parmesan and yogurt Caesar'],
  ['nuts-dry-fruits', 'Almonds, Walnuts, Dates & Dry Fruits Mix', 'healthy_snacks', ['snack'], 55, '1 artisanal bowl', 260, 8, 22, 16, 4.5, 'vgn', 'Roasted California almonds, walnuts, pistachios, figs, dates and golden raisins'],
  ['roasted-chickpeas', 'Spiced Roasted Chickpeas & Trail Crunch', 'healthy_snacks', ['snack'], 80, '1 handful', 240, 16, 22, 11, 7, 'vgn', 'Crisp oven-roasted chickpeas tossed with smoked paprika and mixed almonds'],
  ['apple-almond-butter', 'Crisp Apple Slices & Roasted Almond Butter', 'healthy_snacks', ['snack'], 170, '1 apple with 1 tbsp', 240, 6, 30, 13, 5, 'vgn', 'Honeycrisp apple wedges served with stone-ground almond butter'],
  ['hard-boiled-eggs', 'Jammy Soft-Boiled Pasture Eggs', 'healthy_snacks', ['snack'], 100, '2 eggs', 150, 13, 1, 10, 0, 'v', 'Two 7-minute boiled eggs seasoned with flaky sea salt and cracked black pepper'],
  ['rice-cakes-hummus', 'Crisp Brown Rice Cakes & Roasted Garlic Hummus', 'healthy_snacks', ['snack'], 90, '2 cakes with hummus', 210, 6, 30, 8, 3.5, 'vg', 'Light puffed brown rice cakes generously topped with creamy hummus and paprika'],
  ['acai-bowl', 'Antioxidant Acai & Kiwi Bowl', 'fruits_smoothies', ['breakfast', 'snack'], 250, '1 bowl', 300, 6, 52, 8, 7, 'vgn', 'Organic chilled acai sorbet topped with sliced kiwi, berries, granola and coconut flakes'],
  ['protein-smoothie', 'Banana Peanut Butter Protein Shake', 'fruits_smoothies', ['snack', 'breakfast'], 350, '1 glass', 300, 30, 30, 7, 4, 'vdn', 'Creamy whey blended with ripe banana, natural peanut butter and roasted peanut crunch'],
  ['berry-smoothie', 'Triple Berry Antioxidant Smoothie', 'fruits_smoothies', ['breakfast', 'snack'], 350, '1 glass', 190, 4, 42, 2, 7.5, 'vg', 'Blackberries, blueberries and raspberries blended with chia seeds and chilled oat milk'],
  ['fruit-bowl', 'Seasonal Ruby Fruit & Mint Bowl', 'fruits_smoothies', ['snack'], 250, '1 bowl', 150, 2, 36, 1, 4.5, 'vg', 'Fresh diced watermelon, pineapple, kiwi, strawberries, pomegranate and garden mint'],
  ['green-smoothie', 'Emerald Spinach & Green Apple Smoothie', 'fruits_smoothies', ['breakfast', 'snack'], 350, '1 glass', 170, 4, 38, 1, 5, 'vg', 'Baby spinach, crisp green apple, cucumber and avocado blended smooth'],
  ['whey-shake', 'Vanilla Bean Whey Isolate Shake', 'protein_shakes', ['snack'], 330, '1 scoop with cold milk/water', 130, 25, 4, 2, 0, 'vd', 'Chilled Madagascar vanilla whey isolate shaken over ice for clean rapid recovery'],
  ['plant-protein-shake', 'Oat & Cacao Plant Protein Shake', 'protein_shakes', ['snack'], 350, '1 scoop with oat milk', 210, 24, 20, 5, 4, 'vg', 'Smooth pea-hemp cacao protein blended with creamy oat milk and cacao nibs'],
  ['chocolate-whey-milk', 'Dark Chocolate Whey Protein Shake', 'protein_shakes', ['snack', 'breakfast'], 330, '1 scoop with 250ml milk', 230, 33, 20, 4, 1, 'vd', 'Velvety Belgian dark chocolate whey blended with chilled milk and cocoa dust'],
  ['strawberry-smoothie', 'Strawberry Vanilla Protein Smoothie', 'fruits_smoothies', ['breakfast', 'snack'], 340, '1 tall glass', 210, 22, 24, 3, 4, 'vdn', 'Sweet ripe strawberries blended frothy with vanilla whey isolate and almond milk'],
  ['mango-protein-shake', 'Alphonso Mango Yogurt Protein Shake', 'protein_shakes', ['snack', 'breakfast'], 340, '1 tall glass', 240, 24, 28, 3, 2.5, 'vd', 'Golden Alphonso mango blended thick with Greek yogurt and vanilla whey'],
  ['dark-chocolate-berries', '70% Dark Chocolate & Fresh Berries', 'healthy_desserts', ['snack'], 130, '30g chocolate with berries', 180, 3, 22, 11, 5.5, 'vg', 'Artisanal dark chocolate squares paired with fresh raspberries and blueberries'],
  ['honey-yogurt-walnut', 'Greek Yogurt, Wild Honey & Walnuts', 'healthy_desserts', ['snack'], 180, '1 bowl', 230, 14, 22, 9, 1.5, 'vdn', 'Thick strained yogurt finished with toasted California walnuts and wildflower honey'],
  ['chia-mango-pudding', 'Coconut Chia & Mango Pudding', 'healthy_desserts', ['snack'], 200, '1 cup', 230, 6, 28, 11, 7.5, 'vg', 'Chia seeds soaked in light coconut milk layered with fresh Alphonso mango puree'],
  ['baked-apple', 'Warm Baked Apple with Ceylon Cinnamon', 'healthy_desserts', ['snack'], 200, '1 apple', 130, 1, 34, 0, 4.5, 'vg', 'Tender oven-baked red apple infused with warm Ceylon cinnamon and nutmeg'],
  ['veg-soup-toast', 'Clear Roasted Vegetable Broth & Toast', 'dinner_light', ['dinner'], 350, '1 bowl with toast', 230, 8, 36, 6, 4.5, 'vg', 'Aromatic vegetable broth brimming with herbs and crisp multigrain toast'],
  ['caesar-salad-light', 'Light Grilled Chicken Caesar', 'dinner_light', ['dinner'], 300, '1 salad', 370, 34, 14, 20, 2, 'dg', 'Lean grilled chicken breast tossed with baby romaine and light yogurt dressing'],
  ['veg-frittata', 'Baked Bell Pepper & Herb Frittata', 'dinner_light', ['dinner', 'breakfast'], 200, '1 slice', 260, 18, 8, 18, 2, 'vd', 'Oven-baked egg frittata loaded with sweet bell peppers, onions and fresh herbs'],
  ['egg-bhurji-roti', 'Masala Egg Bhurji & Multigrain Roti', 'indian_breakfast', ['breakfast', 'dinner'], 260, '1 plate with 2 roti', 400, 26, 30, 19, 5.5, 'g', 'Spiced scrambled masala eggs with onions, tomatoes, coriander and two whole-grain rotis'],
  ['paneer-bhurji-bowl', 'Low-Carb Spiced Paneer Bhurji Bowl', 'indian_meals', ['breakfast', 'lunch', 'dinner'], 240, '1 spiced bowl', 335, 24, 8, 23, 2.5, 'vd', 'Crumbled cottage cheese sautéed in light ghee with cumin, turmeric, peppers and fresh coriander'],
  ['soya-tikka-saag', 'Tandoori Soya Tikka & Palak Saag', 'indian_meals', ['lunch', 'dinner'], 360, '1 plate', 390, 36, 26, 16, 12.5, 'vg', 'Charred high-protein soya tikka brushed with cold-pressed oil alongside velvety emerald spinach saag'],
  ['rajma-quinoa-bowl', 'Home-Style Rajma & Quinoa Protein Bowl', 'indian_meals', ['lunch', 'dinner'], 380, '1 bowl', 460, 22, 68, 9, 12, 'vg', 'Slow-simmered red kidney bean rajma masala served over fluffy quinoa and crisp kachumber'],
  ['fish-tikka-kachumber', 'Tandoori Fish Tikka & Kachumber Salad', 'indian_meals', ['lunch', 'dinner'], 335, '6 skewers with salad', 365, 40, 10, 18, 3, '', 'Tandoori-spiced flaky fish skewers brushed with mustard oil and crisp cucumber tomato kachumber'],
  ['sattu-protein-cooler', 'Roasted Sattu & Mint Protein Cooler', 'protein_shakes', ['snack', 'breakfast'], 440, '1 tall glass (90g sattu)', 345, 20, 55, 5, 10, 'vg', 'Chilled roasted Bengal gram sattu whisked with fresh mint, roasted cumin and lemon'],
];

function parseFlags(flags: string, id: string, name: string, description: string, category: FoodCategoryKey) {
  const vegan = flags.includes('vg');
  const text = `${id} ${name} ${description}`.toLowerCase();
  const contains_peanuts = text.includes('peanut');
  const contains_egg =
    text.includes('egg') ||
    text.includes('frittata') ||
    text.includes('omelette') ||
    id === 'berry-pancakes';
  const contains_soy =
    text.includes('tofu') ||
    text.includes('soya') ||
    /\bsoy\b/.test(text) ||
    text.includes('edamame') ||
    text.includes('miso') ||
    text.includes('tamari') ||
    id === 'salmon-poke' ||
    id === 'chicken-teriyaki';
  const contains_fish =
    text.includes('salmon') ||
    text.includes('tuna') ||
    text.includes('fish');
  const contains_shellfish =
    text.includes('shrimp') ||
    text.includes('prawn') ||
    text.includes('crab') ||
    text.includes('shellfish');
  const contains_sesame =
    text.includes('tahini') ||
    text.includes('sesame') ||
    text.includes('hummus') ||
    id === 'falafel-wrap';

  const nonVeganFlags = flags.replace(/vg/g, '');
  const contains_dairy =
    flags.includes('d') ||
    /\b(yogurt|curd|paneer|feta|parmesan|whey|raita|tzatziki|cottage cheese|ghee)\b/.test(text) ||
    (text.includes('milk') &&
      !text.includes('almond milk') &&
      !text.includes('oat milk') &&
      !text.includes('coconut milk') &&
      !text.includes('soy milk'));
  const contains_gluten =
    nonVeganFlags.includes('g') ||
    /\b(sooji|semolina|sourdough|bread|pita|flatbread|naan|roti|granola|wheat)\b/.test(text) ||
    /\btoast\b/.test(text) ||
    (/\bpancakes?\b/.test(text) && id !== 'moong-chilla');

  return {
    vegetarian: vegan || nonVeganFlags.includes('v'),
    vegan,
    contains_dairy,
    contains_gluten,
    contains_nuts: flags.includes('n'),
    contains_peanuts,
    contains_egg,
    contains_soy,
    contains_fish,
    contains_shellfish,
    contains_sesame,
    category,
  };
}

function deriveFoodGroups(
  id: string,
  name: string,
  description: string,
  protein_g: number,
  flagsMeta: ReturnType<typeof parseFlags>,
): FoodGroupKey[] {
  const text = `${id} ${name} ${description}`.toLowerCase();
  const groups = new Set<FoodGroupKey>();

  if (
    /rice|roti|dosa|idli|upma|poha|oats|oat|toast|sourdough|wrap|quinoa|tortilla|naan|pancake|granola|bread|biryani|sweet potato/.test(
      text,
    )
  ) {
    groups.add('cereals_millets');
  }
  if (
    /dal|lentil|chickpea|chana|moong|bean|tofu|soya|sattu|edamame|chicken|turkey|fish|salmon|tuna|egg|steak|whey|protein/.test(
      text,
    ) ||
    protein_g >= 18
  ) {
    groups.add('pulses_legumes_protein');
  }
  if (
    /spinach|saag|palak|broccoli|broccolini|vegetable|veg|peas|tomato|cucumber|romaine|kale|pepper|carrot|onion|zucchini|zoodle|salad|greens|cabbage|slaw|bok choy/.test(
      text,
    )
  ) {
    groups.add('vegetables');
  }
  if (
    /berry|berries|blueberry|strawberry|raspberry|mango|apple|kiwi|banana|pineapple|pomegranate|watermelon|fruit|acai|dates|figs|raisins/.test(
      text,
    )
  ) {
    groups.add('fruits');
  }
  if (flagsMeta.contains_dairy || text.includes('paneer') || text.includes('yogurt') || text.includes('milk') || text.includes('cottage cheese')) {
    groups.add('dairy_or_fortified_alt');
  }
  if (
    flagsMeta.contains_nuts ||
    flagsMeta.contains_peanuts ||
    flagsMeta.contains_sesame ||
    /almond|walnut|pistachio|chia|avocado|olive|tahini|peanut/.test(text)
  ) {
    groups.add('nuts_seeds_healthy_fats');
  }

  return Array.from(groups);
}

export const FOODS: Food[] = ROWS.map(([id, name, category, slots, grams, servingLabel, kcal, protein, carbs, fat, fiber, flags, description]) => {
  const parsed = parseFlags(flags, id, name, description, category);
  const foodGroups = deriveFoodGroups(id, name, description, protein, parsed);
  return {
    id,
    name,
    description,
    category,
    slots,
    serving_grams: grams,
    serving_label: servingLabel,
    calories: kcal,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    fiber_g: fiber,
    food_groups: foodGroups,
    vegetarian: parsed.vegetarian,
    vegan: parsed.vegan,
    contains_dairy: parsed.contains_dairy,
    contains_gluten: parsed.contains_gluten,
    contains_nuts: parsed.contains_nuts,
    contains_peanuts: parsed.contains_peanuts,
    contains_egg: parsed.contains_egg,
    contains_soy: parsed.contains_soy,
    contains_fish: parsed.contains_fish,
    contains_shellfish: parsed.contains_shellfish,
    contains_sesame: parsed.contains_sesame,
  };
});

export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(FOODS.map(f => [f.id, f]));

/** Curated showcase IDs for "Explore All" so every card has a unique category + unique dish photograph */
export const FEATURED_DISCOVERY_IDS: string[] = [
  'moong-chilla',
  'paneer-tikka',
  'chicken-tikka-saag',
  'chicken-quinoa-bowl',
  'avocado-egg-toast',
  'overnight-oats',
  'veg-thali',
  'chicken-salad',
  'turkey-wrap',
  'nuts-dry-fruits',
  'salmon-veg',
  'tofu-veg-stir-fry',
];
