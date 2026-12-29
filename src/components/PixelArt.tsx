import React from 'react';

export const PIXEL_IMAGES = {
  detective: '/src/assets/images/block_brief_detective_1798550287470.jpg',
  interview: '/src/assets/images/block_smart_interview_1798550287914.jpg',
  intentMap: '/src/assets/images/block_intent_mapping_1798550287750.jpg',
  whatIf: '/src/assets/images/block_what_if_lab_1798550290456.jpg',
  alignment: '/src/assets/images/block_alignment_1798550289813.jpg',
  blueprint: '/src/assets/images/block_project_blueprint_1798550290782.jpg',
} as const;

/** Crisp pixel document + sparkle symbol beside the BRIEFAURA wordmark */
export const LogoMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 16 16"
    className={`pixel-crisp shrink-0 ${className}`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Document outline */}
    <rect x="2" y="2" width="10" height="13" fill="#111111" />
    <rect x="3" y="3" width="8" height="11" fill="#FFFFFF" />
    {/* Folded corner */}
    <rect x="9" y="3" width="2" height="2" fill="#FFE45E" />
    <rect x="9" y="5" width="2" height="1" fill="#111111" />
    <rect x="8" y="3" width="1" height="2" fill="#111111" />
    {/* Colorful pixel lines */}
    <rect x="4" y="6" width="4" height="1" fill="#F52232" />
    <rect x="4" y="8" width="6" height="1" fill="#111111" />
    <rect x="4" y="10" width="5" height="1" fill="#397BFF" />
    <rect x="4" y="12" width="6" height="1" fill="#A6D900" />
    {/* Sparkle top-right */}
    <rect x="13" y="1" width="1" height="5" fill="#FF8500" />
    <rect x="11" y="3" width="5" height="1" fill="#FF8500" />
    <rect x="13" y="3" width="1" height="1" fill="#FFE45E" />
  </svg>
);

/** Adorable original pixel mascot AURA carrying a document and magnifying glass */
export const AuraMascot: React.FC<{ className?: string; animate?: boolean }> = ({
  className = 'w-20 h-20',
  animate = true,
}) => (
  <svg
    viewBox="0 0 24 24"
    className={`pixel-crisp shrink-0 ${animate ? 'animate-pixel-bob' : ''} ${className}`}
    shapeRendering="crispEdges"
    role="img"
    aria-label="Aura, the BriefAura pixel mascot carrying a document and magnifying glass"
  >
    {/* Antenna sparkle */}
    <rect x="11" y="1" width="2" height="2" fill="#FF8500" />
    <rect x="11" y="3" width="2" height="2" fill="#111111" />
    {/* Head */}
    <rect x="6" y="5" width="12" height="9" fill="#111111" />
    <rect x="7" y="6" width="10" height="7" fill="#FFFFFF" />
    {/* Screen visor face */}
    <rect x="8" y="7" width="8" height="5" fill="#C8F4F9" />
    {/* Eyes */}
    <rect x="9" y="8" width="2" height="2" fill="#111111" />
    <rect x="13" y="8" width="2" height="2" fill="#111111" />
    {/* Blush */}
    <rect x="8" y="10" width="1" height="1" fill="#FF70B5" />
    <rect x="15" y="10" width="1" height="1" fill="#FF70B5" />
    {/* Smile */}
    <rect x="11" y="10" width="2" height="1" fill="#111111" />
    {/* Body */}
    <rect x="7" y="14" width="10" height="6" fill="#111111" />
    <rect x="8" y="15" width="8" height="4" fill="#A6D900" />
    {/* Tie/badge stripe */}
    <rect x="11" y="15" width="2" height="2" fill="#FFE45E" />
    {/* Left hand holding document */}
    <rect x="2" y="13" width="5" height="6" fill="#111111" />
    <rect x="3" y="14" width="3" height="4" fill="#FFFFFF" />
    <rect x="4" y="15" width="1" height="1" fill="#F52232" />
    <rect x="4" y="17" width="2" height="1" fill="#397BFF" />
    {/* Right hand holding magnifying glass */}
    <rect x="17" y="11" width="5" height="5" fill="#111111" />
    <rect x="18" y="12" width="3" height="3" fill="#C8F4F9" />
    <rect x="18" y="12" width="1" height="1" fill="#FFFFFF" />
    <rect x="17" y="16" width="2" height="3" fill="#FF8500" />
    <rect x="16" y="15" width="1" height="2" fill="#111111" />
    {/* Feet */}
    <rect x="8" y="20" width="3" height="3" fill="#111111" />
    <rect x="13" y="20" width="3" height="3" fill="#111111" />
    <rect x="8" y="21" width="2" height="1" fill="#397BFF" />
    <rect x="14" y="21" width="2" height="1" fill="#397BFF" />
  </svg>
);

