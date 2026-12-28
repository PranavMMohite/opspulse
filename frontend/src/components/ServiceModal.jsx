import React, { useState, useEffect } from 'react';
import { api, formatApiError } from '../api/client';

export default function ServiceModal({ services, initialService, onClose, onSaved }) {
  const isEdit = Boolean(initialService);
  const [name, setName] = useState(initialService?.name || '');
  const [environment, setEnvironment] = useState(initialService?.environment || 'prod');
  const [ownerTeam, setOwnerTeam] = useState(initialService?.ownerTeam || 'Platform Engineering');
  const [description, setDescription] = useState(initialService?.description || '');
  const [dependencies, setDependencies] = useState(() =>
    (initialService?.dependencies || []).map((d) => String(typeof d === 'object' ? d._id : d))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const candidateDeps = services.filter(
    (s) => !isEdit || String(s._id) !== String(initialService._id)
  );

  function toggleDep(id) {
    const key = String(id);
    setDependencies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Service name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        environment,
        ownerTeam: ownerTeam.trim() || 'Platform Engineering',
        description: description.trim(),
        dependencies,
      };
      if (isEdit) {
        await api.updateService(initialService._id, payload);
        onSaved(`Updated ${payload.name}.`);
      } else {
        await api.createService(payload);
        onSaved(`Registered ${payload.name}.`);
      }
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
          <h2 className="modal-title">{isEdit ? 'Edit Service' : 'Register Service'}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} type="button">Close</button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="svc-name">Service Name *</label>
              <input
                id="svc-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Billing-Worker"
                maxLength={80}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="svc-env">Environment</label>
              <select
                id="svc-env"
                className="select"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              >
                <option value="prod">prod</option>
                <option value="staging">staging</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="svc-team">Owner Team</label>
            <input
              id="svc-team"
              className="input"
              value={ownerTeam}
              onChange={(e) => setOwnerTeam(e.target.value)}
              maxLength={80}
            />
          </div>

          <div className="field">
            <label htmlFor="svc-desc">Description</label>
            <textarea
              id="svc-desc"
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this service handle?"
              maxLength={300}
            />
          </div>

          {candidateDeps.length > 0 && (
            <div className="field">
              <label>Upstream Dependencies (backend blocks circular chains)</label>
              <div className="checkbox-list">
                {candidateDeps.map((svc) => (
                  <label key={svc._id} className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={dependencies.includes(String(svc._id))}
                      onChange={() => toggleDep(svc._id)}
                    />
                    <span>{svc.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
