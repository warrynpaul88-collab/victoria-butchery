import { useEffect, useRef, useState } from 'react';

interface AnimatedCountProps {
  value: number;
  durationMs?: number;
  className?: string;
}

export function AnimatedCount({
  value,
  durationMs = 420,
  className = '',
}: AnimatedCountProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

    if (prefersReduced) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    // On initial mount count smoothly from 0 -> value if positive, otherwise animate from previous value
    const startValue = !hasMountedRef.current ? 0 : currentRef.current;
    hasMountedRef.current = true;

    if (startValue === value) {
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + (value - startValue) * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [durationMs, value]);

  return <span className={`tabular-nums ${className}`}>{displayValue}</span>;
}
