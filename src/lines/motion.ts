/* Shared by every drawing on the site, so photographs and figures move the same way. */

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;
export const ease = (value: number) => value * value * (3 - 2 * value);

/** 0 before `from`, 1 after `to`, and smooth between them. */
export const rise = (from: number, to: number, value: number) => ease(clamp((value - from) / (to - from)));

/** Moves a value toward its target at a rate that doesn't depend on the frame rate. */
export const near = (value: number, target: number, rate: number, delta: number) => target + (value - target) * Math.exp(-rate * delta);

/** 0 to 1 as a soft front crosses the sheet from left to right. The engraver's shader has the same function. */
export const sweep = (amount: number, across: number, late: number, softness: number) =>
  ease(clamp((amount * (1 + softness + .3) - across - late * .3) / softness));

/** The same "random" number every time for the same input. */
export const hash = (value: number) => {
  const wide = Math.sin(value * 127.1) * 43758.5453;
  return wide - Math.floor(wide);
};
