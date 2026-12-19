import './LightVeil.css';

export default function LightVeil({ veilRef }) {
  return <div className="lightveil-root" aria-hidden="true" ref={veilRef} />;
}
