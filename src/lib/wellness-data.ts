export interface WellnessExercise {
  name: string;
  description: string;
  duration: string;
  category: 'neck' | 'posture' | 'face' | 'breathing' | 'habits';
  instructions: string[];
}

export const WELLNESS_EXERCISES: WellnessExercise[] = [
  // Neck mobility
  {
    name: 'Neck Rolls',
    description: 'Gentle circular movements to release neck tension',
    duration: '2 min',
    category: 'neck',
    instructions: [
      'Sit or stand with your spine straight and shoulders relaxed',
      'Slowly tilt your head to the right, bringing your ear toward your shoulder',
      'Roll your chin down toward your chest, then to the left',
      'Complete 5 slow rolls in each direction',
      'Never force the movement — keep it gentle and controlled',
    ],
  },
  {
    name: 'Chin Tucks',
    description: 'Strengthen deep neck flexors for better posture',
    duration: '3 min',
    category: 'neck',
    instructions: [
      'Sit upright and look straight ahead',
      'Gently draw your chin straight back as if making a double chin',
      'Hold for 3 seconds, then release',
      'Repeat 10 times',
      'Keep your eyes level — do not tilt your head up or down',
    ],
  },
  {
    name: 'Neck Side Stretch',
    description: 'Stretch the muscles along the sides of your neck',
    duration: '2 min',
    category: 'neck',
    instructions: [
      'Sit tall and place your right hand on your head',
      'Gently pull your right ear toward your right shoulder',
      'Hold for 15 seconds, feeling the stretch on the left side',
      'Switch sides and repeat 3 times each',
    ],
  },

  // Posture exercises
  {
    name: 'Wall Angels',
    description: 'Improve shoulder mobility and postural awareness',
    duration: '3 min',
    category: 'posture',
    instructions: [
      'Stand with your back against a wall, heels a few inches away',
      'Press your lower back, upper back, and head against the wall',
      'Raise your arms to shoulder height, bent at 90 degrees (goalpost position)',
      'Slowly slide your arms up the wall, then back down',
      'Keep your back and wrists in contact with the wall throughout',
      'Repeat 10 times',
    ],
  },
  {
    name: 'Shoulder Blade Squeezes',
    description: 'Activate your rhomboids to counteract rounded shoulders',
    duration: '2 min',
    category: 'posture',
    instructions: [
      'Sit or stand tall with arms at your sides',
      'Squeeze your shoulder blades together as if holding a pencil',
      'Hold for 5 seconds, then release',
      'Repeat 15 times',
      'Focus on the squeeze — do not shrug your shoulders',
    ],
  },
  {
    name: 'Cat-Cow Flow',
    description: 'Mobilize your entire spine and improve posture',
    duration: '3 min',
    category: 'posture',
    instructions: [
      'Start on your hands and knees in a tabletop position',
      'Inhale and arch your back, lifting your chest and tailbone (cow)',
      'Exhale and round your spine, tucking your chin and tailbone (cat)',
      'Flow slowly between the two positions for 10 breaths',
    ],
  },
  {
    name: 'Doorway Stretch',
    description: 'Open your chest and stretch tight pectoral muscles',
    duration: '2 min',
    category: 'posture',
    instructions: [
      'Stand in a doorway with your forearms on the frame at 90 degrees',
      'Step one foot forward, gently stretching your chest',
      'Hold for 20-30 seconds',
      'Repeat 3 times',
      'Breathe deeply into the stretch',
    ],
  },

  // Face relaxation/mobility
  {
    name: 'Jaw Release',
    description: 'Relax tension in your jaw and facial muscles',
    duration: '2 min',
    category: 'face',
    instructions: [
      'Sit comfortably and place your fingertips on your jaw joints',
      'Slowly open your mouth as wide as comfortable, then close',
      'Move your jaw side to side gently',
      'Make small circles with your jaw in each direction',
      'Finish by massaging your jaw muscles with circular motions',
    ],
  },
  {
    name: 'Forehead & Temple Massage',
    description: 'Release tension from the forehead and temples',
    duration: '2 min',
    category: 'face',
    instructions: [
      'Place your fingertips in the center of your forehead',
      'Gently massage outward toward your temples with circular motions',
      'Apply light pressure to your temples and hold for 10 seconds',
      'Repeat 5 times',
      'Focus on areas that feel tense',
    ],
  },
  {
    name: 'Eye Relaxation',
    description: 'Rest your eyes and release facial tension',
    duration: '3 min',
    category: 'face',
    instructions: [
      'Rub your palms together until warm',
      'Close your eyes and cup your warm palms over them (palming)',
      'Breathe deeply for 30 seconds in darkness',
      'Slowly open your eyes and blink a few times',
      'Look at something 20 feet away for 20 seconds',
    ],
  },
  {
    name: 'Full Face Release',
    description: 'Systematically relax all facial muscles',
    duration: '2 min',
    category: 'face',
    instructions: [
      'Scrunch up your entire face tightly for 5 seconds',
      'Release suddenly and feel the tension melt away',
      'Raise your eyebrows as high as possible, then relax',
      'Smile widely, then release',
      'Open your mouth wide, then relax',
      'Repeat the sequence 3 times',
    ],
  },

  // Breathing / relaxation
  {
    name: 'Box Breathing',
    description: 'Calm your nervous system with structured breathing',
    duration: '4 min',
    category: 'breathing',
    instructions: [
      'Sit comfortably with your back straight',
      'Inhale slowly through your nose for 4 counts',
      'Hold your breath for 4 counts',
      'Exhale through your mouth for 4 counts',
      'Hold empty for 4 counts',
      'Repeat for 4 minutes',
    ],
  },
  {
    name: '4-7-8 Breathing',
    description: 'Deep relaxation technique for stress relief',
    duration: '3 min',
    category: 'breathing',
    instructions: [
      'Sit or lie down comfortably',
      'Inhale through your nose for 4 counts',
      'Hold your breath for 7 counts',
      'Exhale completely through your mouth for 8 counts',
      'Repeat 4 times',
      'This technique can help with sleep when done before bed',
    ],
  },
  {
    name: 'Diaphragmatic Breathing',
    description: 'Train proper breathing using your diaphragm',
    duration: '3 min',
    category: 'breathing',
    instructions: [
      'Lie on your back with one hand on your chest and one on your belly',
      'Breathe in slowly through your nose, feeling your belly rise',
      'Your chest hand should stay relatively still',
      'Exhale slowly through pursed lips',
      'Repeat for 10 breaths',
    ],
  },

  // Habits
  {
    name: 'Hydration Check',
    description: 'Build the habit of consistent water intake',
    duration: '1 min',
    category: 'habits',
    instructions: [
      'Drink a glass of water right now',
      'Set reminders to drink water every 2 hours',
      'Keep a water bottle visible at your desk',
      'Aim for pale yellow urine as a sign of good hydration',
      'Start your day with a full glass of water before coffee',
    ],
  },
  {
    name: 'Sleep Wind-Down',
    description: 'Create an evening routine for better sleep quality',
    duration: '15 min',
    category: 'habits',
    instructions: [
      'Stop screen use 30 minutes before bed',
      'Dim the lights in your room',
      'Do 5 minutes of light stretching',
      'Practice box breathing for 3 minutes',
      'Write down 3 things you are grateful for',
      'Aim for a consistent sleep and wake time',
    ],
  },
  {
    name: 'Posture Check-In',
    description: 'Quick awareness exercise to reset your posture',
    duration: '1 min',
    category: 'habits',
    instructions: [
      'Roll your shoulders up, back, and down',
      'Lengthen your spine as if a string is pulling the top of your head',
      'Tuck your chin slightly',
      'Relax your facial muscles and jaw',
      'Set an hourly reminder to repeat this check-in',
    ],
  },
];

export const WELLNESS_CATEGORIES = [
  { key: 'neck', label: 'Neck Mobility', icon: 'Activity' },
  { key: 'posture', label: 'Posture', icon: 'AlignVerticalJustifyCenter' },
  { key: 'face', label: 'Face Relaxation', icon: 'Smile' },
  { key: 'breathing', label: 'Breathing', icon: 'Wind' },
  { key: 'habits', label: 'Daily Habits', icon: 'Droplets' },
] as const;
