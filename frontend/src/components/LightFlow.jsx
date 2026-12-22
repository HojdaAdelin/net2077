import { memo, useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { frameDue } from './heroFrame';

// Each bundle has the same path and timing in both themes. On a pale
// surface use translucent ink instead of adding light to a dark surface.
const bundles = [
  { phase: 0, radius: .064, dark: ['#7915ff', '#243aff', '#00ecdc', '#ff7000'], light: ['#5b28d1', '#204ed5', '#009e93', '#e37700'] },
  { phase: 1.4, radius: .047, dark: ['#ff27eb', '#3188ff', '#8bfff6', '#ffb300'], light: ['#cc29c6', '#1580e1', '#00bdcb', '#ffad00'] },
  { phase: 3.5, radius: .091, dark: ['#5836ff', '#0060ff', '#16c4ff', '#ff5400'], light: ['#492ad5', '#0056ca', '#008ccc', '#d65e00'] },
  { phase: 4.7, radius: .05, dark: ['#a745ff', '#00d5ff', '#d2ff48', '#ffdf24'], light: ['#9025de', '#009bce', '#92b233', '#e89804'] },
  { phase: 5.2, radius: .029, dark: ['#db8aff', '#80faff', '#ffffa8', '#fff688'], light: ['#b157f7', '#0fb8d7', '#92d8b7', '#ffc11a'] },
  { phase: 2.8, radius: .036, dark: ['#b282ff', '#4b98ff', '#ffab92', '#ffc332'], light: ['#7730d6', '#2454d9', '#ec8475', '#ed8406'] },
];

const clamp = x => Math.max(0, Math.min(1, x));
function ease(x) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}

// t follows the measured chapters, including when the mobile demos differ in height.
function position(t, phase, radius, strand) {
  const wave = radius * Math.sin(t * (6 + strand * 1.8) + phase + strand + ease(t - 1) * 1.6);
  const twist = wave + strand * .037 * Math.sin(4 * t + phase);
  const entry = .103 * Math.sin(Math.PI * clamp(t / .42)) ** 2;
  const cross = ease((t + twist - .72) / .56) - ease((t - twist - 1.72) / .56);
  const side = .05 - .2 * ease(-t * 4) + entry + .90 * cross + twist;
  return side + (.5 - side) * ease((t + twist * (3 - t) * 4 - 2.70) / .30);
}

