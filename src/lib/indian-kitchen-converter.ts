export type KitchenConverterGoal = 'fat_loss' | 'muscle_gain';

export interface KitchenIngredientEntry {
  id: string;
  displayName: string;
  canonicalUnit: 'piece' | 'gram' | 'ml' | 'katori' | 'tbsp' | 'scoop';
  defaultQty: number;
  defaultServingLabel: string;
  gramsPerUnit: number;
  // Macros per 1 unit (if piece/katori/tbsp/scoop) or per 100g / 100ml (if gram/ml)
  perUnit?: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    calories: number;
  };
  per100?: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    calories: number;
  };
  aliases: string[];
  category: 'protein' | 'carb' | 'dal' | 'dairy' | 'fat' | 'produce';
}

export interface ConvertedIngredientItem {
  id: string;
  rawInput: string;
  name: string;
  servingLabel: string;
  proteinG: number;
  carbsG: number;
  fatG: number;
  calories: number;
  recognized: boolean;
  category: KitchenIngredientEntry['category'];
}

export interface IndianKitchenConversionResult {
  goal: KitchenConverterGoal;
  items: ConvertedIngredientItem[];
  totals: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    calories: number;
  };
  proteinCaloriePct: number;
  goalHeadline: string;
  goalActionTips: string[];
}

