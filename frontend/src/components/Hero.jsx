import { useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Cpu, Network, Terminal } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import AcadnetPreparation from './AcadnetPreparation';
import AccountBenefits from './AccountBenefits';
import DarkASCII from './DarkASCII';
import LightVeil from './LightVeil';
import FeaturesSection from './FeaturesSection';
import StudyArtwork from './StudyArtwork';
import useHeroMotion from './useHeroMotion';
import '../styles/Hero.css';

const workspaces = [
  { title: 'Linux terminal', description: 'Practice shell commands', to: '/terminal', icon: Terminal },
  { title: 'Network Lab', description: 'Build and test a topology', to: '/network-lab', icon: Network },
  { title: 'ESP32', description: 'Explore embedded systems', to: '/esp32', icon: Cpu },
];

function jumpToSection(event) {
  const section = document.getElementById(event.currentTarget.hash.slice(1));
  if (!section || event.metaKey || event.ctrlKey || event.shiftKey) return;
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
            <h1 id="home-title">Master applied <span>informatics.</span></h1>
            <p>Run Linux commands, trace packets across a network and program a microcontroller. Practice all three in your browser.</p>
            <div className="h-actions">
              <a href="#features" onClick={jumpToSection}>Start learning <ArrowDownRight size={17} /></a>
              <a href="#prepare-acadnet" onClick={jumpToSection}>Prepare for AcadNet <ArrowDownRight size={16} /></a>
            </div>
          </div>
          <StudyArtwork />
        </div>
        <nav className="h-workspaces" aria-label="Open a workspace">
          {workspaces.map(({ title, description, to, icon: Icon }) => <Link key={to} to={to}>
            <Icon size={24} strokeWidth={1.65} />
            <span><strong>{title}</strong><small>{description}</small></span>
            <ArrowUpRight size={17} />
          </Link>)}
        </nav>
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
