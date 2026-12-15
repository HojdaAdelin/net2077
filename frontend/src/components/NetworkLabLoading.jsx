const Line = ({ className = '' }) => <span className={`nlp-skeleton ${className}`} />;

export default function NetworkLabLoading({ view }) {
  const catalog = view === 'catalog';
  return <div className={`nlp-page ${catalog ? 'npc-page' : 'nlp-problem-page'}`} aria-busy="true">
    <span className="nlp-loading-status" role="status">{catalog ? 'Loading network problems…' : 'Preparing your workspace…'}</span>
    <div aria-hidden="true">
      <div className="npc-header"><Line className="nlp-skeleton-heading" /><Line className="nlp-skeleton-action" /></div>
      {catalog ? <div className="npc-layout">
        <div className="npc-loading-layout">{[0, 1, 2, 3, 4].map(item => <Line key={item} />)}</div>
        <div className="npc-loading-layout"><Line /><Line /></div>
      </div> : <div className="nlp-skeleton-workspace">
        <div className="nlp-skeleton-sidebar">{[0, 1, 2, 3].map(item => <Line className="nlp-skeleton-device" key={item} />)}</div>
        <div className="nlp-skeleton-stage"><Line className="nlp-skeleton-stage-toolbar" /></div>
        <div className="nlp-skeleton-inspector"><Line className="nlp-skeleton-action" /><Line className="nlp-skeleton-line" /></div>
      </div>}
    </div>
  </div>;
}