const KITCHEN_DB: KitchenIngredientEntry[] = [
  {
    id: 'egg_white',
    displayName: 'Egg Whites',
    canonicalUnit: 'piece',
    defaultQty: 4,
    defaultServingLabel: '1 egg white (~33g)',
    gramsPerUnit: 33,
    perUnit: { proteinG: 3.6, carbsG: 0.2, fatG: 0.1, calories: 17 },
    per100: { proteinG: 10.9, carbsG: 0.7, fatG: 0.2, calories: 52 },
    aliases: ['egg white', 'egg whites', 'safed anda'],
    category: 'protein',
  },
  {
    id: 'egg_whole',
    displayName: 'Whole Eggs',
    canonicalUnit: 'piece',
    defaultQty: 2,
    defaultServingLabel: '1 large egg (~50g)',
    gramsPerUnit: 50,
    perUnit: { proteinG: 6.3, carbsG: 0.5, fatG: 5.0, calories: 72 },
    per100: { proteinG: 12.6, carbsG: 1.0, fatG: 10.0, calories: 144 },
    aliases: ['egg', 'eggs', 'anda', 'ande', 'boiled egg', 'boiled eggs', 'omelette', 'scrambled eggs'],
    category: 'protein',
  },
  {
    id: 'paneer_low_fat',
    displayName: 'Low-Fat Paneer',
    canonicalUnit: 'gram',
    defaultQty: 100,
    defaultServingLabel: '100g',
    gramsPerUnit: 100,
    per100: { proteinG: 20.0, carbsG: 3.0, fatG: 10.0, calories: 185 },
    aliases: ['low fat paneer', 'low-fat paneer', 'skim paneer'],
    category: 'protein',
  },
  {
    id: 'paneer',
    displayName: 'Paneer (Cottage Cheese)',
    canonicalUnit: 'gram',
    defaultQty: 100,
    defaultServingLabel: '100g',
    gramsPerUnit: 100,
    per100: { proteinG: 18.3, carbsG: 2.0, fatG: 20.8, calories: 268 },
    aliases: ['paneer', 'cottage cheese', 'paneer bhurji', 'paneer cubes'],
    category: 'protein',
  },
  {
    id: 'tofu',
    displayName: 'Firm Tofu',
    canonicalUnit: 'gram',
    defaultQty: 100,
    defaultServingLabel: '100g',
    gramsPerUnit: 100,
    per100: { proteinG: 15.0, carbsG: 2.5, fatG: 8.5, calories: 145 },
    aliases: ['tofu', 'soy paneer'],
    category: 'protein',
  },
  {
    id: 'soya_chunks',
    displayName: 'Soya Chunks (Dry Weight)',
    canonicalUnit: 'gram',
    defaultQty: 50,
    defaultServingLabel: '50g dry',
    gramsPerUnit: 50,
    per100: { proteinG: 52.0, carbsG: 33.0, fatG: 0.5, calories: 345 },
    aliases: ['soya', 'soya chunks', 'soy chunks', 'nutrela', 'soya granules'],
    category: 'protein',
  },
  {
    id: 'chicken_breast',
    displayName: 'Chicken Breast (Cooked/Grilled)',
    canonicalUnit: 'gram',
    defaultQty: 150,
    defaultServingLabel: '150g',
    gramsPerUnit: 150,
    per100: { proteinG: 31.0, carbsG: 0.0, fatG: 3.6, calories: 165 },
    aliases: ['chicken breast', 'grilled chicken', 'tandoori chicken', 'chicken'],
    category: 'protein',
  },
  {
    id: 'fish',
    displayName: 'Fish Fillet (Rohu / Surmai / Salmon)',
    canonicalUnit: 'gram',
    defaultQty: 150,
    defaultServingLabel: '150g',
    gramsPerUnit: 150,
    per100: { proteinG: 21.0, carbsG: 0.0, fatG: 4.5, calories: 128 },
    aliases: ['fish', 'rohu', 'surmai', 'pomfret', 'salmon', 'machli'],
    category: 'protein',
  },
  {
    id: 'whey_protein',
    displayName: 'Whey Protein Isolate/Concentrate',
    canonicalUnit: 'scoop',
    defaultQty: 1,
    defaultServingLabel: '1 scoop (~30g)',
    gramsPerUnit: 30,
    perUnit: { proteinG: 24.0, carbsG: 2.5, fatG: 1.5, calories: 120 },
    per100: { proteinG: 80.0, carbsG: 8.0, fatG: 5.0, calories: 400 },
    aliases: ['whey', 'whey protein', 'protein powder', 'protein shake'],
    category: 'protein',
  },
  {
    id: 'roti',
    displayName: 'Whole Wheat Roti / Phulka',
    canonicalUnit: 'piece',
    defaultQty: 2,
    defaultServingLabel: '1 medium roti (~35g)',
    gramsPerUnit: 35,
    perUnit: { proteinG: 3.0, carbsG: 16.5, fatG: 0.7, calories: 85 },
    per100: { proteinG: 8.5, carbsG: 47.0, fatG: 2.0, calories: 242 },
    aliases: ['roti', 'rotis', 'chapati', 'chapatis', 'phulka', 'phulkas', 'wheat roti'],
    category: 'carb',
  },
  {
    id: 'bhakri',
    displayName: 'Jowar / Bajra Bhakri',
    canonicalUnit: 'piece',
    defaultQty: 1,
    defaultServingLabel: '1 bhakri (~55g)',
    gramsPerUnit: 55,
    perUnit: { proteinG: 4.2, carbsG: 24.0, fatG: 1.2, calories: 124 },
    per100: { proteinG: 7.6, carbsG: 43.5, fatG: 2.2, calories: 225 },
    aliases: ['bhakri', 'jowar roti', 'bajra roti', 'ragi roti'],
    category: 'carb',
  },
  {
    id: 'paratha',
    displayName: 'Wheat Paratha (Lightly Ghee-Brushed)',
    canonicalUnit: 'piece',
    defaultQty: 1,
    defaultServingLabel: '1 paratha (~70g)',
    gramsPerUnit: 70,
    perUnit: { proteinG: 4.8, carbsG: 26.0, fatG: 8.5, calories: 200 },
    per100: { proteinG: 6.8, carbsG: 37.0, fatG: 12.0, calories: 285 },
    aliases: ['paratha', 'parathas', 'aloo paratha', 'gobhi paratha', 'paneer paratha'],
    category: 'carb',
  },
  {
    id: 'cooked_rice',
    displayName: 'Cooked Rice (Steamed)',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 katori / bowl (~150g)',
    gramsPerUnit: 150,
    perUnit: { proteinG: 4.0, carbsG: 42.0, fatG: 0.5, calories: 192 },
    per100: { proteinG: 2.7, carbsG: 28.0, fatG: 0.3, calories: 128 },
    aliases: ['rice', 'chawal', 'brown rice', 'white rice', 'basmati rice', 'jeera rice'],
    category: 'carb',
  },
  {
    id: 'poha',
    displayName: 'Kanda Poha (Flattened Rice)',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 bowl (~160g cooked)',
    gramsPerUnit: 160,
    perUnit: { proteinG: 4.5, carbsG: 40.0, fatG: 6.5, calories: 238 },
    per100: { proteinG: 2.8, carbsG: 25.0, fatG: 4.0, calories: 149 },
    aliases: ['poha', 'kanda poha'],
    category: 'carb',
  },
  {
    id: 'oats',
    displayName: 'Rolled Oats (Dry)',
    canonicalUnit: 'gram',
    defaultQty: 50,
    defaultServingLabel: '50g',
    gramsPerUnit: 50,
    per100: { proteinG: 13.5, carbsG: 66.0, fatG: 7.0, calories: 380 },
    aliases: ['oats', 'oatmeal', 'masala oats'],
    category: 'carb',
  },
  {
    id: 'idli',
    displayName: 'Steamed Idli',
    canonicalUnit: 'piece',
    defaultQty: 3,
    defaultServingLabel: '1 idli (~45g)',
    gramsPerUnit: 45,
    perUnit: { proteinG: 2.0, carbsG: 12.5, fatG: 0.4, calories: 62 },
    per100: { proteinG: 4.4, carbsG: 27.8, fatG: 0.9, calories: 138 },
    aliases: ['idli', 'idlis'],
    category: 'carb',
  },
  {
    id: 'dosa',
    displayName: 'Plain Dosa',
    canonicalUnit: 'piece',
    defaultQty: 1,
    defaultServingLabel: '1 dosa (~90g)',
    gramsPerUnit: 90,
    perUnit: { proteinG: 3.8, carbsG: 27.0, fatG: 4.2, calories: 162 },
    per100: { proteinG: 4.2, carbsG: 30.0, fatG: 4.7, calories: 180 },
    aliases: ['dosa', 'dosas', 'plain dosa', 'pesarattu'],
    category: 'carb',
  },
  {
    id: 'moong_chilla',
    displayName: 'Moong Dal Chilla',
    canonicalUnit: 'piece',
    defaultQty: 2,
    defaultServingLabel: '1 chilla (~70g)',
    gramsPerUnit: 70,
    perUnit: { proteinG: 6.8, carbsG: 15.0, fatG: 3.5, calories: 118 },
    per100: { proteinG: 9.7, carbsG: 21.4, fatG: 5.0, calories: 168 },
    aliases: ['chilla', 'moong dal chilla', 'moong chilla', 'besan chilla'],
    category: 'protein',
  },
  {
    id: 'bread',
    displayName: 'Whole Wheat Bread Slice',
    canonicalUnit: 'piece',
    defaultQty: 2,
    defaultServingLabel: '1 slice (~30g)',
    gramsPerUnit: 30,
    perUnit: { proteinG: 2.6, carbsG: 13.5, fatG: 1.0, calories: 74 },
    per100: { proteinG: 8.7, carbsG: 45.0, fatG: 3.3, calories: 246 },
    aliases: ['bread', 'brown bread', 'multigrain bread', 'toast', 'slice'],
    category: 'carb',
  },
  {
    id: 'dal_cooked',
    displayName: 'Yellow Dal (Cooked Toor/Moong)',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 katori (~150g)',
    gramsPerUnit: 150,
    perUnit: { proteinG: 8.5, carbsG: 22.0, fatG: 3.2, calories: 150 },
    per100: { proteinG: 5.7, carbsG: 14.6, fatG: 2.1, calories: 100 },
    aliases: ['dal', 'daal', 'dal tadka', 'toor dal', 'moong dal', 'masoor dal', 'sambar', 'lentils'],
    category: 'dal',
  },
  {
    id: 'rajma_chole',
    displayName: 'Rajma / Chole (Cooked Bowl)',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 katori (~160g)',
    gramsPerUnit: 160,
    perUnit: { proteinG: 10.2, carbsG: 28.0, fatG: 4.0, calories: 188 },
    per100: { proteinG: 6.4, carbsG: 17.5, fatG: 2.5, calories: 118 },
    aliases: ['rajma', 'chole', 'chana', 'chickpeas', 'kala chana', 'chana masala'],
    category: 'dal',
  },
  {
    id: 'sprouts',
    displayName: 'Moong Sprouts (Bowl)',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 bowl (~100g)',
    gramsPerUnit: 100,
    perUnit: { proteinG: 7.5, carbsG: 14.0, fatG: 0.6, calories: 92 },
    per100: { proteinG: 7.5, carbsG: 14.0, fatG: 0.6, calories: 92 },
    aliases: ['sprouts', 'moong sprouts', 'matki'],
    category: 'dal',
  },
  {
    id: 'curd',
    displayName: 'Home Curd / Dahi',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 katori (~150g)',
    gramsPerUnit: 150,
    perUnit: { proteinG: 5.2, carbsG: 7.0, fatG: 6.0, calories: 102 },
    per100: { proteinG: 3.5, carbsG: 4.7, fatG: 4.0, calories: 68 },
    aliases: ['curd', 'dahi', 'yogurt', 'raita', 'hung curd', 'greek yogurt'],
    category: 'dairy',
  },
  {
    id: 'buttermilk',
    displayName: 'Buttermilk / Chaas',
    canonicalUnit: 'ml',
    defaultQty: 250,
    defaultServingLabel: '1 glass (250ml)',
    gramsPerUnit: 250,
    per100: { proteinG: 1.5, carbsG: 2.2, fatG: 0.6, calories: 20 },
    aliases: ['buttermilk', 'chaas', 'mattha'],
    category: 'dairy',
  },
  {
    id: 'milk',
    displayName: 'Toned Milk',
    canonicalUnit: 'ml',
    defaultQty: 250,
    defaultServingLabel: '1 glass (250ml)',
    gramsPerUnit: 250,
    per100: { proteinG: 3.2, carbsG: 4.8, fatG: 3.0, calories: 59 },
    aliases: ['milk', 'doodh', 'toned milk', 'skim milk'],
    category: 'dairy',
  },
  {
    id: 'sabzi',
    displayName: 'Home Veg Sabzi (Lightly Tempered)',
    canonicalUnit: 'katori',
    defaultQty: 1,
    defaultServingLabel: '1 katori (~130g)',
    gramsPerUnit: 130,
    perUnit: { proteinG: 3.2, carbsG: 11.0, fatG: 5.5, calories: 106 },
    per100: { proteinG: 2.5, carbsG: 8.5, fatG: 4.2, calories: 82 },
    aliases: ['sabzi', 'subzi', 'bhindi', 'palak', 'spinach', 'mix veg', 'vegetables', 'veggies', 'salad', 'broccoli'],
    category: 'produce',
  },
  {
    id: 'potato',
    displayName: 'Boiled Potato / Sweet Potato',
    canonicalUnit: 'gram',
    defaultQty: 150,
    defaultServingLabel: '150g',
    gramsPerUnit: 150,
    per100: { proteinG: 2.0, carbsG: 20.0, fatG: 0.1, calories: 88 },
    aliases: ['potato', 'potatoes', 'aloo', 'sweet potato', 'shakarkandi'],
    category: 'carb',
  },
  {
    id: 'banana',
    displayName: 'Banana (Medium)',
    canonicalUnit: 'piece',
    defaultQty: 1,
    defaultServingLabel: '1 medium (~110g)',
    gramsPerUnit: 110,
    perUnit: { proteinG: 1.2, carbsG: 25.0, fatG: 0.3, calories: 105 },
    per100: { proteinG: 1.1, carbsG: 22.8, fatG: 0.3, calories: 95 },
    aliases: ['banana', 'bananas', 'kela'],
    category: 'produce',
  },
  {
    id: 'peanut_butter',
    displayName: 'Peanut Butter',
    canonicalUnit: 'tbsp',
    defaultQty: 1,
    defaultServingLabel: '1 tbsp (~16g)',
    gramsPerUnit: 16,
    perUnit: { proteinG: 4.0, carbsG: 3.2, fatG: 8.0, calories: 96 },
    per100: { proteinG: 25.0, carbsG: 20.0, fatG: 50.0, calories: 598 },
    aliases: ['peanut butter', 'peanuts', 'moongfali'],
    category: 'fat',
  },
  {
    id: 'almonds',
    displayName: 'Almonds / Walnuts',
    canonicalUnit: 'piece',
    defaultQty: 10,
    defaultServingLabel: '1 almond (~1.2g)',
    gramsPerUnit: 1.2,
    perUnit: { proteinG: 0.25, carbsG: 0.25, fatG: 0.6, calories: 7 },
    per100: { proteinG: 21.0, carbsG: 21.0, fatG: 50.0, calories: 579 },
    aliases: ['almond', 'almonds', 'badam', 'walnut', 'walnuts', 'akhrot', 'nuts'],
    category: 'fat',
  },
  {
    id: 'ghee_oil',
    displayName: 'Desi Ghee / Cooking Oil',
    canonicalUnit: 'tbsp',
    defaultQty: 1,
    defaultServingLabel: '1 tsp (~5g)',
    gramsPerUnit: 5,
    perUnit: { proteinG: 0.0, carbsG: 0.0, fatG: 5.0, calories: 45 },
    per100: { proteinG: 0.0, carbsG: 0.0, fatG: 100.0, calories: 900 },
    aliases: ['ghee', 'oil', 'butter', 'olive oil', 'coconut oil'],
    category: 'fat',
  },
];

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function findMatchingIngredient(phrase: string): KitchenIngredientEntry | null {
  const lower = phrase.toLowerCase();
  let best: { entry: KitchenIngredientEntry; score: number } | null = null;
  for (const entry of KITCHEN_DB) {
    for (const alias of entry.aliases) {
      if (lower.includes(alias)) {
        const score = alias.length + (lower === alias ? 50 : 0);
        if (!best || score > best.score) {
          best = { entry, score };
        }
      }
    }
  }
  return best?.entry ?? null;
}

