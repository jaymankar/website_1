/**
 * Guards against an upstream Framer Motion 15.0.3 (motion-dom) WAAPI bug in
 * TransformAnimation.sample() where `duration = end - now` can be -1ms to -4ms
 * when an animation finishes just before buildSoon() executes.
 *
 * Clamping negative finite `duration` values to 0 lets Firefox/WebKit/Chrome
 * complete the effect at its final keyframe instead of throwing a TypeError.
 */
export function installKeyframeEffectGuard(): void {
  if (typeof window === 'undefined' || typeof window.KeyframeEffect !== 'function') {
    return;
  }

  const NativeKeyframeEffect = window.KeyframeEffect;
  // Avoid double-wrapping in dev reloads
  if ((NativeKeyframeEffect as unknown as { __durationGuarded?: boolean }).__durationGuarded) {
    return;
  }

  const GuardedKeyframeEffect = function (
    this: KeyframeEffect,
    target: Element | null,
    keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
    options?: number | KeyframeEffectOptions
  ) {
    if (typeof options === 'number') {
      const safeDur = Number.isFinite(options) && options < 0 ? 0 : options;
      return new NativeKeyframeEffect(target, keyframes, safeDur);
    }

    if (options && typeof options === 'object') {
      const dur = options.duration;
      if (typeof dur === 'number' && Number.isFinite(dur) && dur < 0) {
        const clamped: KeyframeEffectOptions = { ...options, duration: 0 };
        return new NativeKeyframeEffect(target, keyframes, clamped);
      }
    }

    return new NativeKeyframeEffect(target, keyframes, options);
  } as unknown as typeof KeyframeEffect;

  GuardedKeyframeEffect.prototype = NativeKeyframeEffect.prototype;
  Object.setPrototypeOf(GuardedKeyframeEffect, NativeKeyframeEffect);
  (GuardedKeyframeEffect as unknown as { __durationGuarded?: boolean }).__durationGuarded = true;

  window.KeyframeEffect = GuardedKeyframeEffect;
}

installKeyframeEffectGuard();
