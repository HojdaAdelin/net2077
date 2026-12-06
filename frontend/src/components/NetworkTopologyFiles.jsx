import { useEffect, useId, useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { isDialogBackdropClick } from '../utils/dialogBackdrop';
import { lockModalScroll } from '../utils/modalScrollLock';
import { readTopologyJson, topologyJson } from '../utils/networkTopologyFile';

export default function NetworkTopologyFiles({ topology, problem, canImport, onImport, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const packetTracerFile = !problem && /\.pkt$/i.test(file?.name || '');

  useEffect(() => {
    const dialog = dialogRef.current;
    const releaseScroll = lockModalScroll();
    dialog.showModal();
    return () => { dialog.close(); releaseScroll(); };
  }, []);

  const importFile = async event => {
    event.preventDefault();
    if (!file || importing) return;
    if (preview) {
      onImport(preview.topology);
      onClose();
      return;
    }
    setImporting(true);
    setError('');
    try {
      if (packetTracerFile) {
        const { readPacketTracerTopology } = await import('../utils/packetTracer/importTopology.js');
        const parsed = await readPacketTracerTopology(file);
        if (dialogRef.current?.open) setPreview(parsed);
      } else {
        const imported = await readTopologyJson(file, problem);
        if (!dialogRef.current?.open) return;
        onImport(imported);
        onClose();
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setImporting(false);
    }
  };

  const exportFile = () => {
    try {
      const blob = new Blob([topologyJson(topology)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${problem?.slug || 'network-topology'}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError('');
    } catch (failure) {
      setError(failure.message);
    }
  };

  return <dialog ref={dialogRef} className="nl-objectives-dialog nl-topology-files" aria-labelledby={titleId}
    onClick={event => { if (isDialogBackdropClick(event)) onClose(); }}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onKeyDown={event => event.stopPropagation()}>
    <header>
      <h2 id={titleId}>Import / Export</h2>
      <button type="button" className="nl-icon-button" aria-label="Close import and export" onClick={onClose}><X size={18} /></button>
    </header>
    {canImport && <form onSubmit={importFile}>
      <label>Import topology {problem ? '(.json)' : '(.json or .pkt)'}
        <input type="file" accept={problem ? '.json,application/json' : '.json,.pkt,application/json'} disabled={importing} onChange={event => {
          setFile(event.target.files[0] || null);
          setPreview(null);
          setError('');
        }} />
      </label>
      <p>Import replaces the current topology. Use Undo to restore it.</p>
      {preview && <div role="status">
        <p>Ready to import {preview.topology.devices.length} devices and {preview.topology.cables.length} cables.</p>
        {(preview.omittedDevices > 0 || preview.omittedLinks > 0) && <p>Skipped {preview.omittedDevices} devices and {preview.omittedLinks} links.</p>}
        <p>Packet Tracer import transfers the supported Ethernet layout and basic IPv4 settings. Review VLANs, routing and services in the original file.</p>
      </div>}
      <button type="submit" className="nl-fit-button" disabled={!file || importing}>
        <Upload size={15} />{importing ? 'Reading file…' : packetTracerFile && !preview ? 'Preview import' : 'Import topology'}
      </button>
    </form>}
    <button type="button" className="nl-fit-button" disabled={importing} onClick={exportFile}><Download size={15} />Export JSON</button>
    {error && <p className="nl-topology-file-error" role="alert">{error}</p>}
  </dialog>;
}
