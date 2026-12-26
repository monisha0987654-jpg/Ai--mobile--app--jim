import type {
  CelebrityAgeGroup,
  CelebrityCategory,
  CelebrityIndustry,
  CelebrityProfile,
} from '@/types/celebrity';
import type { Exercise, Workout } from '@/types/database';
import { EXERCISE_BY_NAME } from '@/lib/exercise-database';

const VERIFIED_DATE = 'Nov 2026';

export const CELEBRITY_CATEGORIES: CelebrityCategory[] = [
  'Strength and muscle building',
  'Lean and athletic fitness',
  'Yoga and flexibility',
  'Fat loss and conditioning',
  'Fitness and healthy ageing',
  'Sports and functional fitness',
];

export const CELEBRITY_AGE_GROUPS: { key: CelebrityAgeGroup; label: string }[] = [
  { key: '18-35', label: '18–35 yrs' },
  { key: '36-45', label: '36–45 yrs' },
  { key: '46-55', label: '46–55 yrs' },
  { key: '56+', label: '56+ yrs' },
];

export const CELEBRITY_FITNESS_LIBRARY: CelebrityProfile[] = [
  {
    id: 'hrithik-roshan',
    name: 'Hrithik Roshan',
    birthYear: 1974,
    age: 52,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '46-55',
    industry: 'Bollywood',
    category: 'Strength and muscle building',
    knownFor: 'Krrish, War (2019), Fighter (2024) action transformations',
    fitnessPhilosophy:
      'Treats physique preparation as structured athletic rehabilitation and progressive strength work, balancing high-volume hypertrophy blocks with joint longevity after spinal and knee injuries.',
    visualTheme: 'strength',
    foodVisualTheme: 'clean_bowl',
    trainerInfo: {
      primaryTrainer: 'Kris Gethin & Swapnil Hazare',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Kris Gethin publicly documented Hrithik’s 10-week "Krrish 3" and "War" physique blocks using structured logs, twice-daily conditioning during peak prep, and spinal-safe movement selection.',
    },
    workout: {
      splitStyle: '4–5 Day Hypertrophy Split + Split Cardio during prep phases',
      weeklyFrequency: '5 days resistance + 4–6 cardio sessions in peak film phases',
      sessionLength: '50–70 min lifting + 30–40 min low-impact cardio',
      focusAreas: ['Shoulders & Upper Chest', 'Back Width', 'Core Bracing', 'Post-Injury Mobility'],
      weeklyStructureNote:
        'Kris Gethin documented a rotating 5-day body-part hypertrophy split with dedicated active physio recovery days; exact current day assignments rotate by shoot schedule.',
      weeklyStructure: [
        { dayLabel: 'Day 1', focus: 'Chest, Shoulders & Core Bracing', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 2', focus: 'Back Thickness & Rear Delts', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 3', focus: 'Spine-Safe Legs (Goblet Squats, Lunges) & Physio Mobility', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 4', focus: 'Arms, Functional Core & Low-Impact Incline Cardio', factType: 'Editorial Estimate' },
        { dayLabel: 'Day 5', focus: 'Full-Body Conditioning & Thoracic Rehab Work', factType: 'Editorial Estimate' },
      ],
      documentedRoutineNotes: [
        'Pairs moderate-to-high rep hypertrophy (10–15 reps) with slow eccentric control to protect joints.',
        'Separates low-impact steady-state cardio (elliptical/incline walk) from evening resistance sessions during intense transformation sprints.',
        'Integrates dedicated physiotherapy warm-ups and hip/thoracic mobility before loading heavy compounds.',
      ],
      exercisePreferences: [
        'Incline Dumbbell Press & Cable Flyes',
        'Weighted Pull-Ups & Supported Dumbbell Rows',
        'Overhead Dumbbell Press & Lateral Raises',
        'Goblet Squats & Walking Lunges (spine-friendly loading)',
      ],
      linkedLibraryExercises: [
        'Dumbbell Rows',
        'Seated Dumbbell Press',
        'Goblet Squat',
        'Walking Lunges',
        'Plank Hold',
      ],
    },
    nutrition: {
      dietaryStyle: 'High-Protein Structured Whole-Food Diet (6–7 small meals during prep)',
      nutritionFocusTag: 'muscle_building',
      mealPattern: [
        'Meal 1: Egg whites, oats, avocado, or whole-grain toast',
        'Meal 2–3: Grilled chicken breast or fish, steamed vegetables, brown rice or sweet potato',
        'Pre/Post Training: Whey isolate shake and complex carbohydrates calibrated by trainers',
        'Evening: Lean protein (fish/egg whites) + fibrous greens',
      ],
      meals: {
        breakfast: {
          text: 'Egg whites paired with slow-digesting oats and fruit or avocado toast.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled chicken breast or baked fish with steamed greens and brown rice or sweet potato.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Early lean protein plate (fish or egg whites) with fibrous steamed vegetables.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Trainer-calibrated whey isolate shakes and measured complex carbs around workouts.',
          factType: 'Editorial Estimate',
        },
      },
      stapleFoods: ['Egg whites', 'Chicken breast', 'Steamed fish', 'Oats', 'Sweet potato', 'Broccoli'],
      hydrationAndTiming:
        'Reports 4–5 liters of water daily alongside early evening dinners during strict shooting schedules.',
    },
    cheatMeals: {
      cadence: 'Rare during film peak blocks; celebrated post-shoot refeeds',
      documentedFavorites: [
        'Dark chocolate & protein brownies',
        'Samosas (famously eaten right after Fighter wrap)',
        'Pizza and Indian festive sweets post-schedule',
      ],
      mindsetNote:
        'Hrithik has shared behind-the-scenes clips celebrating samosas and comfort food once cameras wrap, distinguishing short peak prep from year-round balance.',
    },
    recovery: {
      sleepHabit: 'Prioritizes 7.5–8 hours sleep with strict screen curfews during shoots',
      recoveryMethods: [
        'Regular sports physiotherapy & deep-tissue myofascial release',
        'Warm saltwater/Epsom soaks and spinal decompression mobility',
        'Off-season volume reductions to heal micro-tears',
      ],
      stressAndMindfulness:
        'Practices gratitude journaling, breath awareness, and structured rehabilitation routines.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Backed by Kris Gethin’s published transformation logs and multiple interviews across GQ India and Hrithik’s official training reels.',
    sources: [
      {
        publication: 'GQ India',
        title: 'Hrithik Roshan’s Kris Gethin Transformation Workout & Diet Routine',
        publishedDate: '2024-02',
        url: 'https://www.gqindia.com/content/hrithik-roshan-fitness-routine-diet-workout',
        note: 'Documents split structure, clean meal frequency, and post-Fighter refeed.',
      },
      {
        publication: 'Kris Gethin Archive',
        title: 'Hrithik Roshan 10-Week Transformation Methodology with Kris Gethin',
        publishedDate: '2014-05',
        url: 'https://www.krisgethin.com',
        note: 'Direct trainer documentation on DTP volume, slow eccentrics, and physiotherapy.',
      },
    ],
  },
  {
    id: 'deepika-padukone',
    name: 'Deepika Padukone',
    birthYear: 1986,
    age: 40,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '36-45',
    industry: 'Bollywood',
    category: 'Yoga and flexibility',
    knownFor: 'Pathaan, Fighter, and athletic badminton background',
    fitnessPhilosophy:
      'Focuses on posture, stamina, and sustainable enjoyment over crash dieting—crediting movement habits formed during competitive youth badminton.',
    visualTheme: 'yoga',
    foodVisualTheme: 'indian_breakfast',
    trainerInfo: {
      primaryTrainer: 'Yasmin Karachiwala',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Celebrity Pilates instructor Yasmin Karachiwala has coached Deepika for over a decade using Reformer Pilates, Cadillac stability work, and functional strength blends.',
    },
    workout: {
      splitStyle: 'Pilates Core & Mobility + Functional Strength + Court/Cardio Movement',
      weeklyFrequency: '5–6 days per week alternating Pilates, functional circuits, and stretching',
      sessionLength: '45–60 min',
      focusAreas: ['Deep Core Stability', 'Elongated Posture', 'Lower-Body Endurance', 'Flexibility'],
      weeklyStructureNote:
        'Yasmin Karachiwala confirmed Deepika alternates Reformer Pilates, free-weight functional circuits, and badminton/cardio rather than following one rigid bodybuilding split.',
      weeklyStructure: [
        { dayLabel: 'Mon & Thu', focus: 'Reformer & Cadillac Pilates Core Sequencing', factType: 'Confirmed Public Record' },
        { dayLabel: 'Tue & Fri', focus: 'Functional Full-Body Strength Circuits (Lunges, Bridges, Core)', factType: 'Confirmed Public Record' },
        { dayLabel: 'Wed & Sat', focus: 'Surya Namaskar Yoga Flows & Badminton/Dance Conditioning', factType: 'Editorial Estimate' },
      ],
      documentedRoutineNotes: [
        'Starts mornings with Surya Namaskar flows and thoracic/hip mobility before resistance or Reformer sessions.',
        'Blends functional full-body circuits (lunges, planks, kettlebell or dumbbell work) with Pilates core endurance.',
        'Incorporates badminton, dance choreography, or brisk runs depending on film location.',
      ],
      exercisePreferences: [
        'Reformer Pilates & Roll-Up Core Sequences',
        'Surya Namaskar & Hip Flexor Mobility',
        'Bodyweight & Dumbbell Lunges',
        'Plank Variations & Glute Bridges',
      ],
      linkedLibraryExercises: [
        'Glute Bridge',
        'Plank Hold',
        'Reverse Lunges',
        'Cat-Cow Stretch',
        'Hip Flexor Stretch',
      ],
    },
    nutrition: {
      dietaryStyle: 'Balanced South Indian Home-Style Eating (Moderation over restriction)',
      nutritionFocusTag: 'indian',
      mealPattern: [
        'Morning: Warm water, South Indian breakfast (idli/dosa/upma) or 2 egg whites with low-fat milk',
        'Lunch: Steamed fish or balanced chapati, dal, seasonal sabzi, and salad',
        'Evening: Filter coffee with roasted nuts or dry fruits',
        'Dinner: Lighter portion of grilled protein or home-cooked dal/vegetables',
      ],
      meals: {
        breakfast: {
          text: 'Traditional South Indian idli, dosa, or upma paired with 2 egg whites and low-fat milk.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Steamed or grilled fish, two chapatis, dal, seasonal sabzi, and fresh salad.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Light home-cooked meal featuring grilled protein or dal with sautéed greens.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'South Indian filter coffee, roasted nuts, seeds, or fresh seasonal fruit.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Idli', 'Dosa', 'Fish', 'Dal & seasonal sabzi', 'Filter coffee', 'Almonds'],
      hydrationAndTiming:
        'Emphasizes steady hydration through the day and eating freshly cooked traditional meals rather than skipping meals.',
    },
    cheatMeals: {
      cadence: 'Regular mindful enjoyment of chocolate & regional comfort foods',
      documentedFavorites: [
        'Dark chocolate & chocolate desserts',
        'South Indian filter coffee',
        'Homemade South Indian snacks (mysore pak / crisp dosa)',
      ],
      mindsetNote:
        'Deepika openly shares that she never labels chocolate off-limits and prefers consistent portions over strict bans.',
    },
    recovery: {
      sleepHabit: 'Guards consistent sleep routines especially across international travel schedules',
      recoveryMethods: [
        'Restorative stretching & guided foam rolling after long set days',
        'Morning pranayama breathing before breakfast',
      ],
      stressAndMindfulness:
        'Open mental health advocate emphasizing therapy awareness, meditation, journaling, and stepping back from overtraining.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Supported by Yasmin Karachiwala’s documented Pilates programming and Deepika’s direct interviews in Vogue India and The Indian Express.',
    sources: [
      {
        publication: 'Vogue India',
        title: 'Inside Deepika Padukone’s Pilates Workout and South Indian Diet',
        publishedDate: '2023-08',
        url: 'https://www.vogue.in/wellness/content/deepika-padukone-workout-diet-pilates-yasmin-karachiwala',
        note: 'Documents Pilates cadence, functional circuits, filter coffee, and balanced home meals.',
      },
      {
        publication: 'The Indian Express',
        title: 'How Deepika Padukone Stays Consistent Without Extreme Dieting',
        publishedDate: '2024-01',
        url: 'https://indianexpress.com/article/lifestyle/fitness/',
        note: 'Confirms yoga/Pilates mix and non-restrictive nutrition mindset.',
      },
    ],
  },
  {
    id: 'chris-hemsworth',
    name: 'Chris Hemsworth',
    birthYear: 1983,
    age: 43,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '36-45',
    industry: 'Hollywood',
    category: 'Sports and functional fitness',
    knownFor: 'Thor franchise, Extraction, Limitless longevity series',
    fitnessPhilosophy:
      'Shifted from pure superhero mass toward functional athletics, surfing conditioning, and long-term cardiovascular & cognitive health.',
    visualTheme: 'boxing',
    foodVisualTheme: 'salmon',
    trainerInfo: {
      primaryTrainer: 'Luke Zocchi',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Childhood friend and head trainer Luke Zocchi designed Chris’s Centr Power & Functional programs, openly publishing weekly splits, calorie scaling between roles, and conditioning circuits.',
    },
    workout: {
      splitStyle: 'Compound Strength + Functional Conditioning Circuits (5 days/week)',
      weeklyFrequency: '5 days structured gym/outdoor training + surfing',
      sessionLength: '45–60 min high-density training',
      focusAreas: ['Upper Back & Shoulders', 'Rotational Core', 'Explosive Conditioning', 'Hip Mobility'],
      weeklyStructureNote:
        'Coach Luke Zocchi publicly shared this 5-day functional-hypertrophy split via Centr & Men’s Health, scaling volume between film roles.',
      weeklyStructure: [
        { dayLabel: 'Monday', focus: 'Pull Strength & Back/Bicep Compounds', factType: 'Confirmed Public Record' },
        { dayLabel: 'Tuesday', focus: 'Push Strength & Shoulder Stability', factType: 'Confirmed Public Record' },
        { dayLabel: 'Wednesday', focus: 'Functional Conditioning Circuits & Boxing Pads', factType: 'Confirmed Public Record' },
        { dayLabel: 'Thursday', focus: 'Lower-Body Strength (Squats, RDLs, Sled Drives)', factType: 'Confirmed Public Record' },
        { dayLabel: 'Fri–Sun', focus: 'Kettlebell Core, Surfing & Ice/Sauna Recovery', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Prioritizes short, high-effort functional circuits (sled pushes, kettlebells, battle ropes, boxing pads) over marathon 2-hour gym sessions.',
        'Uses compound strength anchors (squats, presses, pull-ups, rows) balanced across push, pull, and lower-body days.',
        'Scales down surplus body weight between Thor shoots in favor of mobility, ocean sports, and endurance.',
      ],
      exercisePreferences: [
        'Barbell & Dumbbell Presses + Weighted Pull-Ups',
        'Kettlebell Swings & Battle Rope Intervals',
        'Barbell Squats & Romanian Deadlifts',
        'Medicine Ball Slams & Boxing Rounds',
      ],
      linkedLibraryExercises: [
        'Kettlebell Swing',
        'Pull-Up or Inverted Rows',
        'Barbell Squat',
        'Romanian Deadlift',
        'Overhead Press',
        'Burpees',
      ],
    },
    nutrition: {
      dietaryStyle: 'High-Protein Whole-Food & Seasonal Plant-Rich Meals (Centr protocols)',
      nutritionFocusTag: 'high_protein',
      mealPattern: [
        'Breakfast: Large protein & fruit smoothie (oats, greens, berries, protein powder)',
        'Lunch: Grilled fish or chicken bowl with quinoa, greens, and avocado',
        'Afternoon: Plant-forward protein snack or eggs with whole grains',
        'Dinner: Steak or baked salmon with roasted sweet potato and greens',
      ],
      meals: {
        breakfast: {
          text: 'Green powerhouse smoothie (spinach, berries, oats, chia, plant/whey protein) or eggs with avocado.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled barramundi or chicken thigh bowl with quinoa, leafy greens, and olive oil.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Baked salmon or grass-fed steak alongside roasted sweet potato and steamed vegetables.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Mixed berries, nuts, and whole-food protein smoothies between surfing and training.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Salmon', 'Eggs', 'Spinach & berries', 'Sweet potato', 'Quinoa', 'Grass-fed beef'],
      hydrationAndTiming:
        'Emphasizes electrolyte hydration around hot outdoor workouts and dials calories up/down strictly according to filming demands.',
    },
    cheatMeals: {
      cadence: 'Relaxed social meals with family in Byron Bay',
      documentedFavorites: [
        'Wood-fired pizza',
        'Grilled burgers & steak nights',
        'Home BBQ feasts during non-cutting periods',
      ],
      mindsetNote:
        'Trainer Luke Zocchi notes Chris drops rigid calorie surpluses immediately after superhero shoots so he can eat naturally with his family.',
    },
    recovery: {
      sleepHabit: 'Actively tracks sleep duration & evening wind-down routines post-Limitless',
      recoveryMethods: [
        'Cold ocean plunges & ice baths paired with sauna contrast sessions',
        'Surfing as joyful low-stress aerobic recovery',
        'Guided stretching & decompression breathing',
      ],
      stressAndMindfulness:
        'Uses daily breathwork and cold-exposure protocols popularized in his Limitless series for nervous system resilience.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Directly documented by Chris Hemsworth and head trainer Luke Zocchi across Men’s Health, Limitless, and Centr publications.',
    sources: [
      {
        publication: 'Men’s Health',
        title: 'Chris Hemsworth and Luke Zocchi Break Down His Functional Workout & Diet',
        publishedDate: '2024-06',
        url: 'https://www.menshealth.com/fitness/a39845123/chris-hemsworth-workout-diet/',
        note: 'Detailed breakdown of functional circuits, cold/heat therapy, and post-Thor shift.',
      },
      {
        publication: 'Centr Official Editorial',
        title: 'How Chris Trains for Longevity and Role Flexibility',
        publishedDate: '2023-11',
        url: 'https://centr.com',
        note: 'Public training principles authored by Luke Zocchi and Centr coaching team.',
      },
    ],
  },
  {
    id: 'john-abraham',
    name: 'John Abraham',
    birthYear: 1972,
    age: 53,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '46-55',
    industry: 'Bollywood',
    category: 'Strength and muscle building',
    knownFor: 'Dhoom, Force, Pathaan, 25+ years of year-round conditioning',
    fitnessPhilosophy:
      'Relentless year-round lifestyle consistency—avoiding short-term crash cuts in favor of three permanent pillars: clean eating, disciplined sleep, and heavy resistance training.',
    visualTheme: 'strength',
    foodVisualTheme: 'indian_thali',
    trainerInfo: {
      primaryTrainer: 'Self-Directed / Past prep with Vinod Channa',
      disclosureStatus: 'Self-Directed / Team-Supported',
      trainerNotes:
        'While collaborating with trainers like Vinod Channa for specific roles, John primarily programs and coaches himself using decades of disciplined hypertrophy logbooks.',
    },
    workout: {
      splitStyle: 'Classic 4–5 Day Hypertrophy Split (2 body parts/day) + Stair/Run Cardio',
      weeklyFrequency: '5–6 days per week',
      sessionLength: '60–75 min',
      focusAreas: ['Legs & Posterior Chain', 'Chest & Back Thickness', 'Core Bracing', 'Endurance Runs'],
      weeklyStructureNote:
        'Publicly confirms pairing two muscle groups per day with high priority on heavy leg sessions and hill sprints; exact daily order is adjusted individually.',
      weeklyStructure: [
        { dayLabel: 'Day 1', focus: 'Chest & Triceps Compound Pressing', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 2', focus: 'Back & Biceps Pull Hypertrophy', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 3', focus: 'Heavy Legs (Squats, Leg Press, Lunges)', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 4', focus: 'Shoulders, Traps & Hanging Core Work', factType: 'Editorial Estimate' },
        { dayLabel: 'Day 5–6', focus: 'Hill Sprints, Stair Conditioning & Active Stretching', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Trains big basic barbell and dumbbell compounds first, emphasizing leg days consistently.',
        'Pairs afternoon weight sessions with outdoor hill sprints or stair climbing when preparing for action roles.',
        'Avoids extreme dehydration tricks and maintains athletic body composition all year.',
      ],
      exercisePreferences: [
        'Barbell & Goblet Squats + Leg Press',
        'Bench Press & Dumbbell Rows',
        'Pull-Ups & Overhead Press',
        'Hanging Leg Raises & Mountain Climbers',
      ],
      linkedLibraryExercises: [
        'Barbell Squat',
        'Leg Press Machine',
        'Bench Press',
        'Bent-Over Barbell Row',
        'Hanging Leg Raises',
      ],
    },
    nutrition: {
      dietaryStyle: 'Vegetarian / Egg-White & Fish-Flexible Clean Nutrition (Zero Sugar)',
      nutritionFocusTag: 'vegetarian',
      mealPattern: [
        'Breakfast: Egg whites, dry fruits, almonds, sprouted pulses or oats',
        'Midday: Dal, brown rice/roti, grilled paneer or steamed fish',
        'Evening: Seasonal fruits and black coffee before training',
        'Dinner: Early protein + vegetable soup / light stir-fry',
      ],
      meals: {
        breakfast: {
          text: 'Egg whites, soaked almonds, sprouted pulses, oats or multigrain toast.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Dal, steamed rice or roti, seasonal vegetables, and grilled paneer or steamed fish.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Early light dinner (often finished early evening): grilled protein, vegetable soup, and stir-fry.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Seasonal fresh fruits, black coffee pre-workout, and dry fruits/almonds.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Egg whites', 'Dal & sprouts', 'Steamed vegetables', 'Almonds', 'Roti', 'Fish'],
      hydrationAndTiming:
        'Publicly states he has stayed off aerated sodas, fried sweets, and alcohol for decades—sticking to water, black coffee, and early dinners.',
    },
    cheatMeals: {
      cadence: 'Rarely Indulges — Minimal Added Sugar & Zero Alcohol Documented',
      documentedFavorites: [
        'Famous public quote: has not eaten his favorite kaju katli in over 25 years during strict blocks',
        'Occasional homemade simple food indulgence on holidays rather than junk food',
      ],
      mindsetNote:
        'Explicitly documented as one of Bollywood’s strictest clean eaters; no fabricated cheat-day binging attributed.',
    },
    recovery: {
      sleepHabit: 'Asleep early (~10:00–10:30 PM) with early 5:00 AM wake-ups',
      recoveryMethods: [
        'Consistent 7–8 hours sleep schedule with minimal late-night parties',
        'Active stretching and motorcycle leisure outside set days',
      ],
      stressAndMindfulness:
        'Credits discipline, early mornings, and avoiding stimulants/alcohol for calm mental clarity.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Consistent first-person interviews across GQ India, Ranveer Show podcast, and Hindustan Times over multiple years.',
    sources: [
      {
        publication: 'GQ India',
        title: 'John Abraham’s 25-Year Clean Diet, Workout Routine and Zero-Sugar Rule',
        publishedDate: '2023-03',
        url: 'https://www.gqindia.com/live-well/content/john-abraham-fitness-workout-diet-plan',
        note: 'Documents early sleep schedule, hypertrophy split, and avoidance of refined sugar.',
      },
      {
        publication: 'Hindustan Times',
        title: 'John Abraham Reveals Why He Avoids Sugar and Sleeps Early',
        publishedDate: '2024-05',
        url: 'https://www.hindustantimes.com/lifestyle/health/',
        note: 'First-person confirmation of nutrition consistency and leg-focused workouts.',
      },
    ],
  },
  {
    id: 'alia-bhatt',
    name: 'Alia Bhatt',
    birthYear: 1993,
    age: 33,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '18-35',
    industry: 'Bollywood',
    category: 'Lean and athletic fitness',
    knownFor: 'Gangubai Kathiawadi, Rocky Aur Rani, Alpha action prep',
    fitnessPhilosophy:
      'Focuses on building genuine functional strength—pull-ups, hip hinges, and breath-led yoga—rather than chasing thinness.',
    visualTheme: 'yoga',
    foodVisualTheme: 'indian_thali',
    trainerInfo: {
      primaryTrainer: 'Sohrab Khushrushahi (Sohfit) & Anshuka Parwani',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Trainer Sohrab Khushrushahi regularly posts Alia’s barbell deadlifts, heavy kettlebells, and functional progress alongside Anshuka Parwani’s yoga sessions.',
    },
    workout: {
      splitStyle: 'Strength Training (3–4x/wk) + Ashtanga Yoga / Pilates (2x/wk)',
      weeklyFrequency: '5–6 balanced movement days',
      sessionLength: '45–60 min',
      focusAreas: ['Posterior Chain & Glutes', 'Upper-Body Pull Strength', 'Core Stability', 'Breathwork'],
      weeklyStructureNote:
        'Combines Sohrab Khushrushahi’s functional strength programming (3–4 days) with Anshuka Parwani’s yoga/mobility sessions (2 days).',
      weeklyStructure: [
        { dayLabel: 'Mon, Wed & Fri', focus: 'Functional Strength (Deadlifts, Split Squats, Pull-Ups, Kettlebells)', factType: 'Confirmed Public Record' },
        { dayLabel: 'Tue & Thu', focus: 'Ashtanga Yoga, Aerial Mobility & Core Breathwork', factType: 'Confirmed Public Record' },
        { dayLabel: 'Saturday', focus: 'Stamina Conditioning or Action Stunt Movement', factType: 'Editorial Estimate' },
      ],
      documentedRoutineNotes: [
        'Performs barbell hip thrusts, Romanian deadlifts, weighted squats, and single-arm rows with progressive load.',
        'Balances strength sessions with Anshuka Parwani’s Ashtanga yoga flows and aerial/stretching recovery.',
        'Trained intensely for stamina and functional agility ahead of action film Alpha.',
      ],
      exercisePreferences: [
        'Romanian Deadlifts & Glute Bridges',
        'Bulgarian Split Squats & Goblet Squats',
        'Pull-Up Progressions & Dumbbell Rows',
        'Dead Bug & Yoga Flexibility Flows',
      ],
      linkedLibraryExercises: [
        'Romanian Deadlift',
        'Bulgarian Split Squats',
        'Glute Bridge',
        'Pull-Up or Inverted Rows',
        'Dead Bug',
        'Worlds Greatest Stretch',
      ],
    },
    nutrition: {
      dietaryStyle: 'Home-Cooked Vegetarian-Leaning Diet (Minimal Oil & Fresh Produce)',
      nutritionFocusTag: 'vegetarian',
      mealPattern: [
        'Morning: Warm lemon water, herbal tea, poha / vegetable cheela or oats',
        'Lunch: Classic dal, roti/rice, sabzi, and probiotic curd (dahi)',
        'Evening: Makhana, nuts, or fresh fruit with green tea',
        'Dinner: Light vegetable soup, grilled tofu/paneer or khichdi before 8 PM',
      ],
      meals: {
        breakfast: {
          text: 'Warm herbal tea followed by poha, moong vegetable chilla, or light oats.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Home-cooked dal, roti or steamed rice, seasonal sabzi, and probiotic curd (dahi).',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Early light dinner (before 8 PM): curd rice, vegetable khichdi, or grilled tofu/paneer.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Roasted makhana, fresh seasonal fruit, green tea, or soaked nuts.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Dal-chawal', 'Dahi (curd)', 'Makhana', 'Poha', 'Moong chilla', 'Seasonal fruit'],
      hydrationAndTiming:
        'Keeps meals light, fresh, and easy to digest around early morning shoots while staying hydrated with kokum/infusion water.',
    },
    cheatMeals: {
      cadence: 'Occasional weekend comfort indulgences without guilt',
      documentedFavorites: [
        'Milk cake & dark chocolate',
        'French fries & artisanal pizza on holidays',
        'Dahi chawal comfort bowls',
      ],
      mindsetNote:
        'Advocates balanced home-style Indian eating and rebuilding postpartum strength gently over time rather than rushing.',
    },
    recovery: {
      sleepHabit: 'Early evening unwind & structured sleep alongside motherhood schedule',
      recoveryMethods: [
        'Restorative Ashtanga yoga & guided hamstring/hip openers',
        'Breath-focused pranayama for shoot fatigue recovery',
      ],
      stressAndMindfulness:
        'Practices mindfulness journaling and avoids comparing postpartum/film schedules against unsustainable timelines.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Publicly documented via trainers Sohrab Khushrushahi and Anshuka Parwani, plus Alia’s Vogue & GQ interviews.',
    sources: [
      {
        publication: 'Vogue India',
        title: 'Inside Alia Bhatt’s Strength Routine with Sohrab Khushrushahi & Yoga Practice',
        publishedDate: '2024-04',
        url: 'https://www.vogue.in/wellness/content/alia-bhatt-workout-fitness-routine-diet',
        note: 'Covers heavy functional lifting, yoga balance, and home-cooked meal staples.',
      },
      {
        publication: 'The Indian Express',
        title: 'Alia Bhatt’s Home-Style Diet: Dal, Dahi and Simple Everyday Nutrition',
        publishedDate: '2023-09',
        url: 'https://indianexpress.com/article/lifestyle/health/',
        note: 'Quotes Alia on preferred home dishes and moderate weekend treats.',
      },
    ],
  },
  {
    id: 'scarlett-johansson',
    name: 'Scarlett Johansson',
    birthYear: 1984,
    age: 42,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '36-45',
    industry: 'Hollywood',
    category: 'Sports and functional fitness',
    knownFor: 'Black Widow, The Avengers stunt & athletic conditioning',
    fitnessPhilosophy:
      'Prioritizes raw athleticism, movement quality, and heavy functional pulls/squats so she can perform stunt choreography safely without feeling depleted.',
    visualTheme: 'boxing',
    foodVisualTheme: 'clean_bowl',
    trainerInfo: {
      primaryTrainer: 'Eric Johnson & Ryan Johnson (Homage Fitness)',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Strength coach Eric Johnson published detailed breakdowns in Harper’s Bazaar and Men’s Journal explaining how Scarlett trained like a sprinter/fighter using kettlebells, plyometrics, and carb cycling.',
    },
    workout: {
      splitStyle: 'Athletic Push / Pull / Hinge Splits + Plyometric Stunt Circuits',
      weeklyFrequency: '4–5 days per week (~45–60 min focused training)',
      sessionLength: '45–60 min',
      focusAreas: ['Glutes & Hamstrings', 'Back & Shoulders', 'Explosive Power', 'Core Anti-Rotation'],
      weeklyStructureNote:
        'Coach Eric Johnson documented a 4-to-5 day athletic split emphasizing compound strength lifts paired with explosive bodyweight movements.',
      weeklyStructure: [
        { dayLabel: 'Day 1', focus: 'Lower-Body Posterior Chain & Kettlebell Power', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 2', focus: 'Upper-Body Pull (Chin-Ups, Rows) & Anti-Rotation Core', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 3', focus: 'Plyometric Conditioning & Stunt Agility', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 4', focus: 'Unilateral Legs (Pistol/Split Squats) & Press Strength', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Used fasted morning strength/plyometric circuits paired with heavy deadlifts, goblet squats, and battle ropes.',
        'Focused on bodyweight mastery (chin-ups, pistol progressions, push-up variations) to support stunt harness work.',
        'Kept sets crisp and high-intent rather than doing endless steady-state treadmill work.',
      ],
      exercisePreferences: [
        'Kettlebell Swings & Goblet Squats',
        'Pull-Ups & Single-Arm Dumbbell Rows',
        'Plyometric Push-Ups & Pistol/Split Squats',
        'Romanian Deadlifts & Planks',
      ],
      linkedLibraryExercises: [
        'Kettlebell Swing',
        'Goblet Squat',
        'Bulgarian Split Squats',
        'Pull-Up or Inverted Rows',
        'Romanian Deadlift',
        'Plank Hold',
      ],
    },
    nutrition: {
      dietaryStyle: 'Performance Carb Cycling (Higher Carbs on Lift Days, Lean/Fats on Light Days)',
      nutritionFocusTag: 'high_protein',
      mealPattern: [
        'Training Days: Higher carbohydrates from oats, rice, or berries paired with lean chicken/fish',
        'Light/Rest Days: Leafy salads, eggs, salmon, avocado, and olive oil',
        'Snack: Almonds, protein shake, or apple with nut butter',
      ],
      meals: {
        breakfast: {
          text: 'Training days: oatmeal with berries and egg whites; lighter days: eggs with avocado and greens.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled chicken breast or leafy quinoa salad with roasted root vegetables.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Wild salmon or lean fish with asparagus, cauliflower, and olive oil.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Almonds, protein shakes, or sliced apples with nut butter.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Salmon', 'Oats', 'Eggs', 'Avocado', 'Chicken', 'Sweet potato'],
      hydrationAndTiming:
        'Trained inside flexible fasting windows during film prep when comfortable, breaking fasts around post-workout protein.',
    },
    cheatMeals: {
      cadence: 'Flexible off-day treats between action schedules',
      documentedFavorites: [
        'Buffalo chicken wings',
        'Cheese & baked goods with coffee',
        'Classic New York slice pizza',
      ],
      mindsetNote:
        'Trainer Eric Johnson emphasized sustainable habits so Scarlett never stayed stuck in rigid action-movie dieting year-round.',
    },
    recovery: {
      sleepHabit: 'Emphasizes 8 hours of sleep as the top recovery pillar during long film shoots',
      recoveryMethods: [
        'Daily foam rolling & hip capsule mobility warm-ups',
        'Sauna and contrast showers after stunt rehearsal days',
      ],
      stressAndMindfulness:
        'Uses gentle morning stretching and unhurried family time off set to decompress.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Eric Johnson gave direct, detailed programming breakdowns in Harper’s Bazaar and Men’s Health covering exact splits and carb cycling.',
    sources: [
      {
        publication: 'Harper’s Bazaar',
        title: 'Scarlett Johansson’s Black Widow Trainer Reveals Her Exact Workout & Diet',
        publishedDate: '2021-07',
        url: 'https://www.harpersbazaar.com/beauty/diet-fitness/a36976613/scarlett-johansson-black-widow-workout-trainer/',
        note: 'Direct interview with coach Eric Johnson detailing carb cycling and 45-min strength blocks.',
      },
      {
        publication: 'Women’s Health',
        title: 'How Scarlett Johansson Builds Strength Through Plyometrics and Kettlebells',
        publishedDate: '2023-05',
        url: 'https://www.womenshealthmag.com/fitness/',
        note: 'Covers functional movement focus, sleep priority, and sustainable maintenance.',
      },
    ],
  },
  {
    id: 'tiger-shroff',
    name: 'Tiger Shroff',
    birthYear: 1990,
    age: 36,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '36-45',
    industry: 'Bollywood',
    category: 'Lean and athletic fitness',
    knownFor: 'Baaghi series, War, high-flying martial arts and acrobatics',
    fitnessPhilosophy:
      'Combines athletic gymnastics agility and Taekwondo discipline with classic bodybuilding aesthetics—proving heavy lifting need not sacrifice flexibility.',
    visualTheme: 'boxing',
    foodVisualTheme: 'oats_eggs',
    trainerInfo: {
      primaryTrainer: 'Martial Arts Coaches (Ziley Mawai / Team) & Self-Structured Gym Splits',
      disclosureStatus: 'Self-Directed / Team-Supported',
      trainerNotes:
        'Trains gymnastics & kicking sequences with dedicated martial arts specialists alongside traditional bodybuilding hypertrophy splits.',
    },
    workout: {
      splitStyle: 'AM Martial Arts / Acrobatics + PM Single-Muscle Hypertrophy Split',
      weeklyFrequency: '6 days per week (with 1 full rest day)',
      sessionLength: '60 min martial arts/parkour + 45–60 min gym hypertrophy',
      focusAreas: ['Dynamic Flexibility & High Kicks', 'Chest & Back', 'Explosive Legs', 'Midsection Definition'],
      weeklyStructureNote:
        'Frequently outlines splitting morning Taekwondo/gymnastics practice from evening single-muscle hypertrophy sessions across a 6-day week.',
      weeklyStructure: [
        { dayLabel: 'Mon–Sat AM', focus: 'Taekwondo Kicks, Gymnastics & Dynamic Split Stretching', factType: 'Confirmed Public Record' },
        { dayLabel: 'Mon & Thu PM', focus: 'Chest & Back Hypertrophy + Hanging Core', factType: 'Editorial Estimate' },
        { dayLabel: 'Tue & Fri PM', focus: 'Shoulders, Arms & Explosive Plyometric Drills', factType: 'Editorial Estimate' },
        { dayLabel: 'Sunday', focus: 'Full Rest & Refeed Day', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Dedicates morning hours to dynamic stretching, Taekwondo kicks, backflips, and core agility.',
        'Hits focused bodybuilding weight sessions later in the day with structured sets and high intensity.',
        'Performs extensive weighted and bodyweight abdominal circuits without sacrificing hip mobility.',
      ],
      exercisePreferences: [
        'Jump Squats & Explosive Box Drills',
        'Pull-Ups & Bench Press',
        'Hanging Leg Raises & Mountain Climbers',
        'Hip Flexor & Dynamic Split Stretching',
      ],
      linkedLibraryExercises: [
        'Jump Squats',
        'Pull-Up or Inverted Rows',
        'Hanging Leg Raises',
        'Bench Press',
        'Hip Flexor Stretch',
      ],
    },
    nutrition: {
      dietaryStyle: 'Strict High-Protein Pescatarian/Chicken Diet (Zero Alcohol & Minimal Oil)',
      nutritionFocusTag: 'high_protein',
      mealPattern: [
        'Breakfast: 8 egg whites & oatmeal',
        'Snack: Whey protein & nuts',
        'Lunch: Brown rice, boiled/grilled chicken or fish, boiled vegetables',
        'Dinner: Grilled fish and broccoli/greens',
      ],
      meals: {
        breakfast: {
          text: 'Eight egg whites served alongside oatmeal before morning skill drills.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Brown rice with boiled or grilled chicken/fish and steamed vegetables.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Grilled fish fillet with broccoli and sautéed leafy greens.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Whey protein shake, almonds, and dried fruit between AM/PM sessions.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Egg whites', 'Oatmeal', 'Brown rice', 'Grilled chicken', 'Fish', 'Broccoli'],
      hydrationAndTiming:
        'Publicly notes he abstains from alcohol and smoking completely and eats home-prepared clean meals before and after training.',
    },
    cheatMeals: {
      cadence: 'Scheduled Sunday cheat meal',
      documentedFavorites: [
        'Chocolate waffles & ice cream',
        'Belgian chocolates',
      ],
      mindsetNote:
        'Openly documents enjoying waffles or dessert once a week on Sundays as a psychological reset after six intense days.',
    },
    recovery: {
      sleepHabit: 'Consistent 7–8 hours sleep with early training starts',
      recoveryMethods: [
        'Daily active split stretching and hip-joint decompression',
        'Structured Sunday rest off both gymnastics and heavy weights',
      ],
      stressAndMindfulness:
        'Uses repetitive martial arts katas and solo bag work as moving meditation.',
    },
    confidenceLevel: 'Moderate — Editorial Coverage',
    confidenceRationale:
      'Compiled from Tiger Shroff’s public interviews in GQ India, MenXP, and verified training clips; exact macro gram numbers vary by film.',
    sources: [
      {
        publication: 'GQ India',
        title: 'Tiger Shroff’s Bodybuilding + Martial Arts Workout & Sunday Cheat Rules',
        publishedDate: '2023-10',
        url: 'https://www.gqindia.com/content/tiger-shroff-workout-routine-and-diet',
        note: 'Outlines AM martial arts / PM hypertrophy split, strict weekday meals, and Sunday ice cream/waffles.',
      },
    ],
  },
  {
    id: 'dwayne-johnson',
    name: 'Dwayne Johnson',
    birthYear: 1972,
    age: 54,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '46-55',
    industry: 'Hollywood',
    category: 'Strength and muscle building',
    knownFor: 'Black Adam, Hobbs & Shaw, Iron Paradise training culture',
    fitnessPhilosophy:
      'Built around "Anchor" discipline—waking at 4 AM for quiet fasted conditioning and relentless progressive hypertrophy while using strategic refeeds to sustain mood and metabolism.',
    visualTheme: 'strength',
    foodVisualTheme: 'salmon',
    trainerInfo: {
      primaryTrainer: 'Dave Rienzi (Rienzi Strength)',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Longtime strength & conditioning coach Dave Rienzi publicly shares Dwayne’s periodized blocks, injury-around modifications (post-quad/achilles tears), and meal scaling for film shoots.',
    },
    workout: {
      splitStyle: '4:00 AM Cardio + High-Volume 5–6 Day Bodybuilding Split',
      weeklyFrequency: '6 days/week lifting + daily morning cardio during prep',
      sessionLength: '45 min cardio + 60–75 min resistance training',
      focusAreas: ['Legs & Calves', 'Back & Traps', 'Shoulders', 'Controlled Eccentric Tension'],
      weeklyStructureNote:
        'Coach Dave Rienzi regularly posts Dwayne’s 6-day body-part hypertrophy rotation adapted around prior wrestling/football surgeries.',
      weeklyStructure: [
        { dayLabel: 'Daily AM', focus: '4:00 AM Fasted Steady-State Elliptical / Stair Conditioning', factType: 'Confirmed Public Record' },
        { dayLabel: 'Days 1–3', focus: 'Legs (Joint-Safe), Back Width & Chest Giant Sets', factType: 'Confirmed Public Record' },
        { dayLabel: 'Days 4–6', focus: 'Shoulders, Arms & Posterior Chain Accessories', factType: 'Confirmed Public Record' },
        { dayLabel: 'Sunday', focus: 'Recovery Walk & Strategic Refeed', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Starts mornings with fasted steady-state cardio before family/film obligations.',
        'Uses giant sets, slow negatives, and chain/machine accommodations to generate hypertrophy safely at age 54.',
        'Dave Rienzi closely adapts leg movements around Dwayne’s past football and wrestling surgeries.',
      ],
      exercisePreferences: [
        'Leg Press & Walking Lunges (joint-sparing leg volume)',
        'Lat Pulldowns & Supported Dumbbell Rows',
        'Seated Dumbbell Press & Tricep Dips',
        'Barbell & Dumbbell Hypertrophy Supersets',
      ],
      linkedLibraryExercises: [
        'Leg Press Machine',
        'Walking Lunges',
        'Lat Pulldown',
        'Dumbbell Rows',
        'Seated Dumbbell Press',
      ],
    },
    nutrition: {
      dietaryStyle: 'Structured High-Protein Precision Meals (5–6 meals/day on set)',
      nutritionFocusTag: 'muscle_building',
      mealPattern: [
        'Meal 1 (Post-Cardio): Steak or eggs, oatmeal, and fruit',
        'Meals 2–4: Cod, chicken, or bison with white/brown rice and greens',
        'Post-Workout: Whey isolate with quick-digesting carbohydrate beverage',
        'Evening Meal: Salmon or cod with complex carbs/greens',
      ],
      meals: {
        breakfast: {
          text: 'Sirloin steak or whole eggs/whites paired with oatmeal and fresh fruit post-cardio.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Weighed portions of cod, bison, or chicken breast with rice and green vegetables.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Grilled salmon or white fish with sweet potato or white rice and steamed broccoli.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Mid-afternoon cod/chicken meal plus post-lift whey isolate protein drink.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Cod', 'Bison/steak', 'Chicken breast', 'Egg whites', 'Jasmine rice', 'Oatmeal'],
      hydrationAndTiming:
        'Uses electrolyte fluids around heavy sweating and precisely weighed portions guided by Dave Rienzi.',
    },
    cheatMeals: {
      cadence: 'Iconic documented Sunday night or milestone cheat meals',
      documentedFavorites: [
        'Giant stacks of banana/chocolate-chip pancakes with peanut butter',
        'Sushi platters & double bacon cheeseburgers',
        'Freshly baked cookies',
      ],
      mindsetNote:
        'Dwayne frames Sunday cheat meals as well-earned metabolic refeeds after six spotless preparation days—never casual mindless snacking.',
    },
    recovery: {
      sleepHabit: 'Balances 4 AM wakeups with strict early sleep windows (~5–6 hrs on shoots, more off-season)',
      recoveryMethods: [
        'Contrast cold tub & infrared heat sessions',
        'Dedicated physical therapy & chiropractor mobility protocols',
      ],
      stressAndMindfulness:
        'Calls early-morning gym time his "Iron Paradise" therapy before studio calls begin.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Directly shared by Dwayne Johnson and coach Dave Rienzi across Muscle & Fitness, Men’s Health, and public training logs.',
    sources: [
      {
        publication: 'Men’s Health / Muscle & Fitness',
        title: 'Dave Rienzi Explains How Dwayne Johnson Trains Safely Past Age 50',
        publishedDate: '2024-03',
        url: 'https://www.menshealth.com/fitness/',
        note: 'Explains tempo control, leg-press injury accommodations, and structured refeeds.',
      },
    ],
  },
  {
    id: 'kareena-kapoor-khan',
    name: 'Kareena Kapoor Khan',
    birthYear: 1980,
    age: 46,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '46-55',
    industry: 'Bollywood',
    category: 'Yoga and flexibility',
    knownFor: 'Laal Singh Chaddha, Crew, signature Surya Namaskar & Rujuta Diwekar partnership',
    fitnessPhilosophy:
      'Rejects fad starvation in favor of home-cooked seasonal Indian food, daily yoga flows, and consistent core conditioning that works sustainably into her late 40s.',
    visualTheme: 'yoga',
    foodVisualTheme: 'indian_thali',
    trainerInfo: {
      primaryTrainer: 'Rujuta Diwekar (Nutrition) & Anshuka Parwani (Yoga/Pilates)',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Sports nutritionist Rujuta Diwekar publicly co-authored nutrition guides featuring Kareena’s exact Indian meals, while Anshuka Parwani regularly leads her Yoga/Pilates flows.',
    },
    workout: {
      splitStyle: 'Ashtanga Yoga (Surya Namaskar progressions) + Functional Pilates + Brisk Walks',
      weeklyFrequency: '5–6 days per week',
      sessionLength: '45–60 min',
      focusAreas: ['Spinal Mobility', 'Core & Pelvic Stability', 'Cardiovascular Endurance', 'Balance'],
      weeklyStructureNote:
        'Rujuta Diwekar and Anshuka Parwani outline a balanced routine combining progressive Surya Namaskars, core stability, and outdoor walks.',
      weeklyStructure: [
        { dayLabel: '3–4 Days/Wk', focus: 'Progressive Surya Namaskar Rounds & Ashtanga Yoga Flows', factType: 'Confirmed Public Record' },
        { dayLabel: '2 Days/Wk', focus: 'Pilates Core Stability & Bodyweight Strength', factType: 'Confirmed Public Record' },
        { dayLabel: 'Daily', focus: 'Brisk Walks & Mindful NEAT Movement', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Famously integrates progressive sets of Surya Namaskars for full-body mobility and endurance.',
        'Pairs Yoga flows with Pilates core stability, bodyweight lunges, and light dumbbells.',
        'Walks outdoors or uses gentle incline walks for consistent daily NEAT.',
      ],
      exercisePreferences: [
        'Surya Namaskar Vinyasa Flows & Cat-Cow Mobility',
        'Plank Hold & Dead Bug Core Work',
        'Bodyweight Squats & Glute Bridges',
        'Pilates Ring & Stability Drills',
      ],
      linkedLibraryExercises: [
        'Cat-Cow Stretch',
        'Childs Pose',
        'Plank Hold',
        'Glute Bridge',
        'Bodyweight Squats',
      ],
    },
    nutrition: {
      dietaryStyle: 'Traditional Local & Seasonal Indian Home Meals (Rujuta Diwekar framework)',
      nutritionFocusTag: 'indian',
      mealPattern: [
        'Morning: Soaked almonds or raisins & banana shortly after waking',
        'Breakfast: Poha, upma, or stuffed paratha with homemade white butter/curd',
        'Lunch: Dal, local seasonal sabzi, rice or jowar/wheat roti with ghee',
        'Evening: Spiced chai or seasonal local fruit',
        'Dinner: Light khichdi, pulao, or dal-rice with ghee',
      ],
      meals: {
        breakfast: {
          text: 'Soaked almonds/banana on waking, followed by poha, upma, or homemade paratha with dahi.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Dal, local seasonal sabzi, roti or rice topped with a teaspoon of homemade ghee.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Simple vegetable khichdi, dahi-chawal, or jowar bhakri with light sabzi.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Afternoon chai with seasonal local fruit (mango/jamun/guava in season) or nuts.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Ghee', 'Dal-chawal', 'Khichdi', 'Soaked almonds', 'Seasonal fruits', 'Homemade curd'],
      hydrationAndTiming:
        'Advocates eating within 20 minutes of waking and avoiding packaged ultra-processed diet bars.',
    },
    cheatMeals: {
      cadence: 'Regular mindful enjoyment of traditional Indian delicacies',
      documentedFavorites: [
        'Makki ki roti, sarson da saag & makhan',
        'Homemade besan ladoo & festive gajar halwa',
        'Artisanal pasta & cheese with friends',
      ],
      mindsetNote:
        'Co-promoted Rujuta Diwekar’s core philosophy: traditional regional foods with ghee are nourishing daily staples, not guilty cheat foods.',
    },
    recovery: {
      sleepHabit: 'Consistent nightly sleep routine & zero late-night crash cardio',
      recoveryMethods: [
        'Restorative yoga (Child’s Pose, gentle inversions, deep breathing)',
        'Post-travel rest days focusing on walks rather than punishing gym sessions',
      ],
      stressAndMindfulness:
        'Emphasizes family dinners, humor, and consistent breath-led yoga rather than scale obsession.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Detailed across Rujuta Diwekar’s published books/columns and Vogue India’s wellness interviews with Kareena Kapoor Khan.',
    sources: [
      {
        publication: 'Vogue India / Rujuta Diwekar Notes',
        title: 'Kareena Kapoor Khan’s Sustainable Indian Diet & Yoga Philosophy',
        publishedDate: '2024-02',
        url: 'https://www.vogue.in/wellness/',
        note: 'Documents ghee, dal-chawal, soaked almonds, and Surya Namaskar routines.',
      },
    ],
  },
  {
    id: 'michael-b-jordan',
    name: 'Michael B. Jordan',
    birthYear: 1987,
    age: 39,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '36-45',
    industry: 'Hollywood',
    category: 'Sports and functional fitness',
    knownFor: 'Creed I–III, Black Panther boxing & athletic hypertrophy',
    fitnessPhilosophy:
      'Marries high-skill boxing footwork with old-school bodybuilding supersets to maintain explosive athletic speed alongside sculpted upper-body density.',
    visualTheme: 'boxing',
    foodVisualTheme: 'clean_bowl',
    trainerInfo: {
      primaryTrainer: 'Corey Calliet',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Celebrity transformation coach Corey Calliet shared Michael’s multi-month Creed I–III camp breakdowns across ESPN, Men’s Health, and GQ.',
    },
    workout: {
      splitStyle: 'Boxing Conditioning + Antagonist Hypertrophy Supersets (5–6 days/week)',
      weeklyFrequency: '5–6 days/week during training camps',
      sessionLength: '60–90 min (split boxing + strength)',
      focusAreas: ['Shoulders & Arms', 'Core Rotation', 'Upper Back', 'Boxing Footwork & Stamina'],
      weeklyStructureNote:
        'Trainer Corey Calliet publicly detailed how boxing conditioning and weightlifting supersets are structured across fight-camp weeks.',
      weeklyStructure: [
        { dayLabel: 'Mon & Thu', focus: 'Heavy Bag Rounds + Chest & Back Supersets', factType: 'Confirmed Public Record' },
        { dayLabel: 'Tue & Fri', focus: 'Sparring Footwork + Shoulders & Arms Density', factType: 'Confirmed Public Record' },
        { dayLabel: 'Wednesday', focus: 'Legs, Sprints & Rotational Core Circuits', factType: 'Confirmed Public Record' },
        { dayLabel: 'Saturday', focus: 'Jump Rope Conditioning & Technical Pad Work', factType: 'Editorial Estimate' },
      ],
      documentedRoutineNotes: [
        'Opens camps with jump rope, heavy bag rounds, shadowboxing, and pad work.',
        'Uses classic push/pull and arm supersets (incline presses, dumbbell rows, curls, push-ups) with tight rest periods.',
        'Finishes sessions with rotational core work (Russian twists, leg raises, planks) to transfer punch torque.',
      ],
      exercisePreferences: [
        'Push-Ups, Bench Press & Dumbbell Press',
        'Dumbbell Rows & Bicep Curls',
        'Russian Twists & Hanging Leg Raises',
        'Heavy Bag Boxing & Jump Rope Intervals',
      ],
      linkedLibraryExercises: [
        'Bench Press',
        'Dumbbell Bicep Curls',
        'Dumbbell Rows',
        'Russian Twists',
        'Push-Ups',
        'Mountain Climbers',
      ],
    },
    nutrition: {
      dietaryStyle: 'Lean 6-Meal Athletic Camp Diet (Clean Protein + Complex Carbs)',
      nutritionFocusTag: 'high_protein',
      mealPattern: [
        'Meal 1: Egg whites, oatmeal, or whole wheat toast',
        'Meals 2–3: Grilled chicken, ground turkey, or salmon with brown rice & asparagus',
        'Pre/Post: Lean protein shake + banana or sweet potato',
        'Dinner: Baked fish and steamed leafy greens',
      ],
      meals: {
        breakfast: {
          text: 'Egg whites paired with oatmeal or whole-grain toast.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled chicken breast or ground turkey with brown rice and asparagus.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Baked salmon or white fish with green vegetables and measured complex carbs.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Protein shakes paired with banana or sweet potato around camp sessions.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Egg whites', 'Grilled chicken', 'Ground turkey', 'Brown rice', 'Asparagus', 'Broccoli'],
      hydrationAndTiming:
        'Drinks ~1 gallon (3.8–4L) of water per day during boxing camps to support high sweat output.',
    },
    cheatMeals: {
      cadence: 'Weekly refeed during camp prep; Philly cheesesteaks & burgers post-shoot',
      documentedFavorites: [
        'Philly cheesesteak & cheeseburgers',
        'Waffles and comfort brunch dishes after filming wraps',
      ],
      mindsetNote:
        'Coach Corey Calliet notes high camp training output allowed structured higher-calorie cheat meals when energy dipped.',
    },
    recovery: {
      sleepHabit: 'Prioritizes 8 hours of uninterrupted recovery sleep during heavy boxing camps',
      recoveryMethods: [
        'Sports massage, ice baths, and wrist/shoulder mobility care',
        'Active shadowboxing recovery rather than maximum intensity every single session',
      ],
      stressAndMindfulness:
        'Relies on music focus, boxing rhythm, and deliberate pacing across long shoot months.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Extensive training camp interviews given directly by trainer Corey Calliet and Michael B. Jordan in Men’s Health & GQ.',
    sources: [
      {
        publication: 'Men’s Health / GQ',
        title: 'How Corey Calliet Built Michael B. Jordan’s Creed III Conditioning & Diet',
        publishedDate: '2023-03',
        url: 'https://www.menshealth.com/fitness/',
        note: 'Detailed breakdown of boxing prep, hypertrophy supersets, and clean 6-meal framework.',
      },
    ],
  },
  {
    id: 'shilpa-shetty-kundra',
    name: 'Shilpa Shetty Kundra',
    birthYear: 1975,
    age: 51,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '46-55',
    industry: 'Bollywood',
    category: 'Yoga and flexibility',
    knownFor: 'Simple Soulful wellness philosophy, longevity yoga, and mindful eating',
    fitnessPhilosophy:
      'Champion of "mindful living over perfection"—practicing Ashtanga & Vinyasa Yoga alongside steady strength work for balanced vitality past age 50.',
    visualTheme: 'yoga',
    foodVisualTheme: 'indian_thali',
    trainerInfo: {
      primaryTrainer: 'Self-Curated Yoga Practice & Functional Strength Coaches (Vinod Channa)',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Publishes structured yoga/core flows on her own Simple Soulful app and authored books detailing posture, breathwork, and sustainable Indian home cooking.',
    },
    workout: {
      splitStyle: 'Yoga & Mobility (3–4 days) + Functional Weight Training (2 days)',
      weeklyFrequency: '5 days per week',
      sessionLength: '45 min',
      focusAreas: ['Spinal Alignment', 'Deep Core Strength', 'Joint Longevity', 'Mind-Breath Control'],
      weeklyStructureNote:
        'Publicly documents splitting her 5-day schedule between Ashtanga/Vinyasa yoga and bodyweight/strength resistance days.',
      weeklyStructure: [
        { dayLabel: 'Mon, Wed & Fri', focus: 'Ashtanga & Vinyasa Yoga Flows + Core Balances', factType: 'Confirmed Public Record' },
        { dayLabel: 'Tue & Thu', focus: 'Functional Strength Training & Posterior Chain Care', factType: 'Confirmed Public Record' },
        { dayLabel: 'Weekend', focus: 'Active Family Walks & Pranayama Breathing', factType: 'Editorial Estimate' },
      ],
      documentedRoutineNotes: [
        'Combines core Yoga asanas (Naukasana, Bhujangasana, Suryanamaskar) with bodyweight and dumbbell strength work.',
        'Targets lower-back decompression and pelvic stability to support long-term posture.',
        'Champions quick 20-minute bodyweight yoga sessions during tight travel schedules.',
      ],
      exercisePreferences: [
        'Surya Namaskar & Boat Pose Core Holds',
        'Cat-Cow & Child’s Pose Mobility',
        'Glute Bridges & Bodyweight Squats',
        'Dumbbell Shoulder & Upper Back Maintenance',
      ],
      linkedLibraryExercises: [
        'Cat-Cow Stretch',
        'Childs Pose',
        'Glute Bridge',
        'Plank Hold',
        'Superman Holds',
      ],
    },
    nutrition: {
      dietaryStyle: 'Home-Cooked Clean Indian Diet (Ghee, Red Rice & Balanced Carbs)',
      nutritionFocusTag: 'indian',
      mealPattern: [
        'Morning: Warm water with aloe/amla juice, brown-sugar ginger tea, eggs or oats/poha',
        'Lunch: Red rice or multi-grain roti, dal, chicken or paneer, and sabzi cooked with ghee',
        'Evening: Herbal tea with roasted makhana or boiled egg sandwich',
        'Dinner: Light vegetable soup, grilled fish/paneer before 7:30–8 PM',
      ],
      meals: {
        breakfast: {
          text: 'Aloe/amla warm water on waking, followed by scrambled eggs, oats, or poha with fruits.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Red rice or multigrain roti with homemade ghee, dal, sabzi, and lean chicken or paneer.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Early light soup and sautéed vegetables or grilled fish/paneer around 7:30 PM.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Evening tea with roasted makhana, nuts, or simple brown-bread egg toast.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Ghee', 'Red rice', 'Amla/aloe juice', 'Dal & sabzi', 'Makhana', 'Grilled fish'],
      hydrationAndTiming:
        'Eats dinners before 8 PM on weekdays and relies on freshly cooked home meals over packaged snacks.',
    },
    cheatMeals: {
      cadence: 'Famous documented "Sunday Binge" videos',
      documentedFavorites: [
        'Jalebi & rabri, gulab jamun, rasmalai',
        'Fresh bakery cakes, brownies, and tiramisu',
      ],
      mindsetNote:
        'Pioneered public guilt-free "Sunday Binge" reels—celebrating Indian sweets and pastries openly once a week after healthy weekdays.',
    },
    recovery: {
      sleepHabit: 'Early sleep routines and morning meditative quiet time',
      recoveryMethods: [
        'Daily Pranayama (Anulom Vilom, Bhramari) & restorative stretches',
        'Gentle core breathing drills post-travel',
      ],
      stressAndMindfulness:
        'Practicing daily gratitude, breathwork, and positive lifestyle mindset popularized in her wellness books.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Directly documented through Shilpa Shetty’s published books, Indian Express columns, and verified yoga channels.',
    sources: [
      {
        publication: 'The Indian Express / NDTV Food',
        title: 'Shilpa Shetty’s Yoga Routine, Wholesome Home Diet and Sunday Binge',
        publishedDate: '2024-06',
        url: 'https://indianexpress.com/article/lifestyle/fitness/',
        note: 'Documents daily yoga recovery, 5-day movement mix, and guilt-free Sunday indulgence.',
      },
    ],
  },
  {
    id: 'hugh-jackman',
    name: 'Hugh Jackman',
    birthYear: 1968,
    age: 58,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '56+',
    industry: 'Hollywood',
    category: 'Fitness and healthy ageing',
    knownFor: 'Wolverine, Deadpool & Wolverine (2024) strength longevity at age 55+',
    fitnessPhilosophy:
      'Prioritizes progressive strength waves, calculated joint recovery, and disciplined feeding windows—proving heavy strength adaptation works intelligently into one’s late 50s.',
    visualTheme: 'strength',
    foodVisualTheme: 'salmon',
    trainerInfo: {
      primaryTrainer: 'David Kingsbury & Beth Lewis',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Coach David Kingsbury published detailed Wolverine training blocks showcasing 4-week progressive overload waves (heavy low-rep compounds paired with higher-rep pump work) and safe shoulder/lower-back management.',
    },
    workout: {
      splitStyle: '4-Week Progressive Overload Wave Split (Heavy Compounds + Hypertrophy)',
      weeklyFrequency: '5 days strength + Broadway/rowing conditioning',
      sessionLength: '60 min',
      focusAreas: ['Upper Back & Shoulders', 'Deadlift & Squat Strength', 'Joint Protection', 'Conditioning'],
      weeklyStructureNote:
        'Coach David Kingsbury published his exact 5-day progressive strength wave paired with band shoulder prehab.',
      weeklyStructure: [
        { dayLabel: 'Monday', focus: 'Bench Press Strength + Upper Chest & Shoulders', factType: 'Confirmed Public Record' },
        { dayLabel: 'Tuesday', focus: 'Barbell Squats + Lower-Body Posterior Chain', factType: 'Confirmed Public Record' },
        { dayLabel: 'Wednesday', focus: 'Rowing Machine Intervals & Weighted Pull-Ups', factType: 'Confirmed Public Record' },
        { dayLabel: 'Thursday', focus: 'Overhead Press + Band Prehab & Arms', factType: 'Confirmed Public Record' },
        { dayLabel: 'Friday', focus: 'Barbell Rows + Deadlift Technique Waves', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Alternates low-rep neural strength sets (3–5 reps on core lifts) with controlled 10–12 rep accessory hypertrophy.',
        'Pairs upper-body pushing with generous rowing and rear-delt pulls to keep shoulders healthy for stage and stunts.',
        'Uses rowing machine intervals and brisk weighted walks for low-impact conditioning.',
      ],
      exercisePreferences: [
        'Barbell Bench Press & Overhead Press',
        'Pull-Ups & Bent-Over Rows',
        'Barbell Squats & Romanian Deadlifts',
        'Resistance Band Pull-Aparts (shoulder prehab)',
      ],
      linkedLibraryExercises: [
        'Bench Press',
        'Overhead Press',
        'Pull-Up or Inverted Rows',
        'Bent-Over Barbell Row',
        'Barbell Squat',
        'Resistance Band Pull-Apart',
      ],
    },
    nutrition: {
      dietaryStyle: '16:8 Intermittent Fasting (Role Prep) with Clean High-Protein Meals',
      nutritionFocusTag: 'high_protein',
      mealPattern: [
        'Fasted Morning Window: Black coffee and water during light morning cardio',
        'Meal 1 (~10:00 AM): Steamed chicken/fish, brown rice, broccoli, and avocado',
        'Afternoon: Oatmeal, lean steak or fish, and complex carbs around lift timing',
        'Final Meal (~6:00 PM): Salmon, sweet potato, and greens',
      ],
      meals: {
        breakfast: {
          text: 'Prep phase: black coffee fasted until 10 AM, then chicken/fish, avocado, and oats.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Steamed chicken or lean steak with brown rice and steamed broccoli.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Baked salmon fillets paired with roasted sweet potato and greens around 6 PM.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Almonds, protein meals, or oat bowls timed strictly inside the 8-hour window during role prep.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Chicken breast', 'White fish/salmon', 'Steak', 'Oats', 'Sweet potato', 'Avocado'],
      hydrationAndTiming:
        'During strict Deadpool & Wolverine blocks he consumed high-volume clean whole food within an 8-hour window rather than sugary shakes.',
    },
    cheatMeals: {
      cadence: 'Relaxed indulgent meals immediately post-wrap & off-season',
      documentedFavorites: [
        'Thick sourdough French toast & pancakes',
        'Artisanal pizza and Tim Tams (Australian biscuits)',
        'Steak frites post-Broadway shows',
      ],
      mindsetNote:
        'Publicly laughed about devouring pancakes and comfort pastries as soon as Wolverine camera wraps end, emphasizing temporary prep vs normal life.',
    },
    recovery: {
      sleepHabit: 'Structured recovery sleep supporting demanding stage/film vocal + physical loads',
      recoveryMethods: [
        'Ice cold plunges & contrast showers post-training',
        'Dedicated band shoulder prehab before every pressing day',
      ],
      stressAndMindfulness:
        'Longtime Transcendental Meditation practitioner citing twice-daily 20-min stillness for mental balance.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Directly documented by Hugh Jackman and trainer David Kingsbury in Men’s Health, Muscle & Fitness, and Late Show interviews.',
    sources: [
      {
        publication: 'Men’s Health UK',
        title: 'How Hugh Jackman & David Kingsbury Built Deadpool & Wolverine Strength at 55+',
        publishedDate: '2024-07',
        url: 'https://www.menshealth.com/uk/building-muscle/',
        note: 'Covers progressive overload wave splits, band shoulder care, and 16:8 nutrition structure.',
      },
    ],
  },
  {
    id: 'jennifer-lopez',
    name: 'Jennifer Lopez',
    birthYear: 1969,
    age: 57,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '56+',
    industry: 'Hollywood',
    category: 'Fitness and healthy ageing',
    knownFor: 'Super Bowl Halftime endurance, dance athletics & longevity past age 55',
    fitnessPhilosophy:
      'Treats fitness as essential daily choreography preparation—protecting skin, energy, and muscle endurance through clean hydration, full sleep, and caffeine/alcohol elimination.',
    visualTheme: 'longevity',
    foodVisualTheme: 'clean_bowl',
    trainerInfo: {
      primaryTrainer: 'Dodd Romero & Tracy Anderson',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'New York trainer Dodd Romero handles heavy circuit resistance training when filming, while Tracy Anderson oversees light-weight high-rep dance/sculpt endurance.',
    },
    workout: {
      splitStyle: 'Dance Choreography + Circuit Resistance + Core Endurance (4–5 days/week)',
      weeklyFrequency: '4–5 days/week alternating weights and dance/sculpt',
      sessionLength: '45–60 min',
      focusAreas: ['Lower-Body & Glutes', 'Core Stiffness', 'Muscular Endurance', 'Dance Stamina'],
      weeklyStructureNote:
        'Trainer Dodd Romero shared her rotating 4-to-5 day circuit schedule; exact weekly order adapts around choreography rehearsals.',
      weeklyStructure: [
        { dayLabel: '2–3 Days/Wk', focus: 'Dodd Romero Circuit Resistance (Rows, Planks, Lunges)', factType: 'Confirmed Public Record' },
        { dayLabel: '2 Days/Wk', focus: 'Dance Choreography Rehearsals & Light-Weight Sculpt', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'With Dodd Romero: rotates suspended rows, planks, weighted lunges, and overhead shoulder work in brisk 45-min circuits.',
        'With Tracy Anderson: pairs light dumbbell pulses and dance cardio for small-stabilizer endurance.',
        'Changes exercise patterns regularly between tours to prevent repetitive strain.',
      ],
      exercisePreferences: [
        'Walking & Reverse Lunges + Glute Bridges',
        'Push-Ups & Suspended/Inverted Rows',
        'Hanging Leg Raises & Plank Holds',
        'High-Energy Dance Rehearsals',
      ],
      linkedLibraryExercises: [
        'Walking Lunges',
        'Glute Bridge',
        'Push-Ups',
        'Pull-Up or Inverted Rows',
        'Plank Hold',
      ],
    },
    nutrition: {
      dietaryStyle: 'Clean Whole-Food Diet (Strictly Zero Caffeine & Zero Alcohol)',
      nutritionFocusTag: 'fat_loss',
      mealPattern: [
        'Morning: Fresh berry/protein smoothie with decaf coffee',
        'Lunch: Kale/broccoli salad with salmon or chicken and pumpkin seeds',
        'Snack: Fresh apple/berries and water',
        'Dinner: Lean pork or chicken with quinoa and roasted sweet potatoes',
      ],
      meals: {
        breakfast: {
          text: 'Berry protein smoothie blended with spinach or yogurt alongside decaf coffee.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Finely chopped kale and broccoli salad with grilled salmon, queso, and pumpkin seeds.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Grilled chicken breast or lean pork with quinoa and baked sweet potatoes.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Fresh fruits, crisp raw vegetables, and cold filtered water between rehearsals.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Salmon', 'Kale & broccoli', 'Quinoa', 'Egg whites', 'Berries', 'Sweet potatoes'],
      hydrationAndTiming:
        'Consistently states she avoids alcohol, smoking, and caffeine while hydrating heavily with cold water before and after rehearsals.',
    },
    cheatMeals: {
      cadence: 'Occasional balanced comfort treats with family',
      documentedFavorites: [
        'Chocolate chip cookies',
        'Puerto Rican rice & beans (arroz con gandules) at family gatherings',
      ],
      mindsetNote:
        'Publicly notes she enjoys chocolate chip cookies occasionally without strict restriction while keeping alcohol and caffeine out.',
    },
    recovery: {
      sleepHabit: 'Famous public rule: targets 7–9 hours minimum (ideally 8–10 on rest days)',
      recoveryMethods: [
        'Daily meditation affirmations and breath focus',
        'Consistent hydration & gentle post-rehearsal stretching',
      ],
      stressAndMindfulness:
        'Credited 20 minutes of quiet morning meditation and prioritizing sleep over late nights as her top youthfulness habit.',
    },
    confidenceLevel: 'Moderate — Editorial Coverage',
    confidenceRationale:
      'Compiled from interviews by Dodd Romero in Oprah Magazine / Us Weekly and J.Lo’s documented InStyle & People wellness interviews.',
    sources: [
      {
        publication: 'Us Weekly / People',
        title: 'Dodd Romero Details Jennifer Lopez’s Workout Circuits & Hydration Rules',
        publishedDate: '2023-07',
        url: 'https://www.people.com/health/',
        note: 'Covers 7-glass daily water minimum, zero alcohol/caffeine, and alternating trainers.',
      },
    ],
  },
  {
    id: 'virat-kohli',
    name: 'Virat Kohli',
    birthYear: 1988,
    age: 38,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '36-45',
    industry: 'Bollywood',
    category: 'Sports and functional fitness',
    knownFor: 'Transforming Indian cricket athletic conditioning & plant-forward clean nutrition',
    fitnessPhilosophy:
      'Treats fitness as non-negotiable athletic longevity—prioritizing explosive lower-body power, repeatable sprint recovery, and ultra-clean boiled/steamed digestion for high match stamina.',
    visualTheme: 'conditioning',
    foodVisualTheme: 'clean_bowl',
    trainerInfo: {
      primaryTrainer: 'Shanker Basu (Former S&C Coach) & National Team S&C Staff',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Strength & conditioning coach Shanker Basu publicly credited Olympic lifting variations, clean pulls, and strict sleep/diet discipline for Kohli’s decade-long sprint and recovery jump.',
    },
    workout: {
      splitStyle: 'Power & Strength Lifts + High-Speed Sprint & Agility Conditioning',
      weeklyFrequency: '5–6 days per week in non-travel blocks',
      sessionLength: '60–75 min',
      focusAreas: ['Explosive Lower Body', 'Athletic Core Power', 'Repeat Sprint Stamina', 'Hip/Ankle Mobility'],
      weeklyStructureNote:
        'Programmed around international match calendars: explosive barbell strength on non-match days and mobility/recovery flushing around travel.',
      weeklyStructure: [
        { dayLabel: 'Power Days (2x/wk)', focus: 'Goblet/Barbell Squats, Trap/RDL Hinges & Box Explosive Jumps', factType: 'Confirmed Public Record' },
        { dayLabel: 'Upper & Core Days', focus: 'Pull-Ups, Dumbbell Rows, Overhead Presses & Planks', factType: 'Confirmed Public Record' },
        { dayLabel: 'Match Prep Days', focus: 'Yo-Yo Shuttle Conditioning & Active Hip Mobility', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Emphasizes clean pulls, weighted lunges, squats, and explosive lower-body force over mirror isolation curls.',
        'Builds aerobic/anaerobic repeat-sprint capacity for long matches in high Indian heat.',
        'Modulates gym volume sharply during tournament travel to protect joints and CNS readiness.',
      ],
      exercisePreferences: [
        'Barbell & Goblet Squats + Bulgarian Split Squats',
        'Romanian Deadlifts & Kettlebell Swings',
        'Pull-Ups & Dumbbell Rows',
        'High Knees & Agility Conditioning',
      ],
      linkedLibraryExercises: [
        'Barbell Squat',
        'Bulgarian Split Squats',
        'Romanian Deadlift',
        'Kettlebell Swing',
        'Pull-Up or Inverted Rows',
      ],
    },
    nutrition: {
      dietaryStyle: 'Plant-Forward / Vegetarian-Leaning Steamed Whole-Food Nutrition (Zero Fried/Refined Sugar)',
      nutritionFocusTag: 'vegetarian',
      mealPattern: [
        'Breakfast: Egg whites/plant protein scramble, spinach, quinoa or gluten-free toast with black coffee',
        'Lunch: Boiled/steamed vegetables, quinoa or lentil bowls, tofu/soya protein with minimal oil',
        'Dinner: Light steamed greens, vegetable broth/soup, and easy-digesting plant protein',
      ],
      meals: {
        breakfast: {
          text: 'Spinach scramble or whole-grain/millet toast with black coffee and nuts.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Steamed vegetables, tofu/mock-protein or dal-quinoa bowl cooked with minimal spices/oil.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Steamed greens, vegetable soup, and light plant-based protein early in the evening.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Almonds, black coffee, papaya/melon fruit bowls, and electrolyte hydration.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Steamed greens', 'Tofu & lentils', 'Quinoa', 'Almonds', 'Black coffee', 'Papaya'],
      hydrationAndTiming:
        'Publicly prioritizes Alkaline/mineral hydration and eating nearly 90% steamed or lightly grilled food during active seasons.',
    },
    cheatMeals: {
      cadence: 'Rare off-season treats; famously misses Delhi street food favorites',
      documentedFavorites: [
        'Delhi-style Chole Bhature (famous documented favorite)',
        'Butter chicken / rajma chawal from childhood (now enjoyed rarely in off-season)',
      ],
      mindsetNote:
        'Explicitly shared in interviews that his beloved Ram’s Chole Bhature in Delhi remains an occasional sentimental cheat only on true breaks.',
    },
    recovery: {
      sleepHabit: 'Strictly protects 7.5–8 hours of sleep even across IPL and international tours',
      recoveryMethods: [
        'Cryotherapy / ice baths and contrast showers after long innings',
        'World’s Greatest Stretch & hip mobility before field warm-ups',
      ],
      stressAndMindfulness:
        'Practices morning meditation, gratitude, and mental compartmentalization between matches.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'First-person interviews (Breakfast with Champions, Star Sports, GQ India) and trainer Shanker Basu’s published S&C breakdowns.',
    sources: [
      {
        publication: 'GQ India / Star Sports Interview',
        title: 'Virat Kohli on Going Plant-Forward, Steamed Meals and S&C Longevity',
        publishedDate: '2024-03',
        url: 'https://www.gqindia.com/live-well/',
        note: 'Confirms dietary transition, zero refined sugar, steamed cooking, and sleep habits.',
      },
    ],
  },
  {
    id: 'tom-holland',
    name: 'Tom Holland',
    birthYear: 1996,
    age: 30,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '18-35',
    industry: 'Hollywood',
    category: 'Lean and athletic fitness',
    knownFor: 'Spider-Man franchise, Uncharted, gymnastics & lean calisthenics conditioning',
    fitnessPhilosophy:
      'Built on childhood gymnastics, dance agility, and compact circuit density—staying wire-ready, explosive, and lean rather than bulky.',
    visualTheme: 'boxing',
    foodVisualTheme: 'oats_eggs',
    trainerInfo: {
      primaryTrainer: 'George Ashwell & Duffy Gaver',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Trainer George Ashwell published Spider-Man circuit protocols pairing bodyweight gymnastics skills with boxing, EMS stimulation, and dumbbell hypertrophy.',
    },
    workout: {
      splitStyle: 'Calisthenics + Boxing Conditioning + Lean Hypertrophy (4–5 days/week)',
      weeklyFrequency: '4–5 days/week',
      sessionLength: '45–60 min',
      focusAreas: ['Bodyweight Relative Strength', 'Core & Rotations', 'Agile Legs', 'Upper Back'],
      weeklyStructureNote:
        'George Ashwell’s Spider-Man training notes confirm mixing bodyweight skill mastery with metabolic circuit work and compound lifting.',
      weeklyStructure: [
        { dayLabel: 'Day 1', focus: 'Pull-Ups, Dips, Push-Up Variations & Core Circuits', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 2', focus: 'Boxing Pad Work & Explosive Jump Squats', factType: 'Confirmed Public Record' },
        { dayLabel: 'Day 3', focus: 'Full-Body Dumbbell Strength & Split Squats', factType: 'Editorial Estimate' },
        { dayLabel: 'Day 4–5', focus: 'Gymnastics Mobility, Acrobatic Stunts & Conditioning', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'High-rep bodyweight mastery: weighted dips, strict pull-ups, pike push-ups, and plank transitions.',
        'Uses boxing bag rounds and mountain climber circuits to stay agile during stunt schedules.',
        'Blends compound dumbbell hypertrophy when adding lean muscle for roles like Uncharted.',
      ],
      exercisePreferences: [
        'Pull-Ups, Tricep Dips & Decline Push-Ups',
        'Jump Squats & Bulgarian Split Squats',
        'Hanging Leg Raises & Plank to Push-Up',
        'Gymnastics Handstands & Boxing Conditioning',
      ],
      linkedLibraryExercises: [
        'Pull-Up or Inverted Rows',
        'Tricep Dips',
        'Decline Push-Ups',
        'Plank to Push-Up',
        'Jump Squats',
      ],
    },
    nutrition: {
      dietaryStyle: 'Balanced Moderate-Surplus Whole Food Diet (Role-Adjusted Portions)',
      nutritionFocusTag: 'high_protein',
      mealPattern: [
        'Breakfast: Scrambled or poached eggs with avocado toast or porridge',
        'Lunch: Chicken breast or salmon with rice and roasted veggies',
        'Dinner: Steak or fish with sweet potato and greens',
      ],
      meals: {
        breakfast: {
          text: 'Eggs with avocado on sourdough toast or oatmeal with berries.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled chicken breast or turkey wrap with quinoa and mixed greens.',
          factType: 'Editorial Estimate',
        },
        dinner: {
          text: 'Baked salmon or grilled steak alongside roasted sweet potato and broccoli.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Protein smoothies, nuts, and fresh fruit during long stunt rehearsal days.',
          factType: 'Editorial Estimate',
        },
      },
      stapleFoods: ['Eggs', 'Oats', 'Chicken breast', 'Salmon', 'Sweet potato', 'Avocado'],
      hydrationAndTiming:
        'Publicly discussed cutting alcohol completely for long stretches and focusing on hydration around physically exhausting stunt days.',
    },
    cheatMeals: {
      cadence: 'Relaxed weekend meals with family and British classics',
      documentedFavorites: [
        'Sunday roast & Yorkshire puddings',
        'Fish and chips & bacon sandwiches off prep',
      ],
      mindsetNote:
        'Keeps eating pragmatic: dials clean calories up during muscle-building shoots and enjoys home-cooked British comfort meals off duty.',
    },
    recovery: {
      sleepHabit: 'Targets 7.5–8 hours sleep + active recovery walks with his dog',
      recoveryMethods: [
        'Physiotherapy soft-tissue work after wire-harness stunts',
        'Daily shoulder & thoracic spine decompression stretches',
      ],
      stressAndMindfulness:
        'Publicly credits sobriety, golf outdoors, and stepping away from social media for calmer mental health.',
    },
    confidenceLevel: 'Moderate — Editorial Coverage',
    confidenceRationale:
      'Grounded in George Ashwell’s Men’s Health UK training breakdowns and Tom Holland’s candid wellness interviews; exact daily meals outside prep are summarized.',
    sources: [
      {
        publication: 'Men’s Health UK',
        title: 'Inside Tom Holland’s Spider-Man & Uncharted Workout Circuit',
        publishedDate: '2022-02',
        url: 'https://www.menshealth.com/uk/building-muscle/',
        note: 'Documents calisthenics, boxing, dumbbell circuits, and lean athleticism philosophy.',
      },
    ],
  },
  {
    id: 'disha-patani',
    name: 'Disha Patani',
    birthYear: 1992,
    age: 34,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '18-35',
    industry: 'Bollywood',
    category: 'Strength and muscle building',
    knownFor: 'Malang, Baaghi 2, viral hip thrusts, gymnastics & MMA conditioning',
    fitnessPhilosophy:
      'Blends serious heavy barbell compound strength with explosive kickboxing and acrobatic flexibility—embracing visible athletic muscle without fear of lifting heavy.',
    visualTheme: 'strength',
    foodVisualTheme: 'oats_eggs',
    trainerInfo: {
      primaryTrainer: 'Rajendra Dhole (Strength) & Rakesh Yadav (Gymnastics/MMA)',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Both strength trainer Rajendra Dhole and gymnastics coach Rakesh Yadav share her heavy hip thrusts, deadlifts, and backflip progressions regularly.',
    },
    workout: {
      splitStyle: 'Split Strength Lifting + Evening Kickboxing / Gymnastics (5–6 days/week)',
      weeklyFrequency: '5–6 days per week',
      sessionLength: '60 min',
      focusAreas: ['Glutes & Hamstrings', 'Back Strength', 'Explosive Kicks', 'Core Stability'],
      weeklyStructureNote:
        'Publicly documents separating heavy strength lifting (glutes/hinges/upper body) from kickboxing and gymnastics sessions.',
      weeklyStructure: [
        { dayLabel: '2–3 Days/Wk', focus: 'Heavy Lower Body (Squats, RDLs, Glute Bridges, Split Squats)', factType: 'Confirmed Public Record' },
        { dayLabel: '2 Days/Wk', focus: 'Upper-Body Pull/Push + Core Work', factType: 'Confirmed Public Record' },
        { dayLabel: '2 Days/Wk', focus: 'MMA Kickboxing Pads, Backflips & Hip Mobility', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Regularly demonstrates heavy barbell squats, Romanian deadlifts, and hip thrusts with clean form.',
        'Pairs resistance sessions with MMA pad work and tumbling agility.',
        'Alternates demanding lower-body days with upper-body rows and core control.',
      ],
      exercisePreferences: [
        'Romanian Deadlifts & Barbell Squats',
        'Glute Bridges & Bulgarian Split Squats',
        'Pull-Up Progressions & Dumbbell Rows',
        'Kickboxing & Jump Squats',
      ],
      linkedLibraryExercises: [
        'Romanian Deadlift',
        'Barbell Squat',
        'Glute Bridge',
        'Bulgarian Split Squats',
        'Dumbbell Rows',
      ],
    },
    nutrition: {
      dietaryStyle: 'High-Protein Clean Meals with Flexible Weekend Refeeds',
      nutritionFocusTag: 'muscle_building',
      mealPattern: [
        'Breakfast: Egg whites/eggs, whole wheat toast, or oats with fresh fruit',
        'Lunch: Grilled chicken breast or fish with steamed rice and salad',
        'Dinner: Clean protein bowl with light carbs or stir-fried veggies',
      ],
      meals: {
        breakfast: {
          text: 'Two to three eggs with multigrain toast or oats and fresh fruit.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled chicken breast or steamed fish with brown rice and green salad.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Lean chicken or fish protein with sautéed seasonal vegetables.',
          factType: 'Editorial Estimate',
        },
        snacks: {
          text: 'Almonds, protein smoothie, or fresh fruit before gymnastics practice.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Eggs', 'Chicken breast', 'Fish', 'Brown rice', 'Almonds', 'Seasonal fruit'],
      hydrationAndTiming:
        'Avoids crash fasting before heavy lift days, prioritizing sufficient carbs/protein to fuel strength sessions.',
    },
    cheatMeals: {
      cadence: 'Weekly weekend cheat meal openly shared on social reels',
      documentedFavorites: [
        'Pizza slices & glazed pastries',
        'Chole bhature & chocolate desserts',
      ],
      mindsetNote:
        'Openly celebrates enjoying high-calorie weekend meals after putting in heavy gym & MMA hours all week.',
    },
    recovery: {
      sleepHabit: 'Prioritizes 7.5–8 hours of sleep for CNS recovery after heavy lifting',
      recoveryMethods: [
        'Dynamic split stretching and hip-flexor release drills',
        'Rest days off heavy barbell loading between film shoots',
      ],
      stressAndMindfulness:
        'Uses dance, kickboxing bags, and caring for her rescue pets to decompress.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Backed by trainer Rajendra Dhole’s interviews and Disha’s own verified training footage in GQ India and Vogue.',
    sources: [
      {
        publication: 'Vogue India / GQ India',
        title: 'Disha Patani’s Heavy Lifting, MMA Routine and Weekend Cheat Meals',
        publishedDate: '2024-05',
        url: 'https://www.vogue.in/wellness/',
        note: 'Covers hip-hinge strength focus, kickboxing, and balanced clean-vs-cheat routine.',
      },
    ],
  },
  {
    id: 'sara-ali-khan',
    name: 'Sara Ali Khan',
    birthYear: 1995,
    age: 31,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '18-35',
    industry: 'Bollywood',
    category: 'Fat loss and conditioning',
    knownFor: 'Sustainable weight loss transformation while managing PCOS',
    fitnessPhilosophy:
      'Shows that gradual, hormonal-friendly consistency—pairing Pilates, functional conditioning, and non-extreme portion nutrition—beats crash starvation when managing PCOS.',
    visualTheme: 'conditioning',
    foodVisualTheme: 'clean_bowl',
    trainerInfo: {
      primaryTrainer: 'Namrata Purohit (Pilates) & Siddhant Bhargava (Nutrition)',
      disclosureStatus: 'Publicly Disclosed',
      trainerNotes:
        'Pilates specialist Namrata Purohit frequently coaches Sara through low-impact core/resistance conditioning, alongside nutritionist Siddhant Bhargava’s structured macro plans.',
    },
    workout: {
      splitStyle: 'Pilates Core + Functional Conditioning + Brisk Incline Cardio',
      weeklyFrequency: '5–6 days per week',
      sessionLength: '45–60 min',
      focusAreas: ['Metabolic Conditioning', 'Core Stability', 'Lower-Body Endurance', 'Joint-Friendly Cardio'],
      weeklyStructureNote:
        'Namrata Purohit documented mixing Pilates Reformer days with high-energy functional circuits, swimming, and incline walks.',
      weeklyStructure: [
        { dayLabel: '3 Days/Wk', focus: 'Namrata Purohit Pilates Core & Lower-Body Control', factType: 'Confirmed Public Record' },
        { dayLabel: '2 Days/Wk', focus: 'Functional Conditioning (Mountain Climbers, Lunges, Rows)', factType: 'Confirmed Public Record' },
        { dayLabel: 'Active Days', focus: 'Swimming, Cycling, or Brisk Cardio Walks', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Built endurance gradually from beginner brisk walks into multi-round functional circuits.',
        'Relies on Reformer Pilates and bodyweight stability drills to maintain posture and lean tone.',
        'Chooses sustainable daily cardio (swimming/walks) rather than punishing extreme bootcamps.',
      ],
      exercisePreferences: [
        'Pilates Core & Plank to Push-Up',
        'Reverse Lunges & Bodyweight Squats',
        'Mountain Climbers & Burpees (Scaled)',
        'Swimming & Brisk Conditioning Walks',
      ],
      linkedLibraryExercises: [
        'Reverse Lunges',
        'Bodyweight Squats',
        'Mountain Climbers',
        'Plank to Push-Up',
        'Glute Bridge',
      ],
    },
    nutrition: {
      dietaryStyle: 'PCOS-Considerate Whole Food Protein & High-Fiber Indian/Continental Diet',
      nutritionFocusTag: 'fat_loss',
      mealPattern: [
        'Breakfast: Egg whites or besan chilla / oats with black coffee',
        'Lunch: Grilled chicken or home-style dal, roti, and green sabzi with cucumber salad',
        'Dinner: Clear soup, grilled protein or boiled egg whites with sautéed vegetables',
      ],
      meals: {
        breakfast: {
          text: 'Egg whites with toast or besan chilla, fruit, and black coffee.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Grilled chicken breast or home-cooked dal, minimal-oil sabzi, and fresh salad.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Early light dinner of soup, sautéed vegetables, and grilled fish/chicken or paneer.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Greek yogurt with fruit, soaked nuts, or roasted chana/makhana.',
          factType: 'Editorial Estimate',
        },
      },
      stapleFoods: ['Egg whites', 'Grilled chicken', 'Cucumber salad', 'Moong chilla', 'Black coffee', 'Greek yogurt'],
      hydrationAndTiming:
        'Switched away from sugary drinks and ultra-processed pizza/fast food toward home-style protein and steady hydration.',
    },
    cheatMeals: {
      cadence: 'Occasional balanced indulgence; transparent about past lifestyle habits',
      documentedFavorites: [
        'Momos & pizza on occasional treat days',
        'Dark chocolate and homemade desserts',
      ],
      mindsetNote:
        'Openly speaks about managing PCOS cravings calmly through nutritious everyday meals rather than extreme deprivation.',
    },
    recovery: {
      sleepHabit: 'Targets consistent 7–8 hours sleep to regulate stress hormones and recovery',
      recoveryMethods: [
        'Gentle Pilates stretching and outdoor leisure walks',
        'Yoga & deep diaphragmatic breathing',
      ],
      stressAndMindfulness:
        'Credits humor, honest self-acceptance about body changes, and steady habits for staying grounded.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Repeatedly shared in Sara’s direct interviews (Koffee with Karan, Vogue India, Ranveer Show) and Namrata Purohit’s coaching notes.',
    sources: [
      {
        publication: 'Vogue India / Indian Express',
        title: 'Sara Ali Khan on Sustainable PCOS Weight Loss with Pilates and Balanced Meals',
        publishedDate: '2023-11',
        url: 'https://www.vogue.in/wellness/',
        note: 'Covers gradual conditioning transition, Pilates mix, and home-style protein meals.',
      },
    ],
  },
  {
    id: 'milind-soman',
    name: 'Milind Soman',
    birthYear: 1965,
    age: 61,
    ageVerifiedDate: VERIFIED_DATE,
    ageGroup: '56+',
    industry: 'Bollywood',
    category: 'Fitness and healthy ageing',
    knownFor: 'Ironman endurance athlete, marathoner & minimalist calisthenics past age 60',
    fitnessPhilosophy:
      'Proves you do not need expensive gym machines to thrive past 60—building effortless daily vitality through barefoot running, push-ups, swimming, fresh fruit, and simple home meals.',
    visualTheme: 'longevity',
    foodVisualTheme: 'indian_breakfast',
    trainerInfo: {
      primaryTrainer: 'Self-Directed (Competitive Swimming Background)',
      disclosureStatus: 'Self-Directed / Team-Supported',
      trainerNotes:
        'Former national-level swimmer who designs his own ultra-minimalist bodyweight, Surya Namaskar, and endurance running routines.',
    },
    workout: {
      splitStyle: 'Minimalist Daily Calisthenics + Endurance Running / Swimming (15–40 min/day)',
      weeklyFrequency: 'Daily active movement (low-burnout micro-sessions)',
      sessionLength: '15–30 min bodyweight + endurance runs 2–4x/wk',
      focusAreas: ['Cardiovascular Endurance', 'Core & Push-Up Stamina', 'Joint Longevity', 'Posture'],
      weeklyStructureNote:
        'Publicly states he avoids heavy gym splits completely in favor of short daily bodyweight sets paired with running and swimming.',
      weeklyStructure: [
        { dayLabel: 'Daily Habit', focus: 'Push-Ups, Plank Holds, Surya Namaskar & Mobility', factType: 'Confirmed Public Record' },
        { dayLabel: '3–4 Days/Wk', focus: 'Outdoor Running (5–15 km) or Pool/Open-Water Swimming', factType: 'Confirmed Public Record' },
      ],
      documentedRoutineNotes: [
        'Breaks push-ups and planks into accessible high-consistency daily sets rather than exhausting 2-hour workouts.',
        'Runs outdoors regularly to maintain VO2 max and cardiovascular youthfulness past age 60.',
        'Prioritizes natural joint alignment and pain-free full range of motion.',
      ],
      exercisePreferences: [
        'Push-Ups & Plank Holds',
        'Surya Namaskar & Hip Flexor Stretches',
        'Bodyweight Squats & Pull-Ups',
        'Barefoot Running & Open Swimming',
      ],
      linkedLibraryExercises: [
        'Push-Ups',
        'Plank Hold',
        'Bodyweight Squats',
        'Cat-Cow Stretch',
        'Hip Flexor Stretch',
      ],
    },
    nutrition: {
      dietaryStyle: 'Simple Fruit-Forward Vegetarian Home Cooking (Zero Packaged Foods)',
      nutritionFocusTag: 'indian',
      mealPattern: [
        'Morning: Generous seasonal fruits (papaya, banana, melon) + dry fruits',
        'Lunch: Classic dal, rice or roti, seasonal sabzi cooked with ghee',
        'Evening: Herbal tea or fresh jaggery snack',
        'Dinner: Early light khichdi or vegetable sabzi before sunset/7:30 PM',
      ],
      meals: {
        breakfast: {
          text: 'Fresh seasonal fruit platter (papaya, watermelon, bananas) with soaked nuts.',
          factType: 'Confirmed Public Record',
        },
        lunch: {
          text: 'Simple Indian thali of dal, rice or roti, seasonal vegetables, and homemade ghee.',
          factType: 'Confirmed Public Record',
        },
        dinner: {
          text: 'Very light early dinner of vegetable khichdi or greens before 7:30 PM.',
          factType: 'Confirmed Public Record',
        },
        snacks: {
          text: 'Herbal infusion, nuts, or occasional jaggery-based homemade bite.',
          factType: 'Confirmed Public Record',
        },
      },
      stapleFoods: ['Seasonal fruits', 'Dal-chawal', 'Khichdi', 'Ghee', 'Almonds', 'Jaggery'],
      hydrationAndTiming:
        'Publicly avoids refined sugar, packaged soft drinks, and restaurant ultra-processed snacks while keeping dinners light and early.',
    },
    cheatMeals: {
      cadence: 'Enjoys traditional home sweets in small portions without label obsession',
      documentedFavorites: [
        'Homemade besan ladoo & jaggery sweets',
        'Puran poli and festive Indian snacks',
      ],
      mindsetNote:
        'Believes a fitness routine should make daily life feel lighter and happier—never stressed over occasional homemade sweets.',
    },
    recovery: {
      sleepHabit: 'Sleeps early (~10 PM) and wakes naturally with daylight',
      recoveryMethods: [
        'Daily gentle stretching and walking rather than forced intensity on tired days',
        'Breathing outdoors and limiting screen exposure late at night',
      ],
      stressAndMindfulness:
        'Advocates joy-first movement—treating running, trekking, and push-ups as lifelong play.',
    },
    confidenceLevel: 'High — Direct Interview / Trainer Book',
    confidenceRationale:
      'Directly shared across Milind Soman’s memoir "Made in India", Vogue India, and Curly Tales wellness interviews.',
    sources: [
      {
        publication: 'Vogue India / Hindustan Times',
        title: 'Milind Soman on Minimalist Push-Ups, Fruit Mornings and Ageing Strong at 60+',
        publishedDate: '2025-02',
        url: 'https://www.hindustantimes.com/lifestyle/health/',
        note: 'Confirms no-gym bodyweight routine, fruit breakfast, and simple Indian lunches.',
      },
    ],
  },
];

export function filterCelebrityLibrary(params: {
  query: string;
  industry: 'All' | CelebrityIndustry;
  category: 'All' | CelebrityCategory;
  ageGroup: 'All' | CelebrityAgeGroup;
  savedOnly: boolean;
  savedIds: string[];
}): CelebrityProfile[] {
  const q = params.query.trim().toLowerCase();
  return CELEBRITY_FITNESS_LIBRARY.filter(profile => {
    if (params.industry !== 'All' && profile.industry !== params.industry) return false;
    if (params.category !== 'All' && profile.category !== params.category) return false;
    if (params.ageGroup !== 'All' && profile.ageGroup !== params.ageGroup) return false;
    if (params.savedOnly && !params.savedIds.includes(profile.id)) return false;
    if (!q) return true;
    const haystack = [
      profile.name,
      profile.industry,
      profile.category,
      profile.knownFor,
      profile.trainerInfo.primaryTrainer,
      profile.fitnessPhilosophy,
      ...profile.workout.focusAreas,
      ...profile.workout.exercisePreferences,
      ...profile.nutrition.stapleFoods,
      ...profile.cheatMeals.documentedFavorites,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function buildCelebrityWorkoutBlueprint(profile: CelebrityProfile): Workout {
  const exercises: Exercise[] = profile.workout.linkedLibraryExercises
    .map(name => EXERCISE_BY_NAME[name])
    .filter((spec): spec is NonNullable<typeof spec> => Boolean(spec))
    .map((spec): Exercise => ({
      name: spec.name,
      sets: spec.category === 'mobility' || spec.category === 'core' ? 3 : 4,
      reps: spec.prescription || '10-12 reps',
      rest: spec.category === 'mobility' ? '30 sec' : '60 sec',
      category: spec.category === 'cardio' ? 'conditioning' : spec.category,
      muscle_groups: spec.primaryMuscles,
      equipment: spec.requiredEquipment,
      difficulty: spec.difficulty.toLowerCase(),
      instructions: [
        `Adapted safely from ${profile.name}’s documented ${profile.category.toLowerCase()} approach.`,
        ...spec.movementSequence.slice(0, 2),
      ],
    }));

  const fallbackExercises: Exercise[] =
    exercises.length > 0
      ? exercises
      : [
          {
            name: 'Goblet Squat',
            sets: 3,
            reps: '10-12 reps',
            rest: '60 sec',
            category: 'lower_body',
            muscle_groups: ['Quads', 'Glutes'],
          },
          {
            name: 'Push-Ups',
            sets: 3,
            reps: '10-12 reps',
            rest: '60 sec',
            category: 'upper_body',
            muscle_groups: ['Chest', 'Triceps'],
          },
          {
            name: 'Plank Hold',
            sets: 3,
            reps: '30-45 sec',
            rest: '45 sec',
            category: 'core',
            muscle_groups: ['Core'],
          },
        ];

  const mappedGoal =
    profile.category === 'Strength and muscle building'
      ? 'muscle_gain'
      : profile.category === 'Fat loss and conditioning'
      ? 'fat_loss'
      : profile.category === 'Yoga and flexibility'
      ? 'mobility'
      : 'athletic_performance';

  return {
    id: `celeb-plan-${profile.id}`,
    name: `${profile.name} Inspired · ${profile.category}`,
    type: profile.category.toLowerCase().includes('yoga') ? 'mobility' : 'strength',
    description: `Inspired by ${profile.name}’s publicly documented ${profile.workout.splitStyle}. Scale loads and sets to your own recovery & fitness level.`,
    duration_min: 45,
    difficulty: 'intermediate',
    equipment: ['dumbbells', 'bodyweight'],
    location: 'gym',
    goal_category: mappedGoal,
    exercises: fallbackExercises,
    is_rescue: false,
    rescue_duration_min: null,
    created_at: new Date().toISOString(),
  };
}
