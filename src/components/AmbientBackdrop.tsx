import React from 'react';
import beyondPortalHomeImg from '@/assets/images/beyond_portal_home_1795865037649.jpg';
import beyondSculptureWorkoutImg from '@/assets/images/beyond_sculpture_workout_1795865038908.jpg';
import beyondCulinaryNutritionImg from '@/assets/images/beyond_culinary_nutrition_1795865039038.jpg';
import beyondIntelligenceCoachImg from '@/assets/images/beyond_intelligence_coach_1795865039218.jpg';
import beyondMilestonesProgressImg from '@/assets/images/beyond_milestones_progress_1795865041221.jpg';
import celebrityHeroImg from '@/assets/images/celebrity_editorial_hero_1795758772009.jpg';

export type BackdropVariant =
  | 'home'
  | 'workouts'
  | 'architect'
  | 'celebrity'
  | 'nutrition'
  | 'coach'
  | 'intelligence'
  | 'progress'
  | 'auth';

interface AmbientBackdropProps {
  variant: BackdropVariant;
}

interface BackdropScene {
  primaryImg: string;
  secondaryImg: string;
  primaryPos: string;
  secondaryPos: string;
  primaryOpacity: string;
  secondaryOpacity: string;
  topBeamClass: string;
  accentGlowStyle: React.CSSProperties;
  secondaryGlowStyle: React.CSSProperties;
  portalGlowStyle: React.CSSProperties;
  ringPrimaryColor: string;
  ringSecondaryColor: string;
  geometryType: 'portal' | 'sculpture' | 'culinary' | 'neural' | 'milestones' | 'blueprint';
  showPerspectiveFloor?: boolean;
}

