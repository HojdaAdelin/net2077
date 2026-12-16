import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import FeatureDemo from './FeatureDemos';
import './FeaturesSection.css';

const chapters = [
  {
    id: 'linux', title: 'Linux',
    description: 'Use the keys to set who can read, write or enter the project directory. Watch chmod update with each press.',
    action: ['Open terminal', '/terminal'],
    links: [['Questions', '/linux'], ['Practice tests', '/exam-selection?filter=Linux']],
  },
  {
    id: 'network', title: 'Network Lab',
    description: 'Follow a packet across two subnets. Choose a gateway for the PC, send a ping and see how far it travels.',
    action: ['Open Network Lab', '/network-lab'],
    links: [['Lab problems', '/network-lab/problems'], ['Questions', '/network'], ['Practice tests', '/exam-selection?filter=Network']],
  },
  {
    id: 'arduino', title: 'Arduino',
    description: 'Drive an LED from pin 13. Switch between LOW, HIGH and Blink to see the code, signal and circuit change together.',
    action: ['Explore ESP32 courses', '/esp32'],
    links: [['Arduino questions', '/practice/all/all?type=all&tags=ARDUINO']],
  },
];

function ease(value) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}

// The scene stops moving for the sticky part of its chapter.
function scenePosition(progress, hold) {
  return progress - Math.min(hold, Math.max(0, progress - 1));
}

// Keep native wheel, touch and keyboard scrolling. Only the artwork and copy ease into place.
function animateChapters(root) {
  const scenes = Array.from(root.children, article => ({
    article, stage: article.querySelector('.ls-scene'),
    layers: Array.from(article.querySelectorAll('[data-enter]'), node => ({
      node, step: Number(node.dataset.enter),
    })),
  }));
  let frame = 0;
  let lastTime = 0;
  let height;

  function draw(time) {
    frame = 0;
    const blend = 1 - Math.exp(-Math.max(1, time - lastTime) / 90);
    lastTime = time;
    let moving = false;
    for (const scene of scenes) {
      if (scene.value === scene.target) continue;
      const delta = scene.target - scene.value;
      if (scene.value === undefined || Math.abs(delta) < .0005 || Math.abs(delta) > .85) scene.value = scene.target;
      else {
        scene.value += delta * blend;
        moving = true;
      }
      const progress = scene.value;
      const drift = (scenePosition(scene.target, scene.hold) - scenePosition(progress, scene.hold)) * height;
      scene.stage.style.setProperty('--drift', Math.max(-100, Math.min(100, drift)).toFixed(2) + 'px');
      const travel = ease((progress - .18) / 1.34);
      scene.article.style.setProperty('--travel', travel.toFixed(4));
      for (const { node, step } of scene.layers) {
        const amount = ease((progress - .25 - step * .055) / .37);
        node.style.setProperty('--arrive', amount.toFixed(4));
      }
    }
    if (moving) frame = requestAnimationFrame(draw);
  }

  function measure() {
    let changed = false;
    for (const scene of scenes) {
      const { top } = scene.article.getBoundingClientRect();
      scene.target = Math.max(0, Math.min(2.4, (window.innerHeight - top) / height));
      if (scene.target !== scene.value) changed = true;
    }
    if (changed && !frame) {
      lastTime = performance.now() - 16;
      frame = requestAnimationFrame(draw);
    }
  }

  function resize() {
    height = Math.max(1, window.innerHeight - 64);
    for (const scene of scenes) {
      scene.hold = Math.max(0, scene.article.offsetHeight - scene.stage.offsetHeight) / height;
    }
    measure();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  window.addEventListener('scroll', measure, { passive: true });
  window.addEventListener('resize', resize);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('scroll', measure);
    window.removeEventListener('resize', resize);
    for (const { article, stage, layers } of scenes) {
      stage.style.removeProperty('--drift');
      article.style.removeProperty('--travel');
      layers.forEach(({ node }) => node.style.removeProperty('--arrive'));
    }
  };
}

export default function FeaturesSection() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let stop;
    const sync = () => {
      stop?.();
      stop = motion.matches ? animateChapters(root.current) : undefined;
    };
    sync();
    motion.addEventListener('change', sync);
    return () => { stop?.(); motion.removeEventListener('change', sync); };
  }, []);

  return <section id="features" className="lab-story" ref={root} aria-label="Interactive labs">
    {chapters.map(({ id, title, description, links, action }, index) => {
      const next = chapters[index + 1];
      return <article className={`ls-chapter ls-${id}`} id={`explore-${id}`} key={id} aria-labelledby={`ls-${id}`}>
        <div className="ls-scene">
          <div className="ls-layout">
            <div className="ls-intro">
              <h2 id={`ls-${id}`}><span data-enter="0">{title}<i aria-hidden="true" /></span></h2>
              <p data-enter="2">{description}</p>
            </div>
            <div className="ls-visual"><FeatureDemo kind={id} /></div>
            <div className="ls-actions">
              <Link className="ls-launch" data-enter="4" to={action[1]}>{action[0]}<ArrowUpRight size={18} /></Link>
              <div className="ls-links" data-enter="6">{links.map(([label, to]) =>
                <Link key={to} to={to}>{label}<ArrowUpRight size={14} /></Link>)}</div>
            </div>
          </div>
          {next && <a className="ls-down" href={`#explore-${next.id}`} aria-label={`Continue to ${next.title}`} data-enter="7"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              const destination = document.getElementById(`explore-${next.id}`);
              destination.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
            }}><ChevronDown size={20} /></a>}
        </div>
      </article>;
    })}
  </section>;
}
