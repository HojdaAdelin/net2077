import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../config';
import SeasonBox, { SeasonBoxLoadingControls } from './SeasonBox';

export default function SeasonBoxes({ onCountChange, ...props }) {
  const [boxes, setBoxes] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const openingRef = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(`${API_URL}/season-box/boxes`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.boxes) || !data.boxes.length) throw new Error(data.message || 'Unable to load boxes.');
        if (!controller.signal.aborted) { setBoxes(data.boxes); onCountChange?.(data.boxes.length); }
      })
      .catch(failure => { if (failure.name !== 'AbortError') setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload, onCountChange]);
  if (loading) return <div className="season-box-card">
    <div className="season-box-img sb-skeleton sb-skeleton-art" aria-hidden="true" />
    <SeasonBoxLoadingControls label="Loading Season Boxes" />
  </div>;
  if (error) return <div className="season-boxes-status" role="alert"><p>{error}</p><button type="button" className="btn btn-primary" onClick={() => setReload(value => value + 1)}>Try again</button></div>;
  const box = boxes.find(item => item.id === selectedId) || boxes[0];
  const picker = boxes.length > 1 && (
    <select className="season-box-picker" aria-label="Choose a Season Box" disabled={openingId !== null}
      value={box.id} onChange={event => setSelectedId(event.target.value)}>
      {boxes.map((item, index) => (
        <option key={item.id} value={item.id}>{index + 1}/{boxes.length} · {item.name}</option>
      ))}
    </select>
  );
  return (
    <SeasonBox key={box.id} box={box} picker={picker} busy={openingId !== null} {...props}
      onOpeningChange={active => {
        if (active && openingRef.current) return false;
        openingRef.current = active ? box.id : null;
        setOpeningId(openingRef.current);
        return true;
      }} />
  );
}