/** Hero illustration: pixel character holding a tall messy stack of project documents */
export const PixelHeroStack: React.FC<{ className?: string }> = ({
  className = 'w-full max-w-[260px] h-auto',
}) => (
  <svg
    viewBox="0 0 40 36"
    className={`pixel-crisp ${className}`}
    shapeRendering="crispEdges"
    role="img"
    aria-label="Pixel character balancing a messy stack of project documents"
  >
    {/* Ground shadow */}
    <rect x="6" y="33" width="28" height="2" fill="#E5E5E5" />
    {/* Character floating sparkle notes */}
    <rect x="29" y="3" width="4" height="4" fill="#111111" />
    <rect x="30" y="4" width="2" height="2" fill="#FFE45E" />
    <rect x="4" y="7" width="4" height="3" fill="#111111" />
    <rect x="5" y="8" width="2" height="1" fill="#FF70B5" />
    <rect x="34" y="12" width="4" height="3" fill="#111111" />
    <rect x="35" y="13" width="2" height="1" fill="#A6D900" />
    {/* Character legs */}
    <rect x="11" y="27" width="3" height="6" fill="#111111" />
    <rect x="16" y="27" width="3" height="6" fill="#111111" />
    <rect x="10" y="31" width="4" height="2" fill="#F52232" />
    <rect x="16" y="31" width="4" height="2" fill="#F52232" />
    {/* Character torso */}
    <rect x="10" y="20" width="10" height="8" fill="#111111" />
    <rect x="11" y="21" width="8" height="6" fill="#397BFF" />
    <rect x="14" y="21" width="2" height="6" fill="#FFFFFF" />
    {/* Head */}
    <rect x="10" y="12" width="10" height="8" fill="#111111" />
    <rect x="11" y="13" width="8" height="6" fill="#FFD9B8" />
    {/* Hair */}
    <rect x="10" y="11" width="10" height="3" fill="#111111" />
    <rect x="10" y="14" width="1" height="2" fill="#111111" />
    <rect x="19" y="14" width="1" height="2" fill="#111111" />
    {/* Eyes */}
    <rect x="13" y="16" width="1" height="2" fill="#111111" />
    <rect x="17" y="16" width="1" height="2" fill="#111111" />
    {/* Sweating determination drop */}
    <rect x="8" y="13" width="2" height="2" fill="#C8F4F9" />
    <rect x="9" y="12" width="1" height="1" fill="#397BFF" />
    {/* Arms reaching up to stack */}
    <rect x="19" y="19" width="4" height="3" fill="#111111" />
    <rect x="20" y="20" width="2" height="1" fill="#FFD9B8" />
    {/* Messy towering stack of documents */}
    <rect x="20" y="21" width="12" height="4" fill="#111111" />
    <rect x="21" y="22" width="10" height="2" fill="#FFFFFF" />
    <rect x="22" y="22" width="4" height="1" fill="#F52232" />

    <rect x="18" y="17" width="13" height="4" fill="#111111" />
    <rect x="19" y="18" width="11" height="2" fill="#FFE45E" />
    <rect x="20" y="18" width="5" height="1" fill="#111111" />

    <rect x="21" y="13" width="12" height="4" fill="#111111" />
    <rect x="22" y="14" width="10" height="2" fill="#FFFFFF" />
    <rect x="23" y="14" width="6" height="1" fill="#397BFF" />

    <rect x="19" y="9" width="12" height="4" fill="#111111" />
    <rect x="20" y="10" width="10" height="2" fill="#C8F4F9" />
    <rect x="21" y="10" width="4" height="1" fill="#111111" />

    <rect x="22" y="5" width="11" height="4" fill="#111111" />
    <rect x="23" y="6" width="9" height="2" fill="#FFFFFF" />
    <rect x="24" y="6" width="3" height="1" fill="#A6D900" />
    <rect x="28" y="6" width="3" height="1" fill="#FF8500" />

    {/* Little magnifying question mark floating top */}
    <rect x="26" y="1" width="3" height="1" fill="#F52232" />
    <rect x="28" y="2" width="1" height="1" fill="#F52232" />
    <rect x="27" y="3" width="1" height="1" fill="#F52232" />
  </svg>
);

/** Crisp pixel icons for the 3-step How It Works section */
export const PixelStepIcon: React.FC<{ step: 1 | 2 | 3; className?: string }> = ({
  step,
  className = 'w-12 h-12',
}) => {
  if (step === 1) {
    return (
      <svg viewBox="0 0 16 16" className={`pixel-crisp ${className}`} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" fill="#111111" />
        <rect x="3" y="3" width="10" height="10" fill="#FFE45E" />
        <rect x="5" y="4" width="6" height="8" fill="#111111" />
        <rect x="6" y="5" width="4" height="6" fill="#FFFFFF" />
        <rect x="7" y="6" width="2" height="1" fill="#F52232" />
        <rect x="7" y="8" width="2" height="1" fill="#111111" />
        <rect x="7" y="10" width="2" height="1" fill="#397BFF" />
      </svg>
    );
  }
  if (step === 2) {
    return (
      <svg viewBox="0 0 16 16" className={`pixel-crisp ${className}`} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" fill="#111111" />
        <rect x="3" y="3" width="10" height="10" fill="#A6D900" />
        <rect x="4" y="4" width="6" height="6" fill="#111111" />
        <rect x="5" y="5" width="4" height="4" fill="#C8F4F9" />
        <rect x="5" y="5" width="1" height="1" fill="#FFFFFF" />
        <rect x="9" y="9" width="2" height="2" fill="#111111" />
        <rect x="10" y="10" width="2" height="2" fill="#FF8500" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={`pixel-crisp ${className}`} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" fill="#111111" />
      <rect x="3" y="3" width="10" height="10" fill="#C8F4F9" />
      <rect x="4" y="4" width="8" height="8" fill="#111111" />
      <rect x="5" y="5" width="6" height="6" fill="#FFFFFF" />
      <rect x="6" y="8" width="1" height="1" fill="#F52232" />
      <rect x="7" y="9" width="1" height="1" fill="#F52232" />
      <rect x="8" y="8" width="1" height="1" fill="#F52232" />
      <rect x="9" y="7" width="1" height="1" fill="#F52232" />
    </svg>
  );
};
