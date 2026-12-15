import { Link } from 'react-router-dom';
import { Activity, Palette, Terminal, Trophy } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function ProgressNavigation({ active, hasLinuxOverview, simulations }) {
  const { t } = useLanguage();
  const sections = [
    { id: 'progress-general', label: 'Overview', Icon: Activity },
    ...(hasLinuxOverview ? [{ id: 'progress-linux', label: 'Linux', Icon: Terminal }] : []),
    { id: 'progress-simulations', label: t('progress.simulations'), Icon: Trophy, count: simulations },
    { id: 'progress-profile', label: <>Profile<span className="progress-nav-extra"> &amp; achievements</span></>, Icon: Palette },
  ];

  return (
    <nav className="progress-section-nav" aria-label="Progress sections">
      {sections.map(({ id, label, Icon, count }) => (
        <Link key={id} to={`#${id}`} className="progress-section-link"
          aria-current={active === id ? 'location' : undefined}>
          <Icon size={16} aria-hidden="true" />
          <span>{label}</span>
          {count !== undefined && <span className="progress-nav-count">{count}</span>}
        </Link>
      ))}
    </nav>
  );
}
