import { useState } from 'react';
import { ArrowUpRight, CheckCircle, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const CHAPTER_NAMES = {
  CHAPTER3: 'Packages', CHAPTER4: 'Processes', CHAPTER5: 'Users',
  CHAPTER6: 'Dev', CHAPTER7: 'CLI', CHAPTER8: 'Hardware',
  CHAPTER9: 'System', CHAPTER10: 'System Storage', CHAPTER11: 'Network',
  CHAPTER12: 'Security', CHAPTER14: 'VM', CHAPTER15: 'Embedded Systems',
};

const percentage = (score, total) => total > 0 ? Math.round((score / total) * 100) : 0;

export function LinuxResults({ stats }) {
  const chapters = Object.entries(stats.chapters)
    .map(([id, { correct, total }]) => ({ id, correct, total, pct: percentage(correct, total) }))
    .sort((a, b) => b.correct - a.correct);

  return (
    <section id="progress-linux">
      <div className="report-heading">
        <h2>Linux chapter results</h2>
        <Link className="report-action" to="/linux-start-test">Overview test <ArrowUpRight size={15} /></Link>
      </div>
      <p className="report-caption">
        Ranked by correct answers{stats.lastTaken && ` · Last taken ${new Date(stats.lastTaken).toLocaleDateString()}`}
      </p>
      <ol className="chapter-results">
        {chapters.map(({ id, correct, total, pct }, index) => (
          <li key={id}>
            <span className="chapter-order">{index + 1}</span>
            <strong>{CHAPTER_NAMES[id] || id}</strong>
            <div className="chapter-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
            <span className="chapter-fraction">{correct} / {total}</span>
            <strong className="chapter-percent">{pct}%</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SimulationResults({ simulations }) {
  const { t } = useLanguage();
  const [all, setAll] = useState(false);
  const recent = simulations.slice(all ? 0 : -6).reverse();

  return (
    <section id="progress-simulations">
      <div className="report-heading">
        <h2>{t(all ? 'progress.simulations' : 'progress.recentSimulations')}</h2>
        <Link className="report-action" to="/exam-selection">Browse exams <ArrowUpRight size={15} /></Link>
      </div>
      {!recent.length ? (
        <p className="report-caption">Complete your first exam simulation to see your results here.</p>
      ) : (
        <>
          <p className="report-caption">Most recent first · 70% to pass</p>
          <table className="report-exams">
            <thead>
              <tr>
                <th scope="col">Exam</th>
                <th scope="col">{t('progress.correctAnswers')}</th>
                <th scope="col">{t('progress.points')}</th>
                <th scope="col">Score</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((sim, index) => {
                const pct = percentage(sim.score, sim.totalPoints);
                const passed = pct >= 70;
                const Status = passed ? CheckCircle : XCircle;
                return (
                  <tr key={sim._id || index}>
                    <th scope="row">
                      {sim.examTitle || 'Exam simulation'}
                      <time dateTime={sim.date}>{new Date(sim.date).toLocaleDateString()}</time>
                    </th>
                    <td data-label={t('progress.correctAnswers')}>{sim.correctAnswers} / {sim.totalQuestions}</td>
                    <td data-label={t('progress.points')}>{sim.score} / {sim.totalPoints}</td>
                    <td><strong>{pct}%</strong></td>
                    <td>
                      <span className={passed ? 'exam-passed' : 'exam-failed'}>
                        <Status size={15} aria-hidden="true" />
                        {t(passed ? 'progress.passed' : 'progress.failed')}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {simulations.length > 6 && (
            <button type="button" className="report-action report-expand" onClick={() => setAll(value => !value)}>
              {all ? 'Show latest 6' : `Show all ${simulations.length} simulations`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