function drawFlow(canvas, chapters, theme) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return [];
  const light = theme === 'light';
  const scale = Math.min(window.devicePixelRatio, 2, 1920 / width, 4096 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
  ctx.lineJoin = 'round';
  // The fibres enter from the left edge of the hero, before the Linux chapter.
  const start = canvas.parentElement.offsetTop;
  const bounds = chapters.map(chapter => chapter.offsetTop - start).concat(height);
  const yAt = t => {
    if (t < 0) return bounds[0] * (1 + t * 4);
    const i = Math.min(2, Math.floor(t));
    return bounds[i] + (bounds[i + 1] - bounds[i]) * (t - i);
  };
  const size = Math.min(1.2, width / 1200);
  // Blur just the six spines at low resolution, once per layout change.
  const glow = document.createElement('canvas').getContext('2d');
  if (!glow) return [];
  glow.canvas.width = Math.ceil(width / 6);
  glow.canvas.height = Math.ceil(height / 6);
  glow.scale(1 / 6, 1 / 6);
  glow.filter = 'blur(5px)';
  glow.globalCompositeOperation = ctx.globalCompositeOperation;
  glow.globalAlpha = light ? .19 : .27;
  glow.lineWidth = 48 * size;
  let seed = 2077;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  const paths = bundles.map(bundle => {
    const { phase, radius } = bundle;
    const [violet, blue, transition, gold] = bundle[theme];
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    for (const [t, color] of [
      [-.25, violet + '00'], [.07, violet], [.78, violet], [1.22, blue],
      [1.78, blue], [2, transition], [2.22, gold], [2.9, gold], [3, gold + '00'],
    ]) gradient.addColorStop(yAt(t) / height, color);
    ctx.strokeStyle = ctx.fillStyle = gradient;

    // Measure arc length only along the moving highlights' centre line.
    const points = [];
    function trace(strand, measure = false) {
      const path = new Path2D();
      for (let n = -25; n <= 300; n++) {
        const t = n / 100;
        const x = position(t, phase, radius, strand) * width;
        const y = yAt(t);
        path.lineTo(x, y);
        if (measure) {
          const prev = points.at(-1);
          const length = prev ? prev.length + Math.hypot(x - prev.x, y - prev.y) : 0;
          points.push({ x, y, length, angle: prev ? Math.atan2(y - prev.y, x - prev.x) : 0 });
        }
      }
      return path;
    }
    function stroke(path, thickness, opacity) {
      ctx.lineWidth = thickness;
      ctx.globalAlpha = opacity;
      ctx.stroke(path);
    }

    const core = trace(0, true);
    glow.strokeStyle = gradient;
    glow.stroke(core);
    stroke(core, 22 * size, .065);
    stroke(core, 9 * size, .11);
    stroke(core, 4 * size, .16);
    stroke(core, 1.4, .83);
    for (let i = 0; i < 32; i++) {
      const spread = (random() - .5) * 2;
      const path = trace(spread ** 3 * 1.65);
      stroke(path, .4 + random() * 1.1, (.10 + random() * .3) * (1 - Math.abs(spread) * .46));
    }

    // Fibre dust around the curves, baked into the same static layer.
    for (let i = 0; i < 440; i++) {
      const t = random() * 3;
      const x = position(t, phase, radius, 0) * width + (random() - .5) * width * .44 * random();
      const r = .3 + random() ** 5 * 1.7;
      ctx.globalAlpha = .2 + random() * .8;
      ctx.beginPath();
      ctx.arc(x, yAt(t), r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (light) {
      ctx.strokeStyle = '#fff';
      stroke(core, 1.15, .78);
    }
    return points;
  });
  ctx.globalAlpha = 1;
  if (light) ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(glow.canvas, 0, 0, width, height);
  return paths;
}

// Advance along the original polyline at constant speed. Only a handful
// of the 24 highlights are in the viewport at any given time.
function moveRay(ray, points, elapsed, top, bottom) {
  const progress = (elapsed / ray.duration + ray.delay) % 1;
  const distance = progress * points[points.length - 1].length;
  if (distance < points[ray.segment - 1].length) ray.segment = 1;
  while (points[ray.segment].length < distance) ray.segment++;
  const b = points[ray.segment];
  const a = points[ray.segment - 1];
  const f = (distance - a.length) / (b.length - a.length);
  const y = a.y + f * (b.y - a.y);
  if (y < top || y > bottom) {
    if (ray.visible) {
      ray.node.style.opacity = '0';
      ray.node.style.transform = '';
    }
    ray.visible = false;
    return;
  }
  ray.visible = true;
  const x = a.x + f * (b.x - a.x);
  ray.node.style.transform = `translate3d(${x}px,${y}px,0) rotate(${b.angle}rad)`;
  ray.node.style.opacity = Math.min(1, progress * 20, (1 - progress) * 20);
}

export default memo(function LightFlow() {
  const layer = useRef(null);
  const elapsed = useRef(0);
  const { theme } = useTheme();
  useEffect(() => {
    const root = layer.current;
    const chapters = [...root.parentElement.querySelectorAll('.ls-chapter')];
    const canvas = root.querySelector('canvas');
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const rays = [...root.querySelectorAll('i')].map((node, i) => {
      const bundle = Math.floor(i / 4);
      return { node, bundle, duration: (9 + bundles[bundle].phase) * 1000,
        delay: (i % 4 + bundle * .17) / 4, segment: 1, visible: false };
    });
    let paths = [];
    let frame = 0, last = 0;
    let inView = false;
    let origin = 0, height = 0;
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const top = window.scrollY - origin;
      const bottom = top + window.innerHeight;
      // Sync with the ambient effects when just the ends of the flow
      // peek into the intro or the AcadNet section.
      const rate = Math.min(bottom, height - top) < window.innerHeight / 3 ? 24 : 60;
      if (!frameDue(now, last, rate)) return;
      if (last) elapsed.current += now - last;
      last = now;
      for (const ray of rays) moveRay(ray, paths[ray.bundle], elapsed.current, top - 120, bottom + 120);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (inView && motion.matches && !document.hidden && paths.length) {
        const rect = root.getBoundingClientRect();
        origin = rect.top + window.scrollY;
        height = rect.height;
        frame = requestAnimationFrame(tick);
      }
    }
    const resize = new ResizeObserver(() => {
      paths = drawFlow(canvas, chapters, theme);
      for (const ray of rays) ray.segment = 1;
      sync();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    }, { rootMargin: '-65px 0px 0px' });
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    visibility.observe(root);
    resize.observe(root);
    for (const chapter of chapters) resize.observe(chapter);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      for (const { node } of rays) {
        node.style.opacity = '';
        node.style.transform = '';
      }
    };
  }, [theme]);

  return <div className="ls-flow" ref={layer} aria-hidden="true">
    <canvas />
    {bundles.map(({ phase }) => <div className="ls-beam" key={phase}>
      {[0, 1, 2, 3].map(n => <i key={n} style={{ width: `${35 + n * 25}px` }} />)}
    </div>)}
  </div>;
});
