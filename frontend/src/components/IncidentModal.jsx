import React, { useState, useEffect } from 'react';
import { api, formatApiError } from '../api/client';

export default function IncidentModal({ services, defaultServiceId, onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [serviceId, setServiceId] = useState(
    defaultServiceId || services[0]?._id || ''
  );
  const [severity, setSeverity] = useState('SEV2');
  const [reportedBy, setReportedBy] = useState('On-Call Engineer');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (title.trim().length < 4) {
      setError('Incident title must be at least 4 characters.');
      return;
    }
    if (!serviceId) {
      setError('Register a service first before opening an incident.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.createIncident({
        title: title.trim(),
        summary: summary.trim(),
        serviceId,
        severity,
        reportedBy: reportedBy.trim() || 'On-Call Engineer',
      });
      onCreated(`Incident opened — service status is now ${res.serviceStatus}.`);
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2 className="modal-title">Report Incident</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} type="button">Close</button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="inc-title">Title *</label>
            <input
              id="inc-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. API gateway returning 502 on checkout"
              maxLength={140}
              required
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="inc-svc">Affected Service *</label>
              <select
                id="inc-svc"
                className="select"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                required
              >
                {services.length === 0 && <option value="">No services registered</option>}
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name} ({svc.environment})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="inc-sev">Severity *</label>
              <select
                id="inc-sev"
                className="select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
              >
                <option value="SEV1">SEV1 — Critical Outage</option>
                <option value="SEV2">SEV2 — Major Degradation</option>
                <option value="SEV3">SEV3 — Minor Impact</option>
                <option value="SEV4">SEV4 — Low / Informational</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="inc-author">Reported By</label>
            <input
              id="inc-author"
              className="input"
              value={reportedBy}
              onChange={(e) => setReportedBy(e.target.value)}
              maxLength={80}
            />
          </div>

          <div className="field">
            <label htmlFor="inc-summary">Initial Summary</label>
            <textarea
              id="inc-summary"
              className="textarea"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Observed symptoms, affected region, or alert threshold..."
              maxLength={1000}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || services.length === 0}>
              {saving ? 'Opening...' : 'Open Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