const SCENES: Record<BackdropVariant, BackdropScene> = {
  home: {
    primaryImg: beyondPortalHomeImg,
    secondaryImg: beyondMilestonesProgressImg,
    primaryPos: 'object-[56%_36%]',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.26]',
    secondaryOpacity: 'opacity-[0.09]',
    topBeamClass: 'from-[#34D399]/18 via-[#10B981]/12 to-transparent -rotate-12',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 62% 24%, rgba(16, 185, 129, 0.22) 0%, rgba(52, 211, 153, 0.09) 36%, transparent 72%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 18% 82%, rgba(203, 213, 225, 0.08) 0%, rgba(16, 185, 129, 0.08) 42%, transparent 74%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 36% 52% at 62% 28%, rgba(52, 211, 153, 0.16) 0%, rgba(16, 185, 129, 0.06) 50%, transparent 80%)',
    },
    ringPrimaryColor: 'rgba(203, 213, 225, 0.20)',
    ringSecondaryColor: 'rgba(16, 185, 129, 0.22)',
    geometryType: 'portal',
    showPerspectiveFloor: true,
  },
  workouts: {
    primaryImg: beyondSculptureWorkoutImg,
    secondaryImg: beyondPortalHomeImg,
    primaryPos: 'object-[52%_32%]',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.26]',
    secondaryOpacity: 'opacity-[0.09]',
    topBeamClass: 'from-[#10B981]/20 via-[#34D399]/10 to-transparent rotate-12',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 30% 22%, rgba(16, 185, 129, 0.20) 0%, rgba(52, 211, 153, 0.09) 40%, transparent 72%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 82% 76%, rgba(203, 213, 225, 0.09) 0%, rgba(16, 185, 129, 0.10) 44%, transparent 74%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 40% 48% at 70% 34%, rgba(16, 185, 129, 0.14) 0%, transparent 74%)',
    },
    ringPrimaryColor: 'rgba(52, 211, 153, 0.20)',
    ringSecondaryColor: 'rgba(203, 213, 225, 0.18)',
    geometryType: 'sculpture',
    showPerspectiveFloor: true,
  },
  nutrition: {
    primaryImg: beyondCulinaryNutritionImg,
    secondaryImg: beyondPortalHomeImg,
    primaryPos: 'object-[55%_42%]',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.22]',
    secondaryOpacity: 'opacity-[0.08]',
    topBeamClass: 'from-[#10B981]/16 via-[#D6B98C]/10 to-transparent -rotate-6',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 74% 22%, rgba(16, 185, 129, 0.18) 0%, rgba(214, 185, 140, 0.08) 42%, transparent 74%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 18% 72%, rgba(203, 213, 225, 0.08) 0%, rgba(16, 185, 129, 0.06) 44%, transparent 76%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 38% 45% at 68% 30%, rgba(16, 185, 129, 0.12) 0%, transparent 72%)',
    },
    ringPrimaryColor: 'rgba(16, 185, 129, 0.20)',
    ringSecondaryColor: 'rgba(203, 213, 225, 0.16)',
    geometryType: 'culinary',
    showPerspectiveFloor: false,
  },
  coach: {
    primaryImg: beyondIntelligenceCoachImg,
    secondaryImg: beyondPortalHomeImg,
    primaryPos: 'object-center',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.25]',
    secondaryOpacity: 'opacity-[0.08]',
    topBeamClass: 'from-[#34D399]/18 via-[#10B981]/12 to-transparent rotate-6',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 56% 24%, rgba(16, 185, 129, 0.22) 0%, rgba(52, 211, 153, 0.09) 38%, transparent 70%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 82% 84%, rgba(203, 213, 225, 0.09) 0%, rgba(16, 185, 129, 0.08) 42%, transparent 74%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(circle at 56% 26%, rgba(52, 211, 153, 0.16) 0%, transparent 66%)',
    },
    ringPrimaryColor: 'rgba(52, 211, 153, 0.24)',
    ringSecondaryColor: 'rgba(203, 213, 225, 0.18)',
    geometryType: 'neural',
    showPerspectiveFloor: true,
  },
  progress: {
    primaryImg: beyondMilestonesProgressImg,
    secondaryImg: beyondPortalHomeImg,
    primaryPos: 'object-[50%_38%]',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.26]',
    secondaryOpacity: 'opacity-[0.08]',
    topBeamClass: 'from-[#34D399]/18 via-[#10B981]/12 to-transparent -rotate-12',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 55% 24%, rgba(16, 185, 129, 0.22) 0%, rgba(52, 211, 153, 0.08) 42%, transparent 72%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 20% 82%, rgba(203, 213, 225, 0.09) 0%, rgba(16, 185, 129, 0.08) 42%, transparent 74%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 32% 48% at 50% 34%, rgba(52, 211, 153, 0.18) 0%, transparent 75%)',
    },
    ringPrimaryColor: 'rgba(52, 211, 153, 0.20)',
    ringSecondaryColor: 'rgba(203, 213, 225, 0.19)',
    geometryType: 'milestones',
    showPerspectiveFloor: true,
  },
  architect: {
    primaryImg: beyondPortalHomeImg,
    secondaryImg: beyondSculptureWorkoutImg,
    primaryPos: 'object-[64%_35%]',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.22]',
    secondaryOpacity: 'opacity-[0.09]',
    topBeamClass: 'from-[#D6B98C]/14 via-[#10B981]/12 to-transparent rotate-12',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 76% 18%, rgba(16, 185, 129, 0.17) 0%, rgba(214, 185, 140, 0.09) 40%, transparent 72%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 18% 82%, rgba(16, 185, 129, 0.12) 0%, transparent 72%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 34% 46% at 72% 28%, rgba(16, 185, 129, 0.12) 0%, transparent 74%)',
    },
    ringPrimaryColor: 'rgba(203, 213, 225, 0.20)',
    ringSecondaryColor: 'rgba(16, 185, 129, 0.18)',
    geometryType: 'blueprint',
    showPerspectiveFloor: true,
  },
  celebrity: {
    primaryImg: celebrityHeroImg,
    secondaryImg: beyondPortalHomeImg,
    primaryPos: 'object-[55%_20%]',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.18]',
    secondaryOpacity: 'opacity-[0.12]',
    topBeamClass: 'from-[#D6B98C]/16 via-[#10B981]/10 to-transparent -rotate-12',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 75% 15%, rgba(214, 185, 140, 0.16) 0%, rgba(16, 185, 129, 0.08) 42%, transparent 74%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 15% 85%, rgba(16, 185, 129, 0.11) 0%, transparent 72%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 34% 46% at 74% 22%, rgba(214, 185, 140, 0.12) 0%, transparent 74%)',
    },
    ringPrimaryColor: 'rgba(214, 185, 140, 0.20)',
    ringSecondaryColor: 'rgba(16, 185, 129, 0.15)',
    geometryType: 'portal',
    showPerspectiveFloor: false,
  },
  intelligence: {
    primaryImg: beyondIntelligenceCoachImg,
    secondaryImg: beyondMilestonesProgressImg,
    primaryPos: 'object-center',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.23]',
    secondaryOpacity: 'opacity-[0.09]',
    topBeamClass: 'from-[#10B981]/18 via-[#34D399]/10 to-transparent rotate-6',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 72% 18%, rgba(16, 185, 129, 0.18) 0%, rgba(203, 213, 225, 0.08) 40%, transparent 72%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 16% 80%, rgba(16, 185, 129, 0.11) 0%, transparent 72%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(circle at 64% 26%, rgba(52, 211, 153, 0.14) 0%, transparent 70%)',
    },
    ringPrimaryColor: 'rgba(52, 211, 153, 0.22)',
    ringSecondaryColor: 'rgba(203, 213, 225, 0.18)',
    geometryType: 'neural',
    showPerspectiveFloor: true,
  },
  auth: {
    primaryImg: beyondPortalHomeImg,
    secondaryImg: beyondIntelligenceCoachImg,
    primaryPos: 'object-center',
    secondaryPos: 'object-center',
    primaryOpacity: 'opacity-[0.28]',
    secondaryOpacity: 'opacity-[0.10]',
    topBeamClass: 'from-[#34D399]/18 via-[#10B981]/12 to-transparent -rotate-12',
    accentGlowStyle: {
      background:
        'radial-gradient(circle at 50% 22%, rgba(16, 185, 129, 0.22) 0%, rgba(203, 213, 225, 0.09) 42%, transparent 74%)',
    },
    secondaryGlowStyle: {
      background:
        'radial-gradient(circle at 50% 88%, rgba(16, 185, 129, 0.12) 0%, transparent 70%)',
    },
    portalGlowStyle: {
      background:
        'radial-gradient(ellipse 40% 52% at 50% 34%, rgba(52, 211, 153, 0.18) 0%, transparent 76%)',
    },
    ringPrimaryColor: 'rgba(203, 213, 225, 0.22)',
    ringSecondaryColor: 'rgba(16, 185, 129, 0.22)',
    geometryType: 'portal',
    showPerspectiveFloor: true,
  },
};