function parseSingleChunk(chunk: string, idx: number): ConvertedIngredientItem | null {
  const trimmed = chunk.trim();
  if (!trimmed) return null;

  // Extract optional leading quantity + unit: e.g., "100g paneer", "3 eggs", "2.5 cups rice", "1 katori dal"
  const match = trimmed.match(
    /^(\d+(?:\.\d+)?)\s*(kg|grams|gram|gm|g|ml|l|liters|liter|katoris|katori|bowls|bowl|cups|cup|scoops|scoop|tbsp|tsp|glasses|glass|slices|slice|pieces|piece|pcs|pc)?\s*(.+)$/i,
  );

  const qtyRaw = match ? Number(match[1]) : null;
  const unitRaw = match?.[2]?.toLowerCase() ?? null;
  const namePart = (match ? match[3] : trimmed).trim();

  const entry = findMatchingIngredient(namePart || trimmed);
  if (!entry) {
    const fallbackQty = qtyRaw && Number.isFinite(qtyRaw) ? qtyRaw : 1;
    const label = unitRaw ? `${fallbackQty}${unitRaw}` : `${fallbackQty} serving`;
    return {
      id: `custom-${idx}`,
      rawInput: trimmed,
      name: namePart.replace(/\b\w/g, c => c.toUpperCase()) || trimmed,
      servingLabel: label,
      proteinG: round1(4 * fallbackQty),
      carbsG: round1(16 * fallbackQty),
      fatG: round1(3.5 * fallbackQty),
      calories: Math.round(112 * fallbackQty),
      recognized: false,
      category: 'produce',
    };
  }

  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let calories = 0;
  let servingLabel = entry.defaultServingLabel;

  const isWeightOrVolUnit =
    unitRaw === 'g' ||
    unitRaw === 'gm' ||
    unitRaw === 'gram' ||
    unitRaw === 'grams' ||
    unitRaw === 'kg' ||
    unitRaw === 'ml' ||
    unitRaw === 'l' ||
    unitRaw === 'liter' ||
    unitRaw === 'liters';

  if (qtyRaw !== null && Number.isFinite(qtyRaw) && qtyRaw > 0) {
    if (isWeightOrVolUnit && entry.per100) {
      const mult = unitRaw === 'kg' || unitRaw === 'l' || unitRaw === 'liter' || unitRaw === 'liters' ? 1000 : 1;
      const totalGramsOrMl = qtyRaw * mult;
      const ratio = totalGramsOrMl / 100;
      proteinG = entry.per100.proteinG * ratio;
      carbsG = entry.per100.carbsG * ratio;
      fatG = entry.per100.fatG * ratio;
      calories = entry.per100.calories * ratio;
      const uDisplay = unitRaw === 'ml' || unitRaw === 'l' || unitRaw === 'liter' || unitRaw === 'liters' ? 'ml' : 'g';
      servingLabel = `${Math.round(totalGramsOrMl)}${uDisplay}`;
    } else if ((unitRaw === 'tbsp' || unitRaw === 'tsp') && entry.id === 'ghee_oil') {
      const spoons = unitRaw === 'tbsp' ? qtyRaw * 3 : qtyRaw; // 1 tsp = 5g base
      proteinG = (entry.perUnit?.proteinG ?? 0) * spoons;
      carbsG = (entry.perUnit?.carbsG ?? 0) * spoons;
      fatG = (entry.perUnit?.fatG ?? 5) * spoons;
      calories = (entry.perUnit?.calories ?? 45) * spoons;
      servingLabel = `${qtyRaw} ${unitRaw} (~${Math.round(spoons * 5)}g)`;
    } else if (unitRaw === 'cup' || unitRaw === 'cups') {
      const cupFactor = qtyRaw * 1.3; // 1 cup ~1.3 standard katoris
      const base = entry.perUnit ?? {
        proteinG: ((entry.per100?.proteinG ?? 0) * entry.gramsPerUnit) / 100,
        carbsG: ((entry.per100?.carbsG ?? 0) * entry.gramsPerUnit) / 100,
        fatG: ((entry.per100?.fatG ?? 0) * entry.gramsPerUnit) / 100,
        calories: ((entry.per100?.calories ?? 0) * entry.gramsPerUnit) / 100,
      };
      proteinG = base.proteinG * cupFactor;
      carbsG = base.carbsG * cupFactor;
      fatG = base.fatG * cupFactor;
      calories = base.calories * cupFactor;
      servingLabel = `${qtyRaw} ${qtyRaw === 1 ? 'cup' : 'cups'}`;
    } else if (entry.canonicalUnit === 'gram' || entry.canonicalUnit === 'ml') {
      // User gave a count without "g", treat as servings of defaultQty
      const totalAmt = qtyRaw * entry.defaultQty;
      const ratio = totalAmt / 100;
      proteinG = (entry.per100?.proteinG ?? 0) * ratio;
      carbsG = (entry.per100?.carbsG ?? 0) * ratio;
      fatG = (entry.per100?.fatG ?? 0) * ratio;
      calories = (entry.per100?.calories ?? 0) * ratio;
      const unitTxt = entry.canonicalUnit === 'ml' ? 'ml' : 'g';
      servingLabel = `${qtyRaw} ${unitRaw ?? 'serving'} (~${Math.round(totalAmt)}${unitTxt})`;
    } else {
      const base = entry.perUnit ?? {
        proteinG: ((entry.per100?.proteinG ?? 0) * entry.gramsPerUnit) / 100,
        carbsG: ((entry.per100?.carbsG ?? 0) * entry.gramsPerUnit) / 100,
        fatG: ((entry.per100?.fatG ?? 0) * entry.gramsPerUnit) / 100,
        calories: ((entry.per100?.calories ?? 0) * entry.gramsPerUnit) / 100,
      };
      proteinG = base.proteinG * qtyRaw;
      carbsG = base.carbsG * qtyRaw;
      fatG = base.fatG * qtyRaw;
      calories = base.calories * qtyRaw;
      servingLabel = unitRaw
        ? `${qtyRaw} ${unitRaw}`
        : `${qtyRaw} × ${entry.defaultServingLabel.replace(/^\d+(?:\.\d+)?\s*/, '')}`;
    }
  } else {
    // No explicit number provided -> use sensible household serving
    const q = entry.canonicalUnit === 'gram' || entry.canonicalUnit === 'ml' ? 1 : entry.defaultQty;
    if (entry.perUnit && entry.canonicalUnit !== 'gram' && entry.canonicalUnit !== 'ml') {
      proteinG = entry.perUnit.proteinG * q;
      carbsG = entry.perUnit.carbsG * q;
      fatG = entry.perUnit.fatG * q;
      calories = entry.perUnit.calories * q;
      servingLabel = `${q} × ${entry.defaultServingLabel.replace(/^\d+(?:\.\d+)?\s*/, '')}`;
    } else if (entry.per100) {
      const ratio = entry.defaultQty / 100;
      proteinG = entry.per100.proteinG * ratio;
      carbsG = entry.per100.carbsG * ratio;
      fatG = entry.per100.fatG * ratio;
      calories = entry.per100.calories * ratio;
      servingLabel = entry.defaultServingLabel;
    }
  }

  return {
    id: `${entry.id}-${idx}`,
    rawInput: trimmed,
    name: entry.displayName,
    servingLabel,
    proteinG: round1(proteinG),
    carbsG: round1(carbsG),
    fatG: round1(fatG),
    calories: Math.round(calories),
    recognized: true,
    category: entry.category,
  };
}

