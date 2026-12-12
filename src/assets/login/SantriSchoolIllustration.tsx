import React from 'react';
import { motion, useReducedMotion, type MotionValue } from 'framer-motion';

interface SantriSchoolIllustrationProps {
  compact?: boolean;
  size?: 'default' | 'medium' | 'mini';
  parallaxX?: MotionValue<number>;
  parallaxY?: MotionValue<number>;
}

/**
 * Pesantren SMP Illustration with subtle floating doodles:
 * - Supports `default` (desktop), `medium` (tablet 768px), and `mini` (mobile horizontal card, ~76-84px tall)
 * - Soft 6s gentle float on the school composition, 4-6s independent floats on doodles
 * - Paper plane follows a curved arc with a 6-degree initial tilt on open
 * - Strictly respects `prefers-reduced-motion` (transform/opacity only)
 */
export const SantriSchoolIllustration: React.FC<SantriSchoolIllustrationProps> = ({
  compact = false,
  size,
  parallaxX,
  parallaxY,
}) => {
  const prefersReduced = useReducedMotion();
  const animateFloat = !prefersReduced;
  const resolvedSize = size ?? (compact ? 'mini' : 'default');

  const wrapperCls =
    resolvedSize === 'mini'
      ? 'relative w-[132px] h-[78px] shrink-0 select-none flex items-center justify-center'
      : resolvedSize === 'medium'
        ? 'relative w-full max-w-[235px] mx-auto select-none'
        : 'relative w-full max-w-[275px] mx-auto select-none';

  return (
    <motion.div
      style={
        !prefersReduced && resolvedSize !== 'mini' && parallaxX && parallaxY
          ? { x: parallaxX, y: parallaxY }
          : undefined
      }
      animate={animateFloat && resolvedSize !== 'mini' ? { y: [-2.5, 2.5, -2.5] } : undefined}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      className={wrapperCls}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 380 228"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${
          resolvedSize === 'mini' ? 'h-[78px] w-auto' : 'w-full h-auto'
        } drop-shadow-[0_10px_22px_rgba(3,20,12,0.26)]`}
      >
        <defs>
          <linearGradient id="mixCapTop" x1="190" y1="24" x2="190" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#0E6B4B" />
          </linearGradient>
          <linearGradient id="mixGround" x1="190" y1="186" x2="190" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#146C43" />
            <stop offset="100%" stopColor="#07321D" />
          </linearGradient>
        </defs>

        {/* Soft Translucent Oval Halos Behind Flanking Santri */}
        <ellipse cx="96" cy="148" rx="44" ry="52" fill="#34D399" fillOpacity="0.14" />
        <ellipse cx="284" cy="148" rx="44" ry="52" fill="#34D399" fillOpacity="0.14" />

        {/* Radiating Golden Sunbeams + Graduation Cap (4.6s gentle float) */}
        <motion.g
          animate={animateFloat ? { y: [-2, 2.5, -2], scale: [0.985, 1.025, 0.985] } : undefined}
          transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '190px 44px' }}
        >
          <line x1="190" y1="8" x2="190" y2="20" stroke="#F9C80E" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="158" y1="16" x2="166" y2="25" stroke="#F9C80E" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="222" y1="16" x2="214" y2="25" stroke="#F9C80E" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="138" y1="36" x2="150" y2="40" stroke="#F9C80E" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="242" y1="36" x2="230" y2="40" stroke="#F9C80E" strokeWidth="2.2" strokeLinecap="round" />

          <polygon points="190,26 220,39 190,52 160,39" fill="url(#mixCapTop)" stroke="#FAF5E8" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M172 45 L172 57 Q190 64 208 57 L208 45 L190 52 Z" fill="#0B4F37" stroke="#FAF5E8" strokeWidth="1.1" />
          <path d="M214 42 L214 57" stroke="#F9C80E" strokeWidth="2" strokeLinecap="round" />
          <circle cx="214" cy="59" r="2.6" fill="#F9C80E" />
        </motion.g>

        {/* Dashed Curved Motion Trails */}
        <path d="M46 58 Q74 42 98 54" stroke="#FAF5E8" strokeOpacity="0.24" strokeWidth="1.2" strokeDasharray="3 4" fill="none" />
        <path d="M282 54 Q306 42 334 58" stroke="#F9C80E" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="3 4" fill="none" />

        {/* Corner 1 (Top-Left): Open Book */}
        <motion.g
          opacity={0.76}
          animate={animateFloat ? { y: [-3, 3, -3] } : undefined}
          transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle cx="34" cy="48" r="17" fill="#FFFFFF" fillOpacity="0.1" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" />
          <path d="M24 44 Q29 41 34 45 Q39 41 44 44 L44 54 Q39 51 34 55 Q29 51 24 54 Z" stroke="#FAF5E8" strokeWidth="1.3" fill="none" />
          <line x1="34" y1="45" x2="34" y2="55" stroke="#F9C80E" strokeWidth="1.2" />
        </motion.g>

        {/* Corner 2 (Top-Right): Paper Airplane with curved path + 6deg tilt on open */}
        <motion.g
          opacity={0.82}
          initial={animateFloat ? { x: -8, y: 6, rotate: 6 } : undefined}
          animate={
            animateFloat
              ? {
                  x: [0, 4, 2, -2, 0],
                  y: [0, -4, -1, 3, 0],
                  rotate: [6, 1, -3, 2, 6],
                }
              : undefined
          }
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
          style={{ transformOrigin: '346px 48px' }}
        >
          <circle cx="346" cy="48" r="17" fill="#FFFFFF" fillOpacity="0.1" stroke="#F9C80E" strokeOpacity="0.3" strokeWidth="1" />
          <path d="M336 49 L356 41 L348 56 L344 50 Z" stroke="#FAF5E8" strokeWidth="1.3" fill="#F9C80E" fillOpacity="0.32" strokeLinejoin="round" />
        </motion.g>

        {/* Corner 3 (Bottom-Left): Pencil */}
        <motion.g
          opacity={0.68}
          animate={animateFloat ? { y: [-2.5, 3, -2.5] } : undefined}
          transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
        >
          <circle cx="32" cy="176" r="15" fill="#FFFFFF" fillOpacity="0.08" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1" />
          <g transform="translate(27 167) rotate(26)">
            <rect x="0" y="0" width="5" height="14" rx="1" stroke="#FAF5E8" strokeWidth="1.2" fill="none" />
            <polygon points="0,14 5,14 2.5,18.5" fill="#F9C80E" />
          </g>
        </motion.g>

        {/* Corner 4 (Bottom-Right): Triangle Ruler */}
        <motion.g
          opacity={0.68}
          animate={animateFloat ? { y: [2.5, -2.5, 2.5] } : undefined}
          transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
        >
          <circle cx="348" cy="176" r="15" fill="#FFFFFF" fillOpacity="0.08" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1" />
          <polygon points="341,182 341,168 355,182" stroke="#FAF5E8" strokeWidth="1.2" fill="none" strokeLinejoin="round" />
          <polygon points="344,179 344,174 349,179" fill="#F9C80E" fillOpacity="0.5" />
        </motion.g>

        {/* Center Background: SMP Jauharul Maknuun + Mosque + Indonesian Flag */}
        <g>
          <rect x="128" y="106" width="124" height="82" rx="4" fill="#FAF5E8" stroke="#08351E" strokeWidth="1.4" />
          <path d="M122 108 L190 82 L258 108 Z" fill="#0F6A3F" stroke="#08351E" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="144" y="104" width="92" height="13" rx="2.5" fill="#07331D" stroke="#F9C80E" strokeWidth="0.9" />
          <text
            x="190"
            y="112.8"
            textAnchor="middle"
            fill="#FDE68A"
            fontSize="5.9"
            fontWeight="800"
            letterSpacing="0.55"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            SMP JAUHARUL MAKNUUN
          </text>
          {[138, 158, 208, 228].map((wx) => (
            <rect key={`win-${wx}`} x={wx} y="125" width="14" height="17" rx="3" fill="#157347" fillOpacity="0.82" />
          ))}
          {[138, 158, 208, 228].map((wx) => (
            <rect key={`win2-${wx}`} x={wx} y="151" width="14" height="17" rx="3" fill="#157347" fillOpacity="0.72" />
          ))}
          <path d="M178 188 L178 148 Q190 136 202 148 L202 188 Z" fill="#08351E" />
          <path d="M181 188 L181 150 Q190 140 199 150 L199 188 Z" fill="#146C43" />

          {/* Mini Mosque Dome & Slender Minaret */}
          <path d="M250 116 C250 94 261 85 270 82 C279 85 290 94 290 116 Z" fill="#167B4C" stroke="#08351E" strokeWidth="1.2" />
          <rect x="250" y="116" width="40" height="72" fill="#F3EAD6" stroke="#08351E" strokeWidth="1.2" />
          <line x1="270" y1="73" x2="270" y2="83" stroke="#F9C80E" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="288" y="84" width="10" height="104" fill="#F3EAD6" stroke="#08351E" strokeWidth="1.1" />
          <path d="M288 84 Q293 72 298 84 Z" fill="#34D399" stroke="#08351E" strokeWidth="1.1" />

          {/* Indonesian Flag */}
          <rect x="115" y="96" width="2.2" height="92" fill="#E2E8F0" />
          <circle cx="116.1" cy="95" r="2.3" fill="#F9C80E" />
          <motion.g
            animate={animateFloat ? { skewY: [0, 3, -2, 0] } : undefined}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '116px 100px' }}
          >
            <rect x="117" y="97" width="19" height="6.2" rx="0.8" fill="#DC2626" />
            <rect x="117" y="103.2" width="19" height="6.2" rx="0.8" fill="#FFFFFF" />
          </motion.g>
        </g>

        {/* Ground Base */}
        <ellipse cx="190" cy="198" rx="156" ry="18" fill="url(#mixGround)" />

        {/* Foreground Left: Santri Putra */}
        <g transform="translate(76, 126)">
          <rect x="-3" y="20" width="14" height="25" rx="5" fill="#0B3B22" stroke="#062213" strokeWidth="1.2" />
          <path d="M6 26 Q-6 14 -10 2" stroke="#FAF5E8" strokeWidth="7" strokeLinecap="round" />
          <circle cx="-11" cy="0" r="4.2" fill="#F3C7A6" />
          <path d="M13 52 L10 68" stroke="#0B2418" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M23 52 L27 68" stroke="#0B2418" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M6 24 C6 16 11 13 18 13 C25 13 30 16 30 24 L31 54 L5 54 Z" fill="#FAF5E8" stroke="#08351E" strokeWidth="1.3" />
          <path d="M10 18 L18 29 L26 18 L27 52 L9 52 Z" fill="#12613B" />
          <polygon points="18,18 15.5,27 18,31 20.5,27" fill="#F9C80E" />
          <circle cx="18" cy="1" r="11.5" fill="#F3C7A6" stroke="#08351E" strokeWidth="1.2" />
          <path d="M6.5 -3.5 C6.5 -11.5 11.5 -15 18 -15 C24.5 -15 29.5 -11.5 29.5 -3.5 Z" fill="#0F1F18" />
          <circle cx="14.5" cy="0.5" r="1.4" fill="#0F291E" />
          <circle cx="21.5" cy="0.5" r="1.4" fill="#0F291E" />
          <path d="M14.5 5.2 Q18 8.2 21.5 5.2" stroke="#0F291E" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          <rect x="23" y="32" width="14" height="10" rx="2" transform="rotate(-8 23 32)" fill="#F9C80E" stroke="#08351E" strokeWidth="1.1" />
        </g>

        {/* Foreground Right: Santri Putri */}
        <g transform="translate(268, 126)">
          <rect x="23" y="20" width="14" height="25" rx="5" fill="#F9C80E" stroke="#08351E" strokeWidth="1.2" />
          <path d="M5 24 C5 16 10 13 18 13 C26 13 31 16 31 24 L34 68 L2 68 Z" fill="#0F6A3F" stroke="#08351E" strokeWidth="1.3" />
          <path d="M6 1 C6 -9.5 11.5 -14 18 -14 C24.5 -14 30 -9.5 30 1 L33 30 C26 35 10 35 3 30 Z" fill="#FAF5E8" stroke="#08351E" strokeWidth="1.3" />
          <path d="M5 28 Q18 33.5 31 28" stroke="#34D399" strokeWidth="1.8" fill="none" />
          <circle cx="18" cy="2" r="9.6" fill="#F3C7A6" />
          <circle cx="14.8" cy="1.5" r="1.3" fill="#0F291E" />
          <circle cx="21.2" cy="1.5" r="1.3" fill="#0F291E" />
          <path d="M15 5.5 Q18 8.2 21 5.5" stroke="#0F291E" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <rect x="8" y="33" width="20" height="6.8" rx="1.8" fill="#F9C80E" stroke="#08351E" strokeWidth="1.1" />
          <rect x="9.5" y="40" width="17" height="6.2" rx="1.8" fill="#A7F3D0" stroke="#08351E" strokeWidth="1.1" />
        </g>
      </svg>
    </motion.div>
  );
};