// Fine floating emerald & metallic energy motes (zero runtime canvas loop for Android speed)
const EMERALD_ENERGY_PARTICLES = [
  { cx: '9%', cy: '21%', r: 1.4, fill: '#34D399', opacity: 0.45 },
  { cx: '19%', cy: '36%', r: 1.0, fill: '#E2E8F0', opacity: 0.34 },
  { cx: '33%', cy: '16%', r: 1.5, fill: '#10B981', opacity: 0.42 },
  { cx: '47%', cy: '28%', r: 1.1, fill: '#6EE7B7', opacity: 0.36 },
  { cx: '58%', cy: '18%', r: 1.7, fill: '#34D399', opacity: 0.48 },
  { cx: '66%', cy: '34%', r: 1.2, fill: '#E2E8F0', opacity: 0.38 },
  { cx: '75%', cy: '14%', r: 1.6, fill: '#6EE7B7', opacity: 0.45 },
  { cx: '84%', cy: '29%', r: 1.3, fill: '#10B981', opacity: 0.40 },
  { cx: '91%', cy: '44%', r: 1.1, fill: '#CBD5E1', opacity: 0.32 },
  { cx: '14%', cy: '68%', r: 1.3, fill: '#34D399', opacity: 0.34 },
  { cx: '29%', cy: '79%', r: 1.0, fill: '#CBD5E1', opacity: 0.28 },
  { cx: '68%', cy: '66%', r: 1.5, fill: '#34D399', opacity: 0.38 },
  { cx: '82%', cy: '77%', r: 1.2, fill: '#6EE7B7', opacity: 0.36 },
];

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({ variant }) => {
  const scene = SCENES[variant] ?? SCENES.home;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-[#07080B]"
    >
      {/* 1. Monumental Architectural 3D Photography Layer (masked cleanly into obsidian) */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={scene.primaryImg}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-[82vh] w-full object-cover transition-opacity duration-500 ${scene.primaryPos} ${scene.primaryOpacity}`}
        />
        <img
          src={scene.secondaryImg}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className={`absolute bottom-0 left-0 h-[44vh] w-full max-w-[900px] object-cover blur-sm scale-105 transition-opacity duration-500 ${scene.secondaryPos} ${scene.secondaryOpacity}`}
        />
        {/* Deep obsidian edge & depth scrims preserve crisp contrast over architectural lighting */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 68% at 62% 28%, rgba(7, 8, 11, 0.22) 0%, rgba(7, 8, 11, 0.78) 64%, #07080B 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(7, 8, 11, 0.56) 0%, rgba(7, 8, 11, 0.38) 38%, rgba(7, 8, 11, 0.86) 76%, #07080B 100%)',
          }}
        />
      </div>

      {/* 2. Deep Obsidian Basalt & Graphite Architectural Perspective Grid */}
      <div className="luxury-bg-weave absolute inset-0 opacity-60" />
      <div className="luxury-bg-grid absolute inset-0 opacity-70" />
      {scene.showPerspectiveFloor && (
        <div className="luxury-bg-perspective-grid absolute inset-x-0 bottom-0 h-[40vh] opacity-55" />
      )}

      {/* 3. Volumetric Emerald Portal Emergence Lighting */}
      <div
        className="animate-ambient-glow absolute inset-0"
        style={scene.accentGlowStyle}
      />
      <div className="absolute inset-0" style={scene.portalGlowStyle} />
      <div className="absolute inset-0" style={scene.secondaryGlowStyle} />

      {/* 4. Volumetric Cinematic Shafts */}
      <div
        className={`absolute -top-36 right-[-6%] h-[135vh] w-[42vw] min-w-[260px] max-w-[560px] bg-gradient-to-b blur-2xl opacity-75 ${scene.topBeamClass}`}
      />
      <div className="absolute -top-24 left-[12%] h-[95vh] w-[22vw] min-w-[150px] max-w-[320px] rotate-[18deg] bg-gradient-to-b from-[#10B981]/12 via-[#34D399]/05 to-transparent blur-2xl opacity-65" />

      {/* 5. Floating Chrome Sculptures & Dimensional Orbital Rings */}
      <div className="absolute inset-0 flex items-center justify-end pr-[3%] sm:pr-[8%]">
        <div className="relative h-[500px] w-[500px] sm:h-[680px] sm:w-[680px] -translate-y-[8%]">
          <div
            className="animate-ambient-orbit absolute inset-4 rounded-full border border-dashed"
            style={{ borderColor: scene.ringPrimaryColor }}
          />
          <div
            className="absolute inset-12 rounded-full border"
            style={{
              borderColor: scene.ringSecondaryColor,
              transform: 'rotateX(64deg) rotateZ(-18deg)',
              boxShadow: `0 0 46px -10px ${scene.ringSecondaryColor}`,
            }}
          />
          <div
            className="animate-ambient-orbit-reverse absolute inset-24 rounded-full border"
            style={{ borderColor: 'rgba(203, 213, 225, 0.08)' }}
          />
        </div>
      </div>

      {/* 6. Sweeping Chrome Metallic Ribbons, Architectural Portal Wireframes & Emerald Energy Particles */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id={`chromeRibbon-${variant}`} x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#334155" stopOpacity="0.10" />
            <stop offset="35%" stopColor="#E2E8F0" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#34D399" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1E293B" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={`emeraldPortalStroke-${variant}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.30" />
            <stop offset="50%" stopColor="#10B981" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id={`graphiteFacet-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Sweeping metallic luxury ribbons unifying all scenes */}
        <path
          d="M -60 540 C 260 440, 520 660, 860 470 S 1240 240, 1520 320"
          stroke={`url(#chromeRibbon-${variant})`}
          strokeWidth="1.5"
        />
        <path
          d="M -40 572 C 290 478, 550 690, 895 495 S 1260 272, 1540 356"
          stroke="rgba(16, 185, 129, 0.12)"
          strokeWidth="0.9"
        />

        {scene.geometryType === 'portal' && (
          <g opacity="0.82">
            {/* Faceted monumental architectural portal silhouette */}
            <polygon
              points="960,80 1230,80 1285,480 905,480"
              stroke={`url(#graphiteFacet-${variant})`}
              strokeWidth="1.15"
            />
            <polygon
              points="1005,125 1185,125 1225,445 965,445"
              stroke={`url(#emeraldPortalStroke-${variant})`}
              strokeWidth="1"
            />
            <ellipse
              cx="1095"
              cy="280"
              rx="290"
              ry="84"
              transform="rotate(-16 1095 280)"
              stroke={`url(#chromeRibbon-${variant})`}
              strokeWidth="1"
            />
          </g>
        )}

        {scene.geometryType === 'sculpture' && (
          <g opacity="0.84">
            <polygon
              points="1040,95 1300,235 1190,490 935,345"
              stroke={`url(#emeraldPortalStroke-${variant})`}
              strokeWidth="1.2"
            />
            <path
              d="M 1080 110 C 1260 220, 990 360, 1210 470"
              stroke={`url(#chromeRibbon-${variant})`}
              strokeWidth="1.4"
            />
            <circle
              cx="1215"
              cy="170"
              r="38"
              stroke="rgba(203, 213, 225, 0.22)"
              strokeWidth="1"
            />
          </g>
        )}

        {scene.geometryType === 'culinary' && (
          <g opacity="0.8">
            <circle
              cx="1110"
              cy="250"
              r="195"
              stroke="rgba(16, 185, 129, 0.18)"
              strokeWidth="1"
            />
            <circle
              cx="1110"
              cy="250"
              r="275"
              stroke={`url(#graphiteFacet-${variant})`}
              strokeWidth="1"
              strokeDasharray="6 10"
            />
            <path
              d="M 100 660 Q 470 500 840 650 T 1400 540"
              stroke={`url(#chromeRibbon-${variant})`}
              strokeWidth="1.3"
            />
          </g>
        )}

        {scene.geometryType === 'neural' && (
          <g opacity="0.86">
            <polygon
              points="1110,105 1238,178 1238,324 1110,396 982,324 982,178"
              stroke={`url(#emeraldPortalStroke-${variant})`}
              strokeWidth="1.2"
            />
            <ellipse
              cx="1110"
              cy="250"
              rx="235"
              ry="96"
              transform="rotate(24 1110 250)"
              stroke={`url(#chromeRibbon-${variant})`}
              strokeWidth="1.1"
            />
            <ellipse
              cx="1110"
              cy="250"
              rx="235"
              ry="96"
              transform="rotate(-24 1110 250)"
              stroke="rgba(52, 211, 153, 0.16)"
              strokeWidth="1"
            />
          </g>
        )}

        {scene.geometryType === 'milestones' && (
          <g opacity="0.84">
            {/* Receding perspective portal gates */}
            <polygon
              points="860,110 1320,110 1380,470 800,470"
              stroke={`url(#graphiteFacet-${variant})`}
              strokeWidth="1.1"
            />
            <polygon
              points="930,150 1250,150 1295,435 885,435"
              stroke={`url(#emeraldPortalStroke-${variant})`}
              strokeWidth="1"
            />
            <polygon
              points="995,188 1185,188 1215,400 965,400"
              stroke="rgba(52, 211, 153, 0.22)"
              strokeWidth="1"
            />
            <path
              d="M 180 760 L 460 590 L 720 640 L 1040 420 L 1340 240"
              stroke={`url(#chromeRibbon-${variant})`}
              strokeWidth="1.3"
            />
          </g>
        )}

        {scene.geometryType === 'blueprint' && (
          <g opacity="0.82">
            <rect
              x="955"
              y="120"
              width="285"
              height="285"
              rx="18"
              transform="rotate(14 1097 262)"
              stroke={`url(#graphiteFacet-${variant})`}
              strokeWidth="1.1"
            />
            <rect
              x="990"
              y="155"
              width="215"
              height="215"
              rx="14"
              transform="rotate(-10 1097 262)"
              stroke={`url(#emeraldPortalStroke-${variant})`}
              strokeWidth="1"
            />
          </g>
        )}

        {/* Fine emerald & metallic energy particles */}
        {EMERALD_ENERGY_PARTICLES.map((p, idx) => (
          <circle
            key={idx}
            cx={p.cx}
            cy={p.cy}
            r={p.r}
            fill={p.fill}
            fillOpacity={p.opacity}
          />
        ))}
      </svg>
    </div>
  );
};
