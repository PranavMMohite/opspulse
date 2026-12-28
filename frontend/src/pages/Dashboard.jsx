import React, { useState } from 'react';
import StatsHeader from '../components/StatsHeader';
import ServiceCard from '../components/ServiceCard';
import { formatRelativeTime, resolveServiceName } from '../utils/format';

export default function Dashboard({
  stats,
  services,
  incidents,
  servicesById,
  onSelectService,
  onSelectIncident,
  onViewAllIncidents,
}) {
  const [filter, setFilter] = useState('all');

  const filteredServices = services.filter((svc) => {
    if (filter === 'prod') return svc.environment === 'prod';
    if (filter === 'staging') return svc.environment === 'staging';
    if (filter === 'impacted') {
      return svc.effectiveStatus !== 'healthy' || svc.dependencyDegraded;
    }
    return true;
  });

  const activeIncidents = incidents.filter((inc) => inc.status !== 'resolved');

  return (
    <div>
      <StatsHeader stats={stats} />

      <div className="section-head">
        <h2 className="section-title">Service Health &amp; Blast Radius</h2>
        <div className="chip-group">
          {[
            { id: 'all', label: `All (${services.length})` },
            { id: 'prod', label: 'Prod' },
            { id: 'staging', label: 'Staging' },
            { id: 'impacted', label: 'Impacted Only' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip ${filter === item.id ? 'active' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filteredServices.length === 0 ? (
        <div className="empty-state" style={{ marginBottom: '2rem' }}>
          No services match this filter. Register a service or clear the filter.
        </div>
      ) : (
        <div className="service-grid">
          {filteredServices.map((svc) => (
            <ServiceCard
              key={svc._id}
              service={svc}
              servicesById={servicesById}
              onSelect={onSelectService}
            />
          ))}
        </div>
      )}

      <div className="section-head">
        <h2 className="section-title">Active Incident Queue ({activeIncidents.length})</h2>
        <button type="button" className="btn btn-sm" onClick={onViewAllIncidents}>
          View All Incidents
        </button>
      </div>

      {activeIncidents.length === 0 ? (
        <div className="empty-state">All clear — no open incidents right now.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Incident</th>
                <th>Service</th>
                <th>Status</th>
                <th>Opened</th>
              </tr>
            </thead>
            <tbody>
              {activeIncidents.slice(0, 6).map((inc) => (
                <tr
                  key={inc._id}
                  className="clickable-row"
                  onClick={() => onSelectIncident(inc)}
                >
                  <td>
                    <span className={`badge badge-${inc.severity.toLowerCase()}`}>{inc.severity}</span>
                  </td>
                  <td>
                    <strong>{inc.title}</strong>
                  </td>
                  <td className="text-muted">{resolveServiceName(inc.serviceId, servicesById)}</td>
                  <td>
                    <span className={`badge badge-${inc.status}`}>{inc.status}</span>
                  </td>
                  <td className="text-muted">{formatRelativeTime(inc.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
