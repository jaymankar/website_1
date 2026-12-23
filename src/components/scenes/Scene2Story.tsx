import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { SplitText } from 'gsap/SplitText';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { ArrowDown, ArrowRight, RotateCcw, X } from 'lucide-react';
import { useDiary } from '../../context/DiaryContext';
import { GENERATED_ASSETS, type PosterItem } from '../../types/diary';
import { diaryAudio } from '../../utils/audio';
import { formatDaysTogether, formatPrettyDate } from '../../utils/imageCompress';
import {
  FlowerBorderStrip,
  PencilCircleWord,
  PressedFlowerBloom,
  StickerIcon,
  WashiTapeStrip,
} from '../illustrations/HandDrawnSVGs';
import { FromMeToYouScript, GrowingGardenSVG } from '../illustrations/StorySVGs';
import { SafeImage } from '../ui/SafeImage';
import { ChapterIntroBand } from '../ui/ChapterIntroBand';

gsap.registerPlugin(ScrollTrigger, Flip, DrawSVGPlugin, SplitText, MotionPathPlugin);

const TAPE_PALETTE = ['rose', 'sage', 'honey', 'terracotta'] as const;

interface Scene2StoryProps {
  onBackToTicket: () => void;
  onContinueToRooms: () => void;
}

export const Scene2Story: React.FC<Scene2StoryProps> = ({
  onBackToTicket,
  onContinueToRooms,
}) => {
  const { data, prefersReducedMotion } = useDiary();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trailPinRef = useRef<HTMLElement | null>(null);
  const gardenPinRef = useRef<HTMLElement | null>(null);
  const counterSectionRef = useRef<HTMLElement | null>(null);
  const posterNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [enlargedPoster, setEnlargedPoster] = useState<PosterItem | null>(null);
  const [displayDays, setDisplayDays] = useState(0);

  const totalDays = useMemo(() => formatDaysTogether(data.togetherDate), [data.togetherDate]);
  const yearsApprox = Math.floor(totalDays / 365);
  const remMonths = Math.floor((totalDays % 365) / 30);
  const totalHours = totalDays * 24;

  // Handle ESC to close Flip poster lightbox
  useEffect(() => {
    if (!enlargedPoster) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePoster();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enlargedPoster]);

  // Lenis smooth scroll synced with ScrollTrigger via gsap.ticker
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.off('scroll', onScroll);
      lenis.destroy();
    };
  }, [prefersReducedMotion]);

  // GSAP ScrollTrigger choreography
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    if (prefersReducedMotion) {
      setDisplayDays(totalDays);
      return;
    }

    const splitInstances: SplitText[] = [];

    const ctx = gsap.context(() => {
      // (a) Hero DrawSVG handwriting + flourish
      const heroStrokes = root.querySelectorAll('.hero-draw-stroke');
      const heroFlourish = root.querySelectorAll('.hero-draw-flourish');
      gsap.set(heroStrokes, { drawSVG: '0%' });
      gsap.set(heroFlourish, { drawSVG: '0%' });

      const heroTl = gsap.timeline({ delay: 0.15 });
      heroTl
        .to(heroStrokes, {
          drawSVG: '100%',
          duration: 0.52,
          stagger: 0.11,
          ease: 'power2.inOut',
        })
        .to(
          heroFlourish,
          { drawSVG: '100%', duration: 0.8, ease: 'power2.out' },
          '-=0.35'
        );

      // Hero couple illustration gentle rise with parallax
      gsap.fromTo(
        '.story-hero-couple',
        { y: 36, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.05, delay: 0.25, ease: 'power3.out' }
      );
      gsap.to('.story-hero-couple', {
        yPercent: -14,
        ease: 'none',
        scrollTrigger: {
          trigger: '.story-hero-section',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      // SplitText blur-to-sharp headings across chapters
      const headings = root.querySelectorAll<HTMLElement>('.story-split-heading');
      headings.forEach((el) => {
        const split = new SplitText(el, { type: 'words' });
        splitInstances.push(split);
        gsap.from(split.words, {
          y: 26,
          opacity: 0,
          filter: 'blur(8px)',
          duration: 0.72,
          stagger: 0.055,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            toggleActions: 'play none none reverse',
          },
        });
      });

      // (b) Photo trail: pinned arc MotionPath reveal
      if (trailPinRef.current && data.photos.length > 0) {
        const cards = gsap.utils.toArray<HTMLElement>('.trail-polaroid-card');
        const tapes = gsap.utils.toArray<HTMLElement>('.trail-polaroid-tape');

        cards.forEach((card, i) => {
          const finalRot = i % 2 === 0 ? -4 + (i % 3) * 1.4 : 4 - (i % 3) * 1.2;
          const finalX = (i % 3 - 1) * 16;
          const finalY = (i % 2 === 0 ? -6 : 8) + i * 1.2;

          if (i === 0) {
            gsap.set(card, { x: finalX, y: finalY, rotation: finalRot, opacity: 1, scale: 1 });
            if (tapes[i]) gsap.set(tapes[i], { scale: 1, opacity: 0.9 });
          } else {
            gsap.set(card, { x: -240, y: 170, rotation: -24, opacity: 0, scale: 0.78 });
            if (tapes[i]) gsap.set(tapes[i], { scale: 0.2, opacity: 0 });
          }
        });

        const trailTl = gsap.timeline({
          scrollTrigger: {
            trigger: trailPinRef.current,
            start: 'top top',
            end: `+=${Math.max(1200, data.photos.length * 320)}`,
            pin: true,
            scrub: 0.85,
            anticipatePin: 1,
            onUpdate: (self) => {
              const idx = Math.min(
                data.photos.length - 1,
                Math.floor(self.progress * data.photos.length)
              );
              setActivePhotoIndex(idx);
            },
          },
        });

        cards.forEach((card, i) => {
          if (i === 0) return;
          const fromSide = i % 2 === 1 ? 1 : -1;
          const finalRot = i % 2 === 0 ? -3.5 + (i % 3) * 1.3 : 3.5 - (i % 3) * 1.1;
          const finalX = (i % 3 - 1) * 14;
          const finalY = (i % 2 === 0 ? -5 : 7) + i * 1.2;

          trailTl
            .to(card, {
              motionPath: {
                path: [
                  { x: fromSide * 260, y: 150 },
                  { x: fromSide * 85, y: -90 },
                  { x: finalX, y: finalY },
                ],
                curviness: 1.35,
              },
              rotation: finalRot,
              scale: 1,
              opacity: 1,
              duration: 1,
              ease: 'power2.out',
            })
            .to(
              tapes[i],
              { scale: 1, opacity: 0.9, duration: 0.28, ease: 'back.out(2.2)' },
              '-=0.22'
            )
            .to({}, { duration: 0.22 }); // breathing pause per polaroid
        });
      }

      // (c) Big taped posters sliding in from alternating sides with parallax
      const posters = gsap.utils.toArray<HTMLElement>('.story-poster-item');
      posters.forEach((poster, i) => {
        const dir = i % 2 === 0 ? -1 : 1;
        gsap.fromTo(
          poster,
          { x: dir * 70, y: 40, rotation: dir * 4, opacity: 0 },
          {
            x: 0,
            y: 0,
            rotation: i % 2 === 0 ? -1.4 : 1.5,
            opacity: 1,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: poster,
              start: 'top 86%',
              end: 'top 46%',
              scrub: 0.5,
            },
          }
        );

        gsap.to(poster, {
          yPercent: i % 2 === 0 ? -8 : 8,
          ease: 'none',
          scrollTrigger: {
            trigger: poster,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });
      });

      // (d) Quote card marker highlights wiping in via clip-path
      const markers = gsap.utils.toArray<HTMLElement>('.marker-wipe-bg');
      if (markers.length > 0) {
        gsap.to(markers, {
          clipPath: 'inset(0 0% 0 0)',
          stagger: 0.22,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.story-quote-card',
            start: 'top 76%',
            end: 'bottom 58%',
            scrub: 0.6,
          },
        });
      }

      // (e) Pinned Growing Garden: DrawSVG vines -> leaves -> staggered petals -> butterflies MotionPath -> "keep going" tag
      if (gardenPinRef.current) {
        const vines = root.querySelectorAll('.garden-vine');
        const leaves = root.querySelectorAll('.garden-leaf');
        const petals = root.querySelectorAll('.garden-petal');
        const centers = root.querySelectorAll('.garden-center');
        const bf1 = root.querySelector('.garden-butterfly-1');
        const bf2 = root.querySelector('.garden-butterfly-2');

        gsap.set(vines, { drawSVG: '0%' });
        gsap.set(leaves, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(petals, { scale: 0, opacity: 0, transformOrigin: '0px 0px' });
        gsap.set(centers, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set('.garden-keep-going', { opacity: 0, y: 18 });

        const gardenTl = gsap.timeline({
          scrollTrigger: {
            trigger: gardenPinRef.current,
            start: 'top top',
            end: '+=1900',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
          },
        });

        gardenTl
          .to(vines, {
            drawSVG: '100%',
            duration: 1.5,
            stagger: 0.14,
            ease: 'power1.inOut',
          })
          .to(
            leaves,
            {
              scale: 1,
              opacity: 0.85,
              duration: 0.55,
              stagger: 0.06,
              ease: 'back.out(1.7)',
            },
            '-=0.9'
          )
          .to(
            petals,
            {
              scale: 1,
              opacity: 0.94,
              duration: 0.55,
              stagger: { amount: 0.95, from: 'start' },
              ease: 'back.out(1.8)',
            },
            '-=0.45'
          )
          .to(
            centers,
            {
              scale: 1,
              opacity: 1,
              duration: 0.35,
              stagger: 0.08,
              ease: 'back.out(2)',
            },
            '-=0.65'
          )
          .to('.garden-keep-going', {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: 'power2.out',
          });

        if (bf1) {
          gardenTl.to(
            bf1,
            {
              motionPath: {
                path: '#garden-flight-1',
                align: '#garden-flight-1',
                alignOrigin: [0.5, 0.5],
              },
              rotation: 12,
              duration: 2.2,
              ease: 'sine.inOut',
            },
            0.35
          );
        }

        if (bf2) {
          gardenTl.to(
            bf2,
            {
              motionPath: {
                path: '#garden-flight-2',
                align: '#garden-flight-2',
                alignOrigin: [0.5, 0.5],
              },
              rotation: -14,
              duration: 2.2,
              ease: 'sine.inOut',
            },
            0.55
          );
        }
      }

      // (f) Days of us counter count-up when entering view
      if (counterSectionRef.current) {
        const counterObj = { val: 0 };
        ScrollTrigger.create({
          trigger: counterSectionRef.current,
          start: 'top 78%',
          once: true,
          onEnter: () => {
            gsap.to(counterObj, {
              val: totalDays,
              duration: 1.8,
              ease: 'power3.out',
              onUpdate: () => setDisplayDays(Math.round(counterObj.val)),
            });
          },
        });
      }
    }, root);

    return () => {
      splitInstances.forEach((s) => s.revert());
      ctx.revert();
      ScrollTrigger.getAll().forEach((st) => st.kill());
    };
  }, [data.photos.length, prefersReducedMotion, totalDays]);

  const openPoster = (poster: PosterItem) => {
    const el = posterNodeRefs.current[poster.id];
    diaryAudio.playPaperRustle();
    if (el && !prefersReducedMotion) {
      flipStateRef.current = Flip.getState(el);
    }
    setEnlargedPoster(poster);
    window.requestAnimationFrame(() => {
      const target = document.getElementById('flip-poster-modal-card');
      if (target && flipStateRef.current && !prefersReducedMotion) {
        Flip.from(flipStateRef.current, {
          targets: target,
          duration: 0.52,
          ease: 'power3.out',
          absolute: false,
          scale: true,
        });
      }
    });
  };

  const closePoster = () => {
    diaryAudio.playTick();
    setEnlargedPoster(null);
    flipStateRef.current = null;
  };

  return (
    <div ref={rootRef} className="relative w-full overflow-x-clip">
      {/* (a) HERO — Paper cream */}
      <section className="story-hero-section relative min-h-screen w-full flex flex-col items-center justify-center px-5 pt-24 pb-16 bg-[#F7EFE2]">
        <img
          src={GENERATED_ASSETS.driedFlowerCorner}
          alt=""
          referrerPolicy="no-referrer"
          className="blend-paper animate-sway pointer-events-none absolute top-0 left-0 w-44 sm:w-64 opacity-70 select-none"
        />
        <img
          src={GENERATED_ASSETS.driedFlowerCorner}
          alt=""
          referrerPolicy="no-referrer"
          className="blend-paper animate-sway pointer-events-none absolute bottom-0 right-0 w-40 sm:w-60 opacity-60 rotate-180 select-none"
          style={{ animationDelay: '-2s' }}
        />

        <div className="relative z-10 w-full max-w-[920px] mx-auto flex flex-col items-center text-center">
          <p className="font-label text-terracotta mb-4">
            our story · for {data.herName || 'you'}
          </p>

          <FromMeToYouScript className="mb-3" />

          <p className="font-hand text-2xl sm:text-[1.85rem] text-ink-soft max-w-xl leading-snug mb-8">
            Dheere dheere scroll karo — har page mein humari ek chhoti si yaad chhupi hui hai.
          </p>

          {/* Rising couple illustration card */}
          <div className="story-hero-couple relative diary-card p-3 sm:p-4 max-w-[440px] w-full -rotate-1">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
              <WashiTapeStrip color="rose" rotate={-4} />
            </div>
            <div className="aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-[#f7efe2]">
              <SafeImage
                src={GENERATED_ASSETS.heroCouple}
                alt="Gouache illustration of couple forehead to forehead"
                fallbackLabel="Illustration unavailable"
                loading="eager"
                className="w-full h-full object-cover blend-paper"
              />
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="font-hand text-2xl text-ink">
                {data.herName} &amp; {data.yourName}
              </span>
              <span className="font-mono text-[11px] text-ink-muted">
                {formatPrettyDate(data.togetherDate)}
              </span>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center gap-1.5 text-ink-muted">
            <span className="font-label">scroll gently</span>
            <ArrowDown className="w-4 h-4 animate-bounce text-terracotta" />
          </div>
        </div>
      </section>

      {/* (b) PHOTO TRAIL — Parchment (pinned MotionPath polaroids) */}
      <section
        ref={trailPinRef}
        className="relative min-h-screen w-full flex flex-col items-center justify-center px-5 py-16 bg-[#EBDDC6] linen-weave"
      >
        <div className="w-full max-w-[1000px] mx-auto flex flex-col items-center text-center">
          {(() => {
            const memChapter = data.chapters?.find((c) => c.key === 'memories');
            return memChapter ? (
              <ChapterIntroBand
                number={memChapter.number}
                title={memChapter.title}
                intro={memChapter.intro}
                flower="daisy"
                className="mb-4"
              />
            ) : (
              <p className="font-label text-ink-soft mb-2">
                the polaroid trail
              </p>
            );
          })()}
          <h2
            className="story-split-heading font-display-tight text-ink mb-3"
            style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.7rem)' }}
          >
            Snapshots pinned between <PencilCircleWord>pages</PencilCircleWord>
          </h2>
          <p className="font-mono text-xs text-ink-muted mb-8 tabular-nums">
            {prefersReducedMotion
              ? `${data.photos.length} memories`
              : `${String(activePhotoIndex + 1).padStart(2, '0')} / ${String(
                  data.photos.length
                ).padStart(2, '0')} · keep scrolling to drop the next polaroid`}
          </p>

          {prefersReducedMotion ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
              {data.photos.map((photo, i) => (
                <div
                  key={photo.id}
                  className="relative polaroid-frame"
                  style={{ transform: `rotate(${i % 2 === 0 ? -1.8 : 1.6}deg)` }}
                >
                  <div className="aspect-[4/3] rounded-[2px] overflow-hidden bg-[#f5ede0] ring-1 ring-[#3a2a24]/8 flex items-center justify-center">
                    <SafeImage
                      src={photo.url}
                      alt={photo.caption}
                      fallbackLabel="Photo missing"
                      className="w-full h-full object-contain"
                      loading="eager"
                    />
                  </div>
                  <div className="mt-3 px-0.5 flex items-baseline justify-between gap-2 text-left">
                    <p className="font-hand text-[1.28rem] text-ink leading-snug">{photo.caption}</p>
                    <span className="font-mono text-[10px] text-ink-muted shrink-0 tabular-nums">
                      #{String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="relative w-full max-w-[420px] h-[360px] sm:h-[410px] flex items-center justify-center">
              {data.photos.map((photo, i) => (
                <div
                  key={photo.id}
                  className="trail-polaroid-card polaroid-frame absolute inset-x-0 mx-auto w-[92%] max-w-[370px]"
                  style={{ zIndex: i + 1 }}
                >
                  <div className="trail-polaroid-tape absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
                    <WashiTapeStrip
                      color={TAPE_PALETTE[i % TAPE_PALETTE.length]}
                      rotate={i % 2 === 0 ? -6 : 5}
                    />
                  </div>
                  <div className="aspect-[4/3] w-full rounded-[2px] overflow-hidden bg-[#f5ede0] ring-1 ring-[#3a2a24]/8 flex items-center justify-center">
                    <SafeImage
                      src={photo.url}
                      alt={photo.caption}
                      fallbackLabel="Photo missing"
                      className="w-full h-full object-contain"
                      loading="eager"
                    />
                  </div>
                  <div className="mt-3.5 px-1 flex items-start justify-between gap-2 text-left">
                    <p className="font-hand text-[1.45rem] leading-snug text-ink">
                      {photo.caption}
                    </p>
                    <span className="font-mono text-[10px] text-ink-muted shrink-0 pt-1.5 tabular-nums">
                      #{String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* (c) POSTERS — Sage-tinted linen (alternating slide + GSAP Flip enlarge) */}
      <section className="relative w-full px-5 sm:px-8 py-24 sm:py-32 bg-[#ECEEE6] linen-weave">
        <div className="max-w-[1040px] mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <p className="font-label text-sage-deep mb-2">
              taped keepsakes
            </p>
            <h2
              className="story-split-heading font-display-tight text-ink"
              style={{ fontSize: 'clamp(1.9rem, 4vw, 3.1rem)' }}
            >
              Things too big for a tiny <PencilCircleWord color="#5E7459">corner</PencilCircleWord>
            </h2>
            <p className="font-mono text-xs text-ink-muted mt-3">
              tap any taped poster to inspect it up close
            </p>
          </div>

          <div className="space-y-16 sm:space-y-20">
            {data.posters.map((poster, i) => {
              const alignRight = i % 2 === 1;
              return (
                <div
                  key={poster.id}
                  className={`flex ${alignRight ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    ref={(el) => {
                      posterNodeRefs.current[poster.id] = el;
                    }}
                    role="button"
                    tabIndex={0}
                    onClick={() => openPoster(poster)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openPoster(poster);
                      }
                    }}
                    className="story-poster-item group relative diary-card stitched-inset p-4 sm:p-5 w-full md:w-[76%] lg:w-[68%] cursor-zoom-in transition-shadow hover:shadow-2xl focus-visible:outline-terracotta"
                  >
                    <div className="absolute -top-3.5 left-7 z-10">
                      <WashiTapeStrip color={TAPE_PALETTE[i % TAPE_PALETTE.length]} rotate={-14} />
                    </div>
                    <div className="absolute -top-3.5 right-7 z-10">
                      <WashiTapeStrip
                        color={TAPE_PALETTE[(i + 2) % TAPE_PALETTE.length]}
                        rotate={12}
                      />
                    </div>

                    <div className="aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-[#f4ece0]">
                      <SafeImage
                        src={poster.url}
                        alt={poster.caption}
                        fallbackLabel="Poster missing"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        loading="eager"
                      />
                    </div>

                    <div className="mt-4 px-2 flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-hand text-2xl sm:text-[1.7rem] text-ink leading-snug">
                        {poster.caption}
                      </p>
                      <span className="font-mono text-[11px] text-ink-muted">
                        keepsake 0{i + 1} · tap to zoom
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* (d) QUOTE CARD — Rose watercolor wash (lined paper + marker highlight wipe) */}
      <section className="relative w-full px-5 sm:px-8 py-28 sm:py-36 bg-[#F4E4E6]">
        <div className="max-w-[780px] mx-auto">
          <div className="story-quote-card relative diary-card lined-paper stitched-inset p-8 sm:p-14 -rotate-1">
            <div className="hidden sm:block absolute -top-3.5 left-12 z-10">
              <WashiTapeStrip color="honey" rotate={-6} />
            </div>
            <div className="absolute -bottom-5 -right-4 rotate-12 pointer-events-none">
              <PressedFlowerBloom type="rose" size={68} bloomed />
            </div>

            <p className="font-label text-[#7a3e48] mb-5">
              margin note
            </p>

            <blockquote
              className="font-display text-ink leading-[1.45] tracking-[-0.015em]"
              style={{ fontSize: 'clamp(1.45rem, 3.1vw, 2.25rem)' }}
            >
              &ldquo;Tumhari sabse pyari baat yeh hai ki tum{' '}
              <span className="marker-wipe">
                <span className="marker-wipe-bg bg-[#E3B04B]/45" aria-hidden="true" />
                ordinary shaamon
              </span>{' '}
              ko bhi aise yaadgar bana deti ho, jaise koi{' '}
              <span className="marker-wipe">
                <span className="marker-wipe-bg bg-[#D98E9B]/48" aria-hidden="true" />
                purani movie
              </span>{' '}
              chal rahi ho — aur mujhe bas{' '}
              <span className="marker-wipe">
                <span className="marker-wipe-bg bg-[#8FA68A]/42" aria-hidden="true" />
                woh aakhiri chai
              </span>{' '}
              kabhi khatam nahi hone deni.&rdquo;
            </blockquote>

            <div className="mt-8 flex items-center gap-3">
              <StickerIcon name="chai" size={26} />
              <span className="font-hand text-2xl text-ink-soft">
                — scribbled in the margin by {data.yourName || 'me'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* (e) GROWING GARDEN — Sage-tinted linen (pinned DrawSVG vines + staggered petals + butterflies MotionPath) */}
      <section
        ref={gardenPinRef}
        className="relative min-h-screen w-full flex flex-col items-center justify-center px-5 py-16 bg-[#ECEEE6] overflow-hidden"
      >
        <div className="w-full max-w-[920px] mx-auto text-center">
          <p className="font-label text-sage-deep mb-2">
            the growing garden
          </p>
          <h2
            className="story-split-heading font-display-tight text-ink mb-2"
            style={{ fontSize: 'clamp(1.85rem, 4vw, 3rem)' }}
          >
            Everything we grew <PencilCircleWord color="#5E7459">slowly</PencilCircleWord>
          </h2>
          <p className="font-hand text-2xl text-ink-soft mb-4">
            Har ek scroll ke saath thoda aur khil raha hai…
          </p>

          <GrowingGardenSVG />

          <div className="garden-keep-going mt-4 flex flex-col items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl bg-[#fbf6ed] border border-sage-deep/30 px-5 py-2 font-mono text-xs text-sage-deep shadow-sm">
              <span>full bloom · keep going</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </section>

      {/* (f) COUNTER "days of us" — Warm paper */}
      <section
        ref={counterSectionRef}
        className="relative min-h-[85vh] w-full flex flex-col items-center justify-center px-5 py-24 bg-[#F7EFE2]"
      >
        <div className="w-full max-w-[780px] mx-auto text-center flex flex-col items-center">
          <FlowerBorderStrip className="max-w-lg mb-8 opacity-75" />

          <p className="font-label text-terracotta mb-4">
            counting quietly
          </p>

          <div
            className="font-display font-semibold text-ink tabular-nums leading-none"
            style={{ fontSize: 'clamp(4rem, 13vw, 8.5rem)' }}
          >
            {displayDays.toLocaleString()}
          </div>

          <p className="font-hand text-4xl sm:text-5xl text-terracotta mt-2">
            days of us
          </p>

          <p className="mt-5 font-mono text-xs sm:text-sm text-ink-muted tabular-nums">
            {yearsApprox} years · {remMonths} months · {totalHours.toLocaleString()} hours of stories · since{' '}
            {formatPrettyDate(data.togetherDate)}
          </p>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => {
                diaryAudio.playPaperRustle();
                onBackToTicket();
              }}
              className="linen-btn"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Back to ticket</span>
            </button>
            <button
              type="button"
              onClick={() => {
                diaryAudio.playChime();
                onContinueToRooms();
              }}
              className="cloth-btn"
            >
              <span>Continue to the rooms</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* GSAP Flip enlarged poster modal */}
      {enlargedPoster && (
        <div
          className="fixed inset-0 z-[70] bg-[#3a2a24]/55 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={closePoster}
          role="dialog"
          aria-modal="true"
          aria-label={enlargedPoster.caption}
        >
          <div
            id="flip-poster-modal-card"
            onClick={(e) => e.stopPropagation()}
            className="relative diary-card stitched-inset p-4 sm:p-6 max-w-[820px] w-full"
          >
            <button
              type="button"
              onClick={closePoster}
              aria-label="Close poster"
              className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#fffcf6] border border-[#3a2a24]/18 flex items-center justify-center text-ink hover:bg-[#f2dfe2] hover:text-terracotta shadow-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-[#f4ece0]">
              <SafeImage
                src={enlargedPoster.url}
                alt={enlargedPoster.caption}
                fallbackLabel="Poster missing"
                loading="eager"
                className="w-full h-full object-contain bg-[#f9f3e8]"
              />
            </div>

            <p className="mt-4 px-2 font-hand text-2xl sm:text-3xl text-ink text-center">
              {enlargedPoster.caption}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
