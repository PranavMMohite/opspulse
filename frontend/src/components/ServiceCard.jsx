import React from 'react';

export default function ServiceCard({ service, servicesById, onSelect }) {
  const effective = service.effectiveStatus || service.status || 'healthy';
  const upstreamNames = (service.dependencies || [])
    .map((dep) => {
      const id = typeof dep === 'object' ? dep._id : dep;
      return servicesById.get(String(id))?.name;
    })
    .filter(Boolean);

  return (
    <article
      className={`card service-card status-${effective}`}
      onClick={() => onSelect(service._id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(service._id);
        }
      }}
    >
      <div className="card-top">
        <div>
          <h3 className="service-name">{service.name}</h3>
          <div className="service-slug">{service.slug} · {service.ownerTeam}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.3rem' }}>
          <span className={`badge badge-${effective}`}>{effective}</span>
          <span className="badge badge-env">{service.environment}</span>
        </div>
      </div>

      {service.description && <p className="service-desc">{service.description}</p>}

      {service.dependencyDegraded && service.affectedBy?.length > 0 && (
        <div className="warning-banner">
          <strong>Dependency Degraded:</strong>{' '}
          {service.affectedBy.map((u) => `${u.name} (${u.status})`).join(', ')}
        </div>
      )}

      <div className="card-meta">
        <span>
          {upstreamNames.length > 0
            ? `Depends on: ${upstreamNames.join(', ')}`
            : 'No upstream dependencies'}
        </span>
        <span style={{ display: 'flex', gap: '0.45rem' }}>
          {service.impactedDownstream?.length > 0 && (
            <span className="badge badge-neutral">
              {service.impactedDownstream.length} downstream
            </span>
          )}
          {service.activeIncidentCount > 0 && (
            <span className="badge badge-outage">
              {service.activeIncidentCount} open
            </span>
          )}
        </span>
      </div>
    </article>
  );
}
