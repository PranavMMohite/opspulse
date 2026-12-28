import React, { useState } from 'react';
import { api, formatApiError } from '../api/client';
import { resolveServiceName } from '../utils/format';

export default function RunbookPanel({
  runbooks,
  services,
  servicesById,
  fixedServiceId,
  onChanged,
}) {
  const [filterServiceId, setFilterServiceId] = useState('');
  const [checkedSteps, setCheckedSteps] = useState({});
  const [copiedKey, setCopiedKey] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [title, setTitle] = useState('');
  const [serviceId, setServiceId] = useState(fixedServiceId || services[0]?._id || '');
  const [triggerSymptom, setTriggerSymptom] = useState('');
  const [steps, setSteps] = useState([{ title: '', command: '', isCritical: true }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const visibleRunbooks = runbooks.filter((rb) => {
    if (fixedServiceId) {
      const rbSvcId = typeof rb.serviceId === 'object' ? rb.serviceId._id : rb.serviceId;
      return String(rbSvcId) === String(fixedServiceId);
    }
    if (!filterServiceId) return true;
    const rbSvcId = typeof rb.serviceId === 'object' ? rb.serviceId._id : rb.serviceId;
    return String(rbSvcId) === String(filterServiceId);
  });

  function toggleStep(runbookId, stepKey) {
    const k = `${runbookId}:${stepKey}`;
    setCheckedSteps((prev) => ({ ...prev, [k]: !prev[k] }));
  }

  async function copyCommand(key, command) {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1500);
    } catch {
      setCopiedKey('fail');
      setTimeout(() => setCopiedKey(''), 1500);
    }
  }

  function updateStep(index, field, value) {
    setSteps((prev) =>
      prev.map((step, i) => (i === index ? { ...step, [field]: value } : step))
    );
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    const validSteps = steps
      .map((s) => ({
        title: s.title.trim(),
        command: s.command.trim(),
        isCritical: Boolean(s.isCritical),
      }))
      .filter((s) => s.title.length >= 2);

    if (title.trim().length < 3) {
      setError('Runbook title must be at least 3 characters.');
      return;
    }
    if (validSteps.length === 0) {
      setError('Add at least one recovery step.');
      return;
    }

    setSaving(true);
    try {
      await api.createRunbook({
        title: title.trim(),
        serviceId: fixedServiceId || serviceId,
        triggerSymptom: triggerSymptom.trim(),
        steps: validSteps,
      });
      setTitle('');
      setTriggerSymptom('');
      setSteps([{ title: '', command: '', isCritical: true }]);
      setShowForm(false);
      onChanged('Runbook created.');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteRunbook(id);
      setConfirmDeleteId(null);
      onChanged('Runbook deleted.');
    } catch (err) {
      setError(formatApiError(err));
    }
  }

  return (
    <section>
      <div className="section-head">
        <h2 className="section-title">
          Recovery Runbooks ({visibleRunbooks.length})
        </h2>
        <div className="filter-row">
          {!fixedServiceId && (
            <select
              className="select select-inline"
              value={filterServiceId}
              onChange={(e) => setFilterServiceId(e.target.value)}
            >
              <option value="">All services</option>
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>{svc.name}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setShowForm((prev) => !prev);
              setServiceId(fixedServiceId || services[0]?._id || '');
              setError('');
            }}
          >
            {showForm ? 'Cancel' : '+ New Runbook'}
          </button>
        </div>
      </div>

      {showForm && (
        <form className="card form-grid" style={{ marginBottom: '1rem' }} onSubmit={handleCreate}>
          {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}
          <div className="form-row">
            <div className="field">
              <label>Runbook Title *</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Redis Connection Pool Exhaustion"
                required
              />
            </div>
            {!fixedServiceId && (
              <div className="field">
                <label>Service *</label>
                <select
                  className="select"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  required
                >
                  {services.map((svc) => (
                    <option key={svc._id} value={svc._id}>{svc.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="field">
            <label>Trigger Symptom</label>
            <input
              className="input"
              value={triggerSymptom}
              onChange={(e) => setTriggerSymptom(e.target.value)}
              placeholder="e.g. Error rate above 3% on /checkout"
            />
          </div>

          <div className="field">
            <label>Recovery Steps</label>
            {steps.map((step, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr auto auto',
                  gap: '0.45rem',
                  marginBottom: '0.45rem',
                  alignItems: 'center',
                }}
              >
                <input
                  className="input"
                  value={step.title}
                  onChange={(e) => updateStep(idx, 'title', e.target.value)}
                  placeholder={`Step ${idx + 1} instruction`}
                  required
                />
                <input
                  className="input"
                  style={{ fontFamily: 'var(--mono)', fontSize: '0.78rem' }}
                  value={step.command}
                  onChange={(e) => updateStep(idx, 'command', e.target.value)}
                  placeholder="Optional CLI command"
                />
                <label className="checkbox-item" style={{ fontSize: '0.75rem' }}>
                  <input
                    type="checkbox"
                    checked={step.isCritical}
                    onChange={(e) => updateStep(idx, 'isCritical', e.target.checked)}
                  />
                  Critical
                </label>
                {steps.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSteps((prev) => [...prev, { title: '', command: '', isCritical: false }])}
            >
              + Add Step
            </button>
          </div>

          <div className="modal-footer">
            <button type="submit" className="btn btn-primary" disabled={saving || services.length === 0}>
              {saving ? 'Saving...' : 'Save Runbook'}
            </button>
          </div>
        </form>
      )}

      {visibleRunbooks.length === 0 ? (
        <div className="empty-state">No runbooks found for this view yet.</div>
      ) : (
        visibleRunbooks.map((rb) => {
          const svcName = resolveServiceName(rb.serviceId, servicesById);
          return (
            <article className="runbook-card" key={rb._id}>
              <div className="card-top">
                <div>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <h3 className="service-name">{rb.title}</h3>
                    <span className="badge badge-neutral">{svcName}</span>
                  </div>
                  {rb.triggerSymptom && (
                    <p className="service-desc" style={{ marginTop: '0.2rem' }}>
                      Trigger: {rb.triggerSymptom}
                    </p>
                  )}
                </div>

                <div>
                  {confirmDeleteId === rb._id ? (
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(rb._id)}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirmDeleteId(rb._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
                Session checklist (tick off steps while triaging):
              </div>

              {(rb.steps || []).map((step, idx) => {
                const stepKey = step._id || String(idx);
                const fullKey = `${rb._id}:${stepKey}`;
                const done = Boolean(checkedSteps[fullKey]);
                return (
                  <div className={`runbook-step ${done ? 'done' : ''}`} key={stepKey}>
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleStep(rb._id, stepKey)}
                      style={{ marginTop: '0.25rem' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="step-title" style={{ fontSize: '0.86rem' }}>
                          {idx + 1}. {step.title}
                        </span>
                        {step.isCritical && <span className="badge badge-outage">critical</span>}
                      </div>
                      {step.command && (
                        <div className="code-box">
                          <code>{step.command}</code>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => copyCommand(fullKey, step.command)}
                          >
                            {copiedKey === fullKey ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </article>
          );
        })
      )}
    </section>
  );
}
