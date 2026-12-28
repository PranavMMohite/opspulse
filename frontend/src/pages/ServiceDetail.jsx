import React, { useState } from 'react';
import { api, formatApiError } from '../api/client';
import { formatMttr, formatRelativeTime } from '../utils/format';
import RunbookPanel from '../components/RunbookPanel';

export default function ServiceDetail({
  service,
  incidents,
  runbooks,
  services,
  servicesById,
  onBack,
  onSelectService,
  onSelectIncident,
  onEditService,
  onReportIncident,
  onDeleted,
  onChanged,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const serviceIncidents = incidents.filter((inc) => {
    const id = typeof inc.serviceId === 'object' ? inc.serviceId._id : inc.serviceId;
    return String(id) === String(service._id);
  });

  const upstreamServices = (service.dependencies || [])
    .map((dep) => {
      const id = typeof dep === 'object' ? dep._id : dep;
      return servicesById.get(String(id));
    })
    .filter(Boolean);

  async function handleDelete() {
    setError('');
    setDeleting(true);
    try {
      await api.deleteService(service._id);
      onDeleted(`Deleted ${service.name} and detached linked records.`);
    } catch (err) {
      setError(formatApiError(err));
      setDeleting(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-sm" onClick={onBack} style={{ marginBottom: '1rem' }}>
        &larr; Back to Dashboard
      </button>

      {error && <div className="error-banner">{error}</div>}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-top" style={{ flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.35rem' }}>{service.name}</h1>
              <span className={`badge badge-${service.effectiveStatus}`}>
                effective: {service.effectiveStatus}
              </span>
              {service.directStatus !== service.effectiveStatus && (
                <span className={`badge badge-${service.directStatus}`}>
                  direct: {service.directStatus}
                </span>
              )}
              <span className="badge badge-env">{service.environment}</span>
            </div>
            <div className="service-slug" style={{ marginTop: '0.2rem' }}>
              {service.slug} · Owner: {service.ownerTeam}
            </div>
            {service.description && (
              <p className="service-desc" style={{ marginTop: '0.5rem' }}>{service.description}</p>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => onEditService(service)}>
              Edit / Dependencies
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onReportIncident(service._id)}
            >
              + Report Incident
            </button>
            {!confirmDelete ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>

        {service.dependencyDegraded && service.affectedBy?.length > 0 && (
          <div className="warning-banner" style={{ marginTop: '0.85rem' }}>
            <strong>Upstream impact detected:</strong>{' '}
            {service.affectedBy.map((u) => `${u.name} (${u.status})`).join(', ')}
          </div>
        )}
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="section-title">Upstream Dependencies ({upstreamServices.length})</h3>
          <p className="service-desc">Services that {service.name} relies on.</p>
          {upstreamServices.length === 0 ? (
            <div className="text-muted" style={{ fontSize: '0.82rem', marginTop: '0.5rem' }}>
              Root service (no upstream dependencies).
            </div>
          ) : (
            <div className="pill-list">
              {upstreamServices.map((u) => (
                <button
                  key={u._id}
                  type="button"
                  className={`badge badge-${u.effectiveStatus}`}
                  style={{ border: 'none', cursor: 'pointer' }}
                  onClick={() => onSelectService(u._id)}
                >
                  {u.name} ({u.directStatus})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="section-title">
            Downstream Blast Radius ({service.impactedDownstream?.length || 0})
          </h3>
          <p className="service-desc">Services transitively impacted if {service.name} goes down.</p>
          {!service.impactedDownstream?.length ? (
            <div className="text-muted" style={{ fontSize: '0.82rem', marginTop: '0.5rem' }}>
              Leaf service (nothing depends on it).
            </div>
          ) : (
            <div className="pill-list">
              {service.impactedDownstream.map((child) => (
                <button
                  key={child._id}
                  type="button"
                  className="badge badge-neutral"
                  style={{ border: 'none', cursor: 'pointer' }}
                  onClick={() => onSelectService(child._id)}
                >
                  {child.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ marginBottom: '2rem' }}>
        <h2 className="section-title" style={{ marginBottom: '0.8rem' }}>
          Service Incidents ({serviceIncidents.length})
        </h2>
        {serviceIncidents.length === 0 ? (
          <div className="empty-state">No incidents recorded for {service.name}.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>MTTR</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {serviceIncidents.map((inc) => (
                  <tr
                    key={inc._id}
                    className="clickable-row"
                    onClick={() => onSelectIncident(inc)}
                  >
                    <td>
                      <span className={`badge badge-${inc.severity.toLowerCase()}`}>{inc.severity}</span>
                    </td>
                    <td><strong>{inc.title}</strong></td>
                    <td><span className={`badge badge-${inc.status}`}>{inc.status}</span></td>
                    <td className="text-muted">
                      {inc.status === 'resolved' ? formatMttr(inc.mttrMinutes) : '—'}
                    </td>
                    <td className="text-muted">{formatRelativeTime(inc.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RunbookPanel
        runbooks={runbooks}
        services={services}
        servicesById={servicesById}
        fixedServiceId={service._id}
        onChanged={onChanged}
      />
    </div>
  );
}