export function convertIndianKitchenIngredients(
  rawText: string,
  goal: KitchenConverterGoal,
): IndianKitchenConversionResult {
  const chunks = rawText
    .split(/[,;\n]+|\band\b/i)
    .map(c => c.trim())
    .filter(Boolean);

  const items = chunks
    .map((c, idx) => parseSingleChunk(c, idx))
    .filter((item): item is ConvertedIngredientItem => item !== null);

  const totals = items.reduce(
    (acc, item) => ({
      proteinG: round1(acc.proteinG + item.proteinG),
      carbsG: round1(acc.carbsG + item.carbsG),
      fatG: round1(acc.fatG + item.fatG),
      calories: acc.calories + item.calories,
    }),
    { proteinG: 0, carbsG: 0, fatG: 0, calories: 0 },
  );

  const proteinCaloriePct =
    totals.calories > 0 ? Math.round(((totals.proteinG * 4) / totals.calories) * 100) : 0;

  const hasPaneer = items.some(i => i.id.startsWith('paneer'));
  const hasEgg = items.some(i => i.id.startsWith('egg_whole'));
  const hasRotiOrRice = items.some(i => i.id.startsWith('roti') || i.id.startsWith('cooked_rice'));

  const goalActionTips: string[] = [];
  let goalHeadline = '';

  if (goal === 'fat_loss') {
    goalHeadline =
      proteinCaloriePct >= 26
        ? 'High-Satiety Fat Loss Plate Ready'
        : 'Trim Hidden Calories to Lock In Fat Loss Deficit';

    if (hasPaneer) {
      goalActionTips.push(
        'Swap regular paneer for low-fat paneer or tofu to trim ~85 kcal and 11g fat while keeping 18–20g protein.',
      );
    }
    if (hasEgg) {
      goalActionTips.push(
        'Use 2 whole eggs + 2–3 egg whites to retain high bioavailable protein with ~100 fewer fat calories.',
      );
    }
    if (hasRotiOrRice && totals.carbsG > 45) {
      goalActionTips.push(
        'Cap rotis/rice to 1 portion at dinner and bulk volume with cucumber-tomato kachumber or sautéed palak.',
      );
    }
    if (totals.proteinG < 30) {
      goalActionTips.push(
        'Add 150g home dahi or 30g soya/whey so this meal crosses 30g protein for hunger control.',
      );
    }
    if (goalActionTips.length === 0) {
      goalActionTips.push(
        'Keep tadka/ghee measured at 1 tsp and pair with fibrous green salad to hold a steady calorie deficit.',
      );
    }
  } else {
    goalHeadline =
      totals.proteinG >= 35
        ? 'Strong Muscle-Building Macro Base'
        : 'Boost Bioavailable Protein & Glycogen for Muscle Gain';

    if (totals.proteinG < 35) {
      goalActionTips.push(
        `You are at ${totals.proteinG}g protein—add 1 scoop whey, 50g extra paneer/chicken, or 2 egg whites to hit the 35–40g hypertrophy threshold.`,
      );
    } else {
      goalActionTips.push(
        `Solid ${totals.proteinG}g complete protein base to drive muscle protein synthesis across this meal.`,
      );
    }
    if (totals.carbsG < 50) {
      goalActionTips.push(
        'Add 1 extra wheat roti, 1 bowl steamed rice, or 1 medium banana pre/post-training to fuel progressive overload.',
      );
    }
    if (totals.fatG < 18) {
      goalActionTips.push(
        'Top with 1 tsp desi ghee or 10 soaked almonds for clean hormone-supportive energy.',
      );
    }
  }

  return {
    goal,
    items,
    totals,
    proteinCaloriePct,
    goalHeadline,
    goalActionTips,
  };
}
