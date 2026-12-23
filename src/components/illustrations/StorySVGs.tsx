import React from 'react';

/**
 * Hand-lettered calligraphic strokes spelling "From me to you."
 * Rendered as real SVG paths so GSAP DrawSVGPlugin writes it cleanly across the page.
 */
export const FromMeToYouScript: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 680 120"
    className={`w-full max-w-[620px] h-auto overflow-visible ${className}`}
    fill="none"
    stroke="#3A2A24"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="From me to you."
  >
    {/* Subtle underline flourish */}
    <path
      className="hero-draw-flourish"
      d="M84 96 C210 108, 430 84, 592 94"
      stroke="#C4694A"
      strokeWidth="2.6"
      strokeOpacity="0.65"
    />
    {/* F */}
    <path className="hero-draw-stroke" d="M36 28 C58 20, 78 20, 92 22 M54 24 C48 48, 42 70, 38 86 M40 54 C54 52, 68 50, 78 52" strokeWidth="4.2" />
    {/* r */}
    <path className="hero-draw-stroke" d="M88 54 C86 66, 84 78, 84 82 C88 68, 98 54, 110 54" strokeWidth="3.8" />
    {/* o */}
    <path className="hero-draw-stroke" d="M132 54 C118 54, 112 68, 116 78 C122 86, 138 84, 144 72 C148 62, 142 54, 132 54 Z" strokeWidth="3.8" />
    {/* m */}
    <path className="hero-draw-stroke" d="M158 56 C156 68, 154 80, 154 82 C158 66, 168 54, 176 58 C182 62, 180 76, 178 82 C182 66, 192 54, 202 58 C208 62, 206 76, 206 82" strokeWidth="3.8" />

    {/* m */}
    <path className="hero-draw-stroke" d="M242 56 C240 68, 238 80, 238 82 C242 66, 252 54, 260 58 C266 62, 264 76, 262 82 C266 66, 276 54, 286 58 C292 62, 290 76, 290 82" strokeWidth="3.8" />
    {/* e */}
    <path className="hero-draw-stroke" d="M304 70 C318 70, 330 64, 328 56 C324 50, 308 54, 304 68 C302 80, 316 86, 332 78" strokeWidth="3.8" />

    {/* t */}
    <path className="hero-draw-stroke" d="M374 30 C370 50, 366 70, 368 80 C370 86, 382 86, 390 78 M358 52 C370 50, 384 50, 392 52" strokeWidth="3.8" />
    {/* o */}
    <path className="hero-draw-stroke" d="M414 54 C400 54, 394 68, 398 78 C404 86, 420 84, 426 72 C430 62, 424 54, 414 54 Z" strokeWidth="3.8" />

    {/* y */}
    <path className="hero-draw-stroke" d="M466 56 C462 72, 466 82, 476 80 C486 78, 492 64, 496 56 C490 80, 480 100, 466 108 C456 112, 452 104, 460 94" strokeWidth="4" stroke="#C4694A" />
    {/* o */}
    <path className="hero-draw-stroke" d="M522 54 C508 54, 502 68, 506 78 C512 86, 528 84, 534 72 C538 62, 532 54, 522 54 Z" strokeWidth="4" stroke="#C4694A" />
    {/* u */}
    <path className="hero-draw-stroke" d="M550 56 C546 70, 548 82, 560 80 C570 78, 578 66, 582 56 C578 68, 576 80, 582 82" strokeWidth="4" stroke="#C4694A" />
    {/* period */}
    <path className="hero-draw-stroke" d="M604 80 C605 80, 606 81, 606 82" strokeWidth="6.5" stroke="#C4694A" />
  </svg>
);

