// A duration token in milliseconds, whether the stylesheet says "360ms" or, once the
// build has shortened it, ".36s". 0 with reduced motion (design-system/tokens/motion.css).
export default function motionMs(token, element = document.documentElement) {
  const value = getComputedStyle(element).getPropertyValue(token).trim();
  const number = parseFloat(value) || 0;
  return /[\d.]s$/.test(value) ? Math.round(number * 1000) : number;
}
