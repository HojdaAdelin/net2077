import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import FeatureDemo from './FeatureDemos';
import './FeaturesSection.css';

const chapters = [
  { id: 'linux', name: 'Linux', title: 'Inside the shell', text: 'Change a permission bit and see exactly what chmod writes. Then take the same commands into the terminal problems.', links: [['Linux Questions', '/linux'], ['Linux Tests', '/exam-selection?filter=Linux']] },
  { id: 'network', name: 'Network', title: 'Follow the packet', text: 'A PC and a server sit on different subnets. Choose the gateway and send a ping through the same simulator used in Network Lab.', links: [['Network Questions', '/network'], ['Network Tests', '/exam-selection?filter=Network'], ['Network Lab Problems', '/network-lab/problems']] },
  { id: 'embedded', name: 'Arduino', title: 'From pin to light', text: 'Switch the output of an Arduino Uno and watch the LED respond. Explore the relationship between the circuit and the code that drives it.', links: [['Arduino questions', '/practice/all/all?type=all&tags=ARDUINO'], ['ESP32 courses', '/esp32']] },
];
const pinQuery = '(min-width: 860px) and (min-height: 740px) and (prefers-reduced-motion: no-preference)';

export default function FeaturesSection() {
  const section = useRef(null);
  const stage = useRef(null);
  const activeChapter = useRef(0);
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(pinQuery);
    const tour = section.current;
    const stageElement = stage.current;
    let frame = 0;
    function selectChapter(index) {
      if (index === activeChapter.current) return;
      tour.dataset.direction = index < activeChapter.current ? 'backward' : 'forward';
      activeChapter.current = index;
      setActive(index);
    }
    function measure() {
      frame = 0;
      const travel = tour.offsetHeight - stageElement.offsetHeight;
      if (!media.matches || travel <= 0) return;
      const distance = 64 - tour.getBoundingClientRect().top;
      const progress = Math.min(1, Math.max(0, distance / travel));
      tour.style.setProperty('--tour-progress', progress);
      selectChapter(Math.round(progress * (chapters.length - 1)));
    }
    function scheduleMeasure() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    function syncLayout() {
      setPinned(media.matches);
      scheduleMeasure();
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.dataset.entered = 'true';
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.18 });
    observer.observe(stageElement);
    tour.querySelectorAll('.tour-header, .tour-scene').forEach(element => observer.observe(element));
    syncLayout();
    media.addEventListener('change', syncLayout);
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      media.removeEventListener('change', syncLayout);
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, []);
  function jump(index) {
    section.current.dataset.direction = index < activeChapter.current ? 'backward' : 'forward';
    activeChapter.current = index;
    setActive(index);
    section.current.style.setProperty('--tour-progress', index / (chapters.length - 1));
    const travel = section.current.offsetHeight - stage.current.offsetHeight;
    window.scrollBy({ top: section.current.getBoundingClientRect().top - 64 + travel * index / (chapters.length - 1), behavior: 'instant' });
  }
  return <section id="features" className="tour" ref={section} aria-label="Interactive platform tour">
    <div className="tour-stage" ref={stage}>
      <div className="tour-frame">
        <header className="tour-header"><h2>Inside net2077</h2>
          {pinned && <nav aria-label="Choose a demonstration">{chapters.map((c,i) => <button key={c.id} aria-current={active === i ? 'step' : undefined} onClick={() => jump(i)}>{c.name}</button>)}</nav>}
        </header>
        {chapters.map((c,i) => <article key={c.id} hidden={pinned && active !== i} className={'tour-scene tour-' + c.id}>
          <div className="tour-copy"><span>{c.name}</span><h3>{c.title}</h3><p>{c.text}</p><div className="tour-links">{c.links.map(([label,to]) => <Link key={to} to={to}>{label}<ArrowUpRight size={15}/></Link>)}</div></div>
          <div className="tour-console"><FeatureDemo kind={c.id} reducedMotion={!pinned}/></div>
        </article>)}
      </div>
    </div>
  </section>;
}

