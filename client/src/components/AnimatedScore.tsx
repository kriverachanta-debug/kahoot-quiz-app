import { useEffect, useState } from 'react';

interface AnimatedScoreProps {
  from?: number;
  to: number;
  durationMs?: number;
  className?: string;
}

export function AnimatedScore({
  from = 0,
  to,
  durationMs = 950,
  className = '',
}: AnimatedScoreProps) {
  const [display, setDisplay] = useState(from);

  useEffect(() => {
    if (from === to) {
      setDisplay(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [from, to, durationMs]);

  return <span className={className}>{display.toLocaleString('es-ES')}</span>;
}
