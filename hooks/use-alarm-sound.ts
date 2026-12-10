'use client';

import { useCallback, useEffect, useState } from 'react';

// One shared AudioContext for the page. Browsers only let it make sound after the
// person has clicked or tapped the page at least once (autoplay policy).
let context: AudioContext | null = null;
const getContext = () => (context ??= new AudioContext());

const BEEP_EVERY_MS = 1000;

/** A two-tone siren beep (about half a second), made with the Web Audio API: no sound file needed. */
function beep(ctx: AudioContext) {
  const start = ctx.currentTime;
  [880, 660].forEach((frequency, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.18, start + i * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, start + i * 0.25 + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start + i * 0.25);
    osc.stop(start + i * 0.25 + 0.25);
  });
}

/**
 * Repeats an alarm beep while `active` is true; stops as soon as it turns false.
 * `blocked` is true when the browser hasn't allowed sound yet; `enable()` (called from a
 * click) allows it. Any click on the page also allows it ahead of time.
 */
export function useAlarmSound(active: boolean) {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const unlock = () => void getContext().resume().catch(() => {});
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (!active) {
      setBlocked(false);
      return;
    }
    const ctx = getContext();
    const tick = () => {
      if (ctx.state === 'running') {
        setBlocked(false);
        beep(ctx);
      } else {
        setBlocked(true);
        void ctx.resume().catch(() => {});
      }
    };
    void ctx.resume().catch(() => {}).finally(tick);
    const timer = window.setInterval(tick, BEEP_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [active]);

  const enable = useCallback(() => void getContext().resume().catch(() => {}), []);
  return { blocked, enable };
}
