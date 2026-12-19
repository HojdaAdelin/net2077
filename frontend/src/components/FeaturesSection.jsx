import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import LightFlow from './LightFlow';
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

export default function FeaturesSection() {
  return <section id="features" className="lab-story" aria-label="Interactive labs">
    <LightFlow />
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
