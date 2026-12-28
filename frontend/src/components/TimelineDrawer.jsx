import React, { useState, useEffect } from 'react';
import { api, formatApiError } from '../api/client';
import { formatMttr, formatTimestamp, resolveServiceName } from '../utils/format';

const STATUS_OPTIONS = ['open', 'investigating', 'mitigated', 'resolved'];

export default function TimelineDrawer({
  incident,
  servicesById,
  onClose,
  onUpdated,
  onDeleted,
}) {
  const [nextStatus, setNextStatus] = useState(incident.status);
  const [statusNote, setStatusNote] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [author, setAuthor] = useState('Pranav Mohite');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNextStatus(incident.status);
    setConfirmDelete(false);
    setError('');
  }, [incident._id, incident.status]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const serviceName = resolveServiceName(incident.serviceId, servicesById);

  async function handleStatusUpdate(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.updateIncidentStatus(incident._id, {
        status: nextStatus,
        note: statusNote.trim() || undefined,
        author: author.trim() || 'On-Call Engineer',
      });
      setStatusNote('');
      onUpdated(
        res.incident,
        `Status set to ${res.incident.status} — ${serviceName} is now ${res.serviceStatus}.`
      );
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (noteMessage.trim().length < 2) {
      setError('Note must be at least 2 characters.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await api.addTimelineNote(incident._id, {
        message: noteMessage.trim(),
        author: author.trim() || 'On-Call Engineer',
      });
      setNoteMessage('');
      onUpdated(res.incident, 'Investigation note added.');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setError('');
    setBusy(true);
    try {
      await api.deleteIncident(incident._id);
      onDeleted('Incident deleted.');
      onClose();
    } catch (err) {
      setError(formatApiError(err));
      setBusy(false);
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Incident details">
        <div className="modal-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
              <span className={`badge badge-${incident.severity.toLowerCase()}`}>{incident.severity}</span>
              <span className={`badge badge-${incident.status}`}>{incident.status}</span>
              <span className="badge badge-neutral">{serviceName}</span>
            </div>
            <h2 className="modal-title">{incident.title}</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} type="button">Close</button>
        </div>

        {incident.summary && <p className="service-desc">{incident.summary}</p>}

        <div className="card" style={{ padding: '0.75rem 0.9rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.8rem' }}>
          <div>
            <span className="text-muted">Opened: </span>
            <strong>{formatTimestamp(incident.createdAt)}</strong>
          </div>
          <div>
            <span className="text-muted">MTTR: </span>
            <strong className={incident.status === 'resolved' ? 'text-healthy' : ''}>
              {incident.status === 'resolved' ? formatMttr(incident.mttrMinutes) : 'In progress'}
            </strong>
          </div>
          <div>
            <span className="text-muted">Reporter: </span>
            <strong>{incident.reportedBy}</strong>
          </div>
        </div>

        {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}

        <form className="card form-grid" onSubmit={handleStatusUpdate}>
          <div className="field">
            <label htmlFor="drawer-author">Your Name (for timeline)</label>
            <input
              id="drawer-author"
              className="input"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              maxLength={80}
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="drawer-status">Transition Status</label>
              <select
                id="drawer-status"
                className="select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'Updating...' : nextStatus === 'resolved' ? 'Resolve & Calc MTTR' : 'Update Status'}
              </button>
            </div>
          </div>

          <div className="field">
            <input
              className="input"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional status transition note..."
              maxLength={500}
            />
          </div>
        </form>

        <div>
          <h3 className="section-title" style={{ marginBottom: '0.6rem', fontSize: '0.94rem' }}>
            Timeline ({incident.timeline?.length || 0})
          </h3>
          <div className="timeline">
            {(incident.timeline || []).map((entry, idx) => (
              <div className="timeline-entry" key={entry._id || idx}>
                <div className="timeline-meta">
                  <span>
                    <strong style={{ color: 'var(--text)' }}>{entry.author}</strong>{' '}
                    · <span className={`badge badge-${entry.statusSnapshot}`}>{entry.statusSnapshot}</span>
                  </span>
                  <span>{formatTimestamp(entry.timestamp)}</span>
                </div>
                <div style={{ fontSize: '0.84rem' }}>{entry.message}</div>
              </div>
            ))}
          </div>
        </div>

        <form className="form-grid" onSubmit={handleAddNote}>
          <div className="field">
            <label htmlFor="drawer-note">Append Investigation Note</label>
            <textarea
              id="drawer-note"
              className="textarea"
              value={noteMessage}
              onChange={(e) => setNoteMessage(e.target.value)}
              placeholder="Share root-cause finding, log excerpt, or mitigation step..."
              maxLength={500}
            />
          </div>
          <button type="submit" className="btn" disabled={busy}>
            Add Note
          </button>
        </form>

        <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {!confirmDelete ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
              Delete Incident
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
              <span className="text-muted" style={{ fontSize: '0.78rem' }}>Delete permanently?</span>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={busy}>
                Confirm
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
