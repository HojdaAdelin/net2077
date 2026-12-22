import { useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import AcadnetPreparation from './AcadnetPreparation';
import AccountBenefits from './AccountBenefits';
import DarkASCII from './DarkASCII';
import LightVeil from './LightVeil';
import FeaturesSection from './FeaturesSection';
import useHeroMotion from './useHeroMotion';
import '../styles/Hero.css';

const workspaces = [
  { device: 'computer', title: 'Linux terminal', to: '/terminal' },
  { device: 'switch', title: 'Network Lab', to: '/network-lab' },
  { device: 'board', title: 'ESP32 courses', to: '/esp32' },
];

function LabWorkbench() {
  return (
    <nav className="h-workspaces" aria-label="Open a workspace">
      <img
        src="/net2077-lab-768.webp"
        srcSet="/net2077-lab-768.webp 768w, /net2077-lab-1536.webp 1536w"
        sizes="(max-width: 659px) min(90vw, 520px), (max-width: 880px) and (min-height: 641px) 520px, min(47vw, 641px)"
        width="1536" height="1024" fetchpriority="high"
        alt="A NET2077 terminal beside two network switches and a microcontroller with a lit LED"
      />
      {workspaces.map(({ device, title, to }) => (
        <Link key={to} to={to} className={`h-device h-device-${device}`}>
          <span>{title}<ArrowUpRight size={15} aria-hidden="true" /></span>
        </Link>
      ))}
    </nav>
  );
}

function jumpToSection(event) {
  const section = document.getElementById(event.currentTarget.hash.slice(1));
  if (!section || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  section.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

export default function Hero() {
  const { user } = useContext(AuthContext);
  const { theme } = useTheme();
  const intro = useRef(null);
  const partners = useRef(null);
  const home = useRef(null);
  const veil = useRef(null);
  useHeroMotion(home, veil, theme);
  return (
    <div className="hero-root" ref={home}>
      {createPortal(theme === 'dark' ? <DarkASCII visibilityTargets={[intro, partners]} /> : <LightVeil veilRef={veil} />, document.body)}
      <section className="h-intro" aria-labelledby="home-title" ref={intro}>
        <div className="h-intro-main">
          <div className="h-intro-copy">
            <h1 id="home-title">A computer lab <span>in your browser</span></h1>
            <p>Run Linux commands, follow a packet across a network, or make an Arduino LED blink.</p>
            <div className="h-actions">
              <a href="#features" onClick={jumpToSection}>Try the labs <ArrowDown size={18} aria-hidden="true" /></a>
              <a href="#prepare-acadnet" onClick={jumpToSection}>Prepare for AcadNet <ArrowDownRight size={16} aria-hidden="true" /></a>
            </div>
          </div>
          <LabWorkbench />
        </div>
      </section>

      <FeaturesSection />

      <AcadnetPreparation />

      {/* ── Partners ── */}
      <section className="h-section">
        <div className="h-container">
          <div className="h-section-header">
            <h2 className="h-section-title">Partners</h2>
            <p className="h-section-sub">Platforms we trust and work alongside.</p>
          </div>
          <div className="h-partners" ref={partners}>
            <a href="https://atomoschola.vercel.app/" target="_blank" rel="noopener noreferrer" className="h-partner-card">
              <img src="/as.jpeg" alt="AtomoSchola logo" className="h-partner-logo" />
              <div className="h-partner-info">
                <span className="h-partner-name">AtomoSchola</span>
                <p className="h-partner-desc">
                  An educational platform covering both STEM and humanities. Good content, clean experience, worth checking out if you want to learn beyond informatics.
                </p>
              </div>
            </a>
          </div>
        </div>
      </section>

      {!user && <AccountBenefits />}

    </div>
  );
}
