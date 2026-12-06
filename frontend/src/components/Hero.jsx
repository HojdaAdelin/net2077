import { useEffect, useState, useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import {
  ArrowRight, Terminal, Network, Code,
  Check, X, UserPlus,
  Package, Cpu, HardDrive, Shield, Server, Box,
  HelpCircle, Users, Map
} from 'lucide-react';
import AcadnetPreparation from './AcadnetPreparation';
import AccountBenefits from './AccountBenefits';
import DarkVeil from './DarkVeil';
import DarkASCII from './DarkASCII';
import LightVeil from './LightVeil';
import FeaturesSection from './FeaturesSection';
import '../styles/Hero.css';

const LINUX_CHAPTERS = [
  { id: 'CHAPTER3',  name: 'Packages',        icon: Package },
  { id: 'CHAPTER4',  name: 'Processes',        icon: Cpu },
  { id: 'CHAPTER5',  name: 'Users',            icon: UserPlus },
  { id: 'CHAPTER6',  name: 'Dev',              icon: Code },
  { id: 'CHAPTER7',  name: 'CLI',              icon: Terminal },
  { id: 'CHAPTER8',  name: 'Hardware',         icon: HardDrive },
  { id: 'CHAPTER9',  name: 'System',           icon: Server },
  { id: 'CHAPTER10', name: 'System Storage',   icon: HardDrive },
  { id: 'CHAPTER11', name: 'Network',          icon: Network },
  { id: 'CHAPTER12', name: 'Security',         icon: Shield },
  { id: 'CHAPTER14', name: 'VM',               icon: Box },
  { id: 'CHAPTER15', name: 'Embedded Systems', icon: Cpu },
];

const TRACKS = [];

const SUBTITLE = 'A place for people who enjoy systems, networks, code and everything in between.';

function HeroSubtitle() {
  const textRef = useRef(null);
  const cursorRef = useRef(null);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    let startedAt;
    let previousCount = -1;
    const finish = () => {
      cancelAnimationFrame(frame);
      textRef.current.textContent = SUBTITLE;
      cursorRef.current.classList.add('h-cursor-blink');
    };
    const animate = (now) => {
      startedAt ??= now;
      const count = Math.min(SUBTITLE.length, Math.max(0, Math.floor((now - startedAt - 600) / 22)));
      if (count !== previousCount) {
        textRef.current.textContent = SUBTITLE.slice(0, count);
        previousCount = count;
      }
      if (count < SUBTITLE.length) frame = requestAnimationFrame(animate);
      else finish();
    };
    const handleMotion = () => { if (motion.matches) finish(); };
    textRef.current.textContent = '';
    cursorRef.current.classList.remove('h-cursor-blink');
    if (motion.matches) finish();
    else frame = requestAnimationFrame(animate);
    motion.addEventListener('change', handleMotion);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', handleMotion);
    };
  }, []);

  return (
    <p className="h-sub" aria-label={SUBTITLE}>
      <span className="h-sub-reserve" aria-hidden="true">{SUBTITLE}<span className="h-cursor">|</span></span>
      <span className="h-sub-typed" aria-hidden="true"><span ref={textRef}>{SUBTITLE}</span><span ref={cursorRef} className="h-cursor">|</span></span>
    </p>
  );
}




export default function Hero() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [linuxOverviewOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.getAttribute('data-theme') !== 'light');
  const [darkVeilFailed, setDarkVeilFailed] = useState(false);
  // 'shader' = DarkVeil (original WebGL shader), 'ascii' = DarkASCII (GradientASCII purple)
  const [darkBgMode, setDarkBgMode] = useState('ascii');

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.getAttribute('data-theme') !== 'light');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const handleStartTest = () => {
    if (!user) {
      navigate('/linux-start-test?requireAuth=1');
    } else {
      navigate('/linux-start-test');
    }
  };

  return (
    <div className="hero-root">

      {isDark
        ? createPortal(
            darkBgMode === 'ascii'
              ? <DarkASCII />
              : (
                <div className="h-darkveil-bg">
                  {!darkVeilFailed ? (
                    <DarkVeil
                      hueShift={0}
                      noiseIntensity={0}
                      scanlineIntensity={0}
                      speed={0.5}
                      scanlineFrequency={0}
                      warpAmount={0}
                      onError={() => setDarkVeilFailed(true)}
                    />
                  ) : (
                    <div className="h-darkveil-fallback" />
                  )}
                </div>
              ),
            document.body
          )
        : createPortal(<LightVeil />, document.body)
      }

      <section className="h-hero">
        <div className="h-container">
          <h1 className="h-title">
            <span className="h-title-word h-title-word-1">Master.</span>
            <span className="h-title-word h-title-word-2">Applied.</span>
            <span className="h-title-word h-title-word-3">Informatics.</span>
          </h1>
          <HeroSubtitle />
          <div className="h-cta">
            <Link to="#features" className="h-btn-primary h-btn-start-learning" onClick={(e) => {
              e.preventDefault();
              document.getElementById('features')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
            }}>
              Start Learning <ArrowRight size={16} />
            </Link>
            <Link to="#prepare-acadnet" className="h-btn-acadnet" onClick={(e) => {
              e.preventDefault();
              document.getElementById('prepare-acadnet')?.scrollIntoView({ behavior: 'smooth' });
            }}>
              Prepare for AcadNet <ArrowRight size={16} />
            </Link>
          </div>
          <Link to="/network-lab" className="h-network-preview" aria-labelledby="h-network-preview-title h-network-preview-action">
            <div className="h-network-preview-copy">
              <h2 id="h-network-preview-title">Network Lab</h2>
              <p>Build topologies and simulate network traffic in your browser.</p>
              <span id="h-network-preview-action" className="h-network-preview-action">Open lab <ArrowRight size={15} aria-hidden="true" /></span>
            </div>
            <div className="h-network-preview-art">
              <img src="/network-lab-hero.webp" alt="" width="1440" height="480" decoding="async" />
            </div>
          </Link>
        </div>
      </section>

      <div className="h-stats-stripe">
        <div className="h-stats-stripe-inner">
          <div className="h-stripe-stat">
            <span className="h-stripe-num">2500+</span>
            <span className="h-stripe-label">Questions</span>
          </div>
          <div className="h-stripe-divider" />
          <div className="h-stripe-stat">
            <span className="h-stripe-num">100+</span>
            <span className="h-stripe-label">Active Users</span>
          </div>
          <div className="h-stripe-divider" />
          <div className="h-stripe-stat">
            <span className="h-stripe-num">1</span>
            <span className="h-stripe-label">Roadmap Available</span>
          </div>
        </div>
      </div>

      <FeaturesSection />

      <AcadnetPreparation />

      {/* ── Partners ── */}
      <section className="h-section">
        <div className="h-container">
          <div className="h-section-header">
            <h2 className="h-section-title">Partners</h2>
            <p className="h-section-sub">Platforms we trust and work alongside.</p>
          </div>
          <div className="h-partners">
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
