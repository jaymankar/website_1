import React from 'react';

/**
 * Hand-lettered SVG strokes spelling "Happy Birthday,"
 * animated via GSAP DrawSVGPlugin once the candles are blown out.
 */
export const HappyBirthdayScript: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 640 96"
    className={`w-full max-w-[560px] h-auto overflow-visible ${className}`}
    fill="none"
    stroke="#3A2A24"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Happy Birthday"
  >
    {/* H */}
    <path className="hb-draw" d="M24 22 L20 74 M54 22 L50 74 M22 48 L52 46" strokeWidth="4" />
    {/* a */}
    <path className="hb-draw" d="M84 48 C68 46, 62 60, 68 70 C74 78, 86 70, 90 54 C88 64, 90 74, 96 74" strokeWidth="3.6" />
    {/* p */}
    <path className="hb-draw" d="M112 46 L108 90 M110 52 C122 42, 134 50, 130 64 C126 74, 114 74, 110 68" strokeWidth="3.6" />
    {/* p */}
    <path className="hb-draw" d="M148 46 L144 90 M146 52 C158 42, 170 50, 166 64 C162 74, 150 74, 146 68" strokeWidth="3.6" />
    {/* y */}
    <path className="hb-draw" d="M182 46 C180 60, 184 70, 194 68 C202 66, 208 54, 210 46 C206 68, 196 86, 182 92" strokeWidth="3.6" />

    {/* B */}
    <path className="hb-draw" d="M254 22 L248 74 M252 24 C276 20, 282 36, 258 46 C284 46, 286 72, 248 72" strokeWidth="4" stroke="#C4694A" />
    {/* i */}
    <path className="hb-draw" d="M300 46 L298 72 M302 32 L302 34" strokeWidth="3.6" stroke="#C4694A" />
    {/* r */}
    <path className="hb-draw" d="M318 48 L316 72 C320 56, 328 46, 338 48" strokeWidth="3.6" stroke="#C4694A" />
    {/* t */}
    <path className="hb-draw" d="M358 26 L354 68 C354 74, 364 76, 370 68 M344 46 L368 44" strokeWidth="3.6" stroke="#C4694A" />
    {/* h */}
    <path className="hb-draw" d="M384 24 L380 72 C384 54, 398 44, 404 52 C406 60, 404 68, 406 72" strokeWidth="3.6" stroke="#C4694A" />
    {/* d */}
    <path className="hb-draw" d="M446 48 C430 46, 422 58, 426 68 C430 76, 444 72, 448 56 M452 22 L446 72" strokeWidth="3.6" stroke="#C4694A" />
    {/* a */}
    <path className="hb-draw" d="M484 48 C468 46, 462 60, 468 70 C474 78, 486 70, 490 54 C488 64, 490 74, 496 74" strokeWidth="3.6" stroke="#C4694A" />
    {/* y */}
    <path className="hb-draw" d="M514 46 C512 60, 516 70, 526 68 C534 66, 540 54, 542 46 C538 68, 528 86, 514 92" strokeWidth="3.6" stroke="#C4694A" />
    {/* comma */}
    <path className="hb-draw" d="M558 68 C560 76, 556 84, 550 88" strokeWidth="3.6" stroke="#C4694A" />
  </svg>
);
