import { useEffect } from 'react';
import { frameDue } from './heroFrame';

// SVG strokes and filtered illustrations otherwise repaint at the monitor's
// refresh rate. Sample their existing keyframes only while they're on screen.
export default function useHeroMotion(home, veil, theme) {
  useEffect(() => {
    const root = home.current;
    const background = veil.current;
    const visible = new Set();
    const loops = new Map();
    let active = [];
    let frame = 0;
    let last = 0;
    let rate = 24;

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (!frameDue(now, last, rate)) return;
      const elapsed = last ? now - last : 0;
      last = now;
      for (const loop of active) {
        loop.time += elapsed;
        loop.animation.currentTime = loop.time;
      }
    }

    function sync() {
      cancelAnimationFrame(frame);
      active = [...visible].flatMap(node => loops.get(node) || []);
      const showVeil = background && (visible.has(intro) || visible.has(partners));
      if (showVeil) active.push(...loops.get(background));
      rate = visible.has(circuit) ? 60 : 30;
      if (showVeil || visible.has(artwork) || visible.has(trophy)) rate = 24;
      last = 0;
      if (!document.hidden && active.length) frame = requestAnimationFrame(tick);
    }

    function collect(node) {
      const animations = node.getAnimations({ subtree: true }).filter(animation =>
        animation.effect.getTiming().iterations === Infinity);
      loops.set(node, animations.map(animation => {
        animation.pause();
        return { animation, time: animation.currentTime ?? 0 };
      }));
    }

    const intro = root.querySelector('.h-intro');
    const partners = root.querySelector('.h-partners');
    const artwork = root.querySelector('.study-art');
    const trophy = root.querySelector('.acad-trophy');
    const circuit = root.querySelector('.fd-circuit');
    const groups = root.querySelectorAll('.study-art, .ls-down, .ls-linux h2, .fd-shell, .fd-circuit, .acad-trophy');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      sync();
    }, { rootMargin: '-65px 0px 0px' });
    for (const group of groups) observer.observe(group);
    if (background) {
      observer.observe(intro);
      observer.observe(partners);
    }

    // Switching the pin mode or the OS motion preference replaces CSS animations.
    function refresh() {
      for (const group of groups) collect(group);
      if (background) collect(background);
      sync();
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pinMode = new MutationObserver(() => {
      collect(circuit);
      sync();
    });
    if (circuit) pinMode.observe(circuit.parentElement, { attributes: true, attributeFilter: ['class'] });
    motion.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', sync);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      pinMode.disconnect();
      motion.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', sync);
      for (const animations of loops.values()) {
        for (const { animation } of animations) animation.play();
      }
    };
  }, [home, veil, theme]);
}
