import { Network, Terminal } from 'lucide-react';
import NetworkLabIllustration from './NetworkLabIllustration';
import StudyArtwork from './StudyArtwork';
import '../styles/TrackHeader.css';

// Existing roadmaps are authored in the admin editor and have no track field.
export function roadmapTrack(roadmap) {
  const name = `${roadmap.id || ''} ${roadmap.title || ''}`;
  if (/linux|unix/i.test(name)) return 'linux';
  if (/network|re[țţt]el|ccna/i.test(name)) return 'network';
  return null;
}

function TrackArt({ track }) {
  return track === 'linux' ? <StudyArtwork computerOnly /> : <NetworkLabIllustration className="track-network-art" />;
}

export function TrackCover({ track }) {
  return <div className={`track-design track-${track} track-cover`} aria-hidden="true">
    <TrackArt track={track} />
  </div>;
}

export default function TrackHeader({ track, title, description, context, children }) {
  const Icon = track === 'linux' ? Terminal : Network;
  return <header className={`track-design track-${track} track-header`}>
    <div className="track-copy">
      <span className="track-label"><Icon size={16} aria-hidden="true" />{context}</span>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {children}
    </div>
    <div className="track-scene" aria-hidden="true"><TrackArt track={track} /></div>
  </header>;
}
