import { Link } from 'react-router-dom';
import { ArrowUpRight, Bug, Cpu, Network } from 'lucide-react';
import AcadnetTrophy from './AcadnetTrophy';
import '../styles/AcadnetPreparation.css';

const SUBJECTS = [
  { id: 'linux', icon: Cpu, label: 'Linux', track: 'Calculatoare', topics: 'CLI / GUI / File systems',
    links: [{ to: '/linux', title: 'Practice questions' }, { to: '/learn/roadmap/69bff0909aa18fbfacf3a844', title: 'Linux roadmap' }] },
  { id: 'network', icon: Network, label: 'Networking', track: 'Re\u021belistic\u0103', topics: 'Protocols / Routing / Infrastructure',
    links: [{ to: '/network-lab/problems', title: 'Practice questions' }] },
  { id: 'debug', icon: Bug, label: 'Debugging', track: 'IS', topics: 'Code / Logic / Problem solving',
    links: [{ to: '/is', title: 'Debug challenges' }] }
];

const EXAMS = [
  { to: '/exam/acadnet2026local_11_12', year: '2026', phase: 'Local', title: 'AcadNet Calculatoare 2026', questions: '50 questions', difficulty: 'Medium' },
  { to: '/exam/acadnet2026county_11_12', year: '2026', phase: 'County', title: 'AcadNet Calculatoare 2026', questions: '50 questions', difficulty: 'Medium' },
  { to: '/exam/acadnet2023national_11_12', year: '2023', phase: 'National', title: 'AcadNet Calculatoare 2023', questions: '50 questions', difficulty: 'Hard' },
  { to: '/exam/acadnet2026national_11_12', year: '2026', phase: 'National', title: 'AcadNet Calculatoare 2026', questions: '30 questions', difficulty: 'Hard' }
];

function SubjectFolder({ subject, index }) {
  const Icon = subject.icon;
  return <article className={`acad-folder acad-${subject.id}`}>
    <div className="acad-tab"><Icon size={17} />{subject.label}</div>
    <div className="acad-sheets" aria-hidden="true" />
    <div className="acad-cover">
      <svg className="acad-seal" viewBox="-80 -80 160 160" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) =>
          <ellipse key={i} cx={14 + index * 6} rx={58 - index * 6} ry={23 + index * 7} transform={`rotate(${i * 10})`} />)}
      </svg>
      <h3>{subject.track}</h3>
      <p>{subject.topics}</p>
      <div className="acad-links">
        {subject.links.map(link => <Link key={link.to} to={link.to}>
          {link.title}<ArrowUpRight size={15} />
        </Link>)}
      </div>
    </div>
  </article>;
}

export default function AcadnetPreparation() {
  return <section className="acad-prep" id="prepare-acadnet" aria-labelledby="acad-heading">
    <header className="acad-header">
      <AcadnetTrophy />
      <h2 id="acad-heading">Prepare for <span>AcadNet</span></h2>
      <p>
        Net2077 offers a variety of questions from all possible chapters in Linux <span>(AcadNet - Calculatoare)</span>,
        Network <span>(AcadNet - Rețelistică)</span> and Debugging <span>(AcadNet - IS)</span>
      </p>
    </header>

    <div className="acad-content">
      <div className="acad-folders">
        {SUBJECTS.map((subject, index) => <SubjectFolder key={subject.id} subject={subject} index={index} />)}
      </div>

      <div className="acad-archive">
        <h3>Past Tests <span>XI-XII / Calculatoare</span></h3>
        <Link to="/exam-selection">All tests <ArrowUpRight size={16} /></Link>
      </div>
      <div className="acad-tests">
        {EXAMS.map(exam => <Link to={exam.to} key={exam.to} className="acad-ticket"
          aria-label={`${exam.title}, ${exam.phase}, ${exam.questions}, ${exam.difficulty}`}>
          <span className="acad-year">{exam.year} <ArrowUpRight size={17} /></span>
          <strong>{exam.phase}</strong>
          <span>{exam.questions} / {exam.difficulty}</span>
        </Link>)}
      </div>
    </div>
  </section>;
}