export const GardenButterfly: React.FC<{
  tint?: 'rose' | 'honey';
  className?: string;
}> = ({ tint = 'rose', className = '' }) => {
  const wingFill = tint === 'rose' ? '#D98E9B' : '#E3B04B';
  const lowerFill = tint === 'rose' ? '#E3B04B' : '#D98E9B';
  return (
    <svg
      width="46"
      height="40"
      viewBox="0 0 48 42"
      className={`overflow-visible drop-shadow-sm ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <g className="butterfly-wings">
        <path
          d="M24 21 C15 7, 4 9, 6 20 C8 27, 16 26, 24 21 Z"
          fill={wingFill}
          fillOpacity="0.88"
          stroke="#3A2A24"
          strokeWidth="1.4"
        />
        <path
          d="M24 21 C33 7, 44 9, 42 20 C40 27, 32 26, 24 21 Z"
          fill={wingFill}
          fillOpacity="0.88"
          stroke="#3A2A24"
          strokeWidth="1.4"
        />
        <path
          d="M24 21 C16 26, 12 34, 18 36 C22 37, 24 31, 24 21 Z"
          fill={lowerFill}
          fillOpacity="0.85"
          stroke="#3A2A24"
          strokeWidth="1.3"
        />
        <path
          d="M24 21 C32 26, 36 34, 30 36 C26 37, 24 31, 24 21 Z"
          fill={lowerFill}
          fillOpacity="0.85"
          stroke="#3A2A24"
          strokeWidth="1.3"
        />
      </g>
      <path d="M24 12 v22" stroke="#3A2A24" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 10 l2 4 l2-4" stroke="#3A2A24" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
};

interface BloomSpec {
  cx: number;
  cy: number;
  r: number;
  color: string;
  center: string;
  petals: number;
  kind: 'round' | 'pointed';
}

const GARDEN_BLOOMS: BloomSpec[] = [
  { cx: 148, cy: 204, r: 22, color: '#D98E9B', center: '#E3B04B', petals: 6, kind: 'round' },
  { cx: 266, cy: 118, r: 26, color: '#FFF8EC', center: '#E3B04B', petals: 10, kind: 'pointed' },
  { cx: 400, cy: 86, r: 30, color: '#D98E9B', center: '#C4694A', petals: 8, kind: 'round' },
  { cx: 538, cy: 132, r: 25, color: '#E3B04B', center: '#C4694A', petals: 6, kind: 'round' },
  { cx: 654, cy: 196, r: 24, color: '#C4694A', center: '#F3CE7D', petals: 8, kind: 'pointed' },
  { cx: 326, cy: 238, r: 19, color: '#9B8BA8', center: '#E3B04B', petals: 6, kind: 'pointed' },
  { cx: 484, cy: 252, r: 20, color: '#E8ABB6', center: '#E3B04B', petals: 7, kind: 'round' },
];

export const GrowingGardenSVG: React.FC = () => (
  <div className="relative w-full max-w-[820px] mx-auto select-none">
    <svg
      viewBox="0 0 800 420"
      className="w-full h-auto overflow-visible"
      fill="none"
      aria-label="Growing pressed-flower garden"
    >
      {/* Hidden MotionPath tracks for the 2 butterflies */}
      <path
        id="garden-flight-1"
        d="M80 310 C180 180, 320 260, 420 130 C520 20, 650 120, 740 86"
        stroke="none"
      />
      <path
        id="garden-flight-2"
        d="M720 330 C610 210, 480 280, 370 160 C270 60, 150 160, 70 112"
        stroke="none"
      />

      {/* Soft ground hill */}
      <path
        d="M20 412 Q220 374, 410 396 T780 412"
        stroke="#8FA68A"
        strokeWidth="2.5"
        strokeOpacity="0.45"
        strokeLinecap="round"
      />

      {/* 5 Main upward-growing vines (animated with DrawSVGPlugin) */}
      <path
        className="garden-vine"
        d="M170 406 C152 332, 198 286, 148 204"
        stroke="#5E7459"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        className="garden-vine"
        d="M288 406 C246 314, 314 236, 266 118"
        stroke="#5E7459"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        className="garden-vine"
        d="M402 410 C382 292, 434 212, 400 86"
        stroke="#4F654B"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        className="garden-vine"
        d="M524 406 C560 318, 496 242, 538 132"
        stroke="#5E7459"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        className="garden-vine"
        d="M636 406 C672 332, 608 284, 654 196"
        stroke="#5E7459"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Two inner accent stems */}
      <path
        className="garden-vine"
        d="M342 406 C322 338, 344 294, 326 238"
        stroke="#8FA68A"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        className="garden-vine"
        d="M466 406 C498 346, 466 300, 484 252"
        stroke="#8FA68A"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Leaves positioned along stems */}
      {[
        { x: 162, y: 318, r: -38 },
        { x: 184, y: 274, r: 34 },
        { x: 266, y: 304, r: -42 },
        { x: 294, y: 224, r: 36 },
        { x: 388, y: 294, r: -34 },
        { x: 418, y: 230, r: 38 },
        { x: 392, y: 166, r: -30 },
        { x: 526, y: 296, r: 36 },
        { x: 516, y: 214, r: -38 },
        { x: 642, y: 312, r: 34 },
        { x: 632, y: 256, r: -32 },
      ].map((leaf, i) => (
        <ellipse
          key={i}
          className="garden-leaf"
          cx={leaf.x}
          cy={leaf.y}
          rx="18"
          ry="7.5"
          transform={`rotate(${leaf.r} ${leaf.x} ${leaf.y})`}
          fill="#8FA68A"
          fillOpacity="0.82"
          stroke="#3A2A24"
          strokeWidth="1.2"
          strokeOpacity="0.48"
        />
      ))}

      {/* Multi-petal blooms anchored right at each vine tip */}
      {GARDEN_BLOOMS.map((b, bIdx) => (
        <g key={bIdx} className="garden-bloom" transform={`translate(${b.cx} ${b.cy})`}>
          {Array.from({ length: b.petals }).map((_, pIdx) => {
            const angle = (360 / b.petals) * pIdx;
            const d =
              b.kind === 'round'
                ? `M0 0 C-${b.r * 0.45} -${b.r * 0.35}, -${b.r * 0.45} -${b.r}, 0 -${b.r} C${b.r * 0.45} -${b.r}, ${b.r * 0.45} -${b.r * 0.35}, 0 0 Z`
                : `M0 0 C-${b.r * 0.25} -${b.r * 0.4}, -${b.r * 0.22} -${b.r * 0.85}, 0 -${b.r * 1.08} C${b.r * 0.22} -${b.r * 0.85}, ${b.r * 0.25} -${b.r * 0.4}, 0 0 Z`;
            return (
              <path
                key={pIdx}
                className="garden-petal"
                d={d}
                transform={`rotate(${angle})`}
                fill={b.color}
                fillOpacity="0.92"
                stroke="#3A2A24"
                strokeWidth="1.2"
                strokeOpacity="0.52"
              />
            );
          })}
          <circle
            className="garden-center"
            r={b.r * 0.28}
            fill={b.center}
            stroke="#3A2A24"
            strokeWidth="1.2"
            strokeOpacity="0.58"
          />
        </g>
      ))}
    </svg>

    {/* Two butterflies traveling along MotionPaths inside SVG coordinate box */}
    <div
      className="garden-butterfly-1 pointer-events-none absolute top-0 left-0 z-10"
      aria-hidden="true"
    >
      <GardenButterfly tint="rose" />
    </div>
    <div
      className="garden-butterfly-2 pointer-events-none absolute top-0 left-0 z-10"
      aria-hidden="true"
    >
      <GardenButterfly tint="honey" />
    </div>
  </div>
);
