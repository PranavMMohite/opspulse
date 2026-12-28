import React, { useState } from 'react';
import {
  elapsedMinutes,
  formatMttr,
  formatRelativeTime,
  resolveServiceName,
} from '../utils/format';

export default function IncidentsBoard({
  incidents,
  services,
  servicesById,
  onSelectIncident,
  onOpenCreate,
}) {
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');

  const filtered = incidents.filter((inc) => {
    if (statusFilter && inc.status !== statusFilter) return false;
    if (severityFilter && inc.severity !== severityFilter) return false;
    if (serviceFilter) {
      const id = typeof inc.serviceId === 'object' ? inc.serviceId._id : inc.serviceId;
      if (String(id) !== String(serviceFilter)) return false;
    }
    return true;
  });

  const hasFilters = Boolean(statusFilter || severityFilter || serviceFilter);

  return (
    <section>
      <div className="section-head">
        <h2 className="section-title">Incidents ({filtered.length})</h2>
        <div className="filter-row">
          <select
            className="select select-inline"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="open">open</option>
            <option value="investigating">investigating</option>
            <option value="mitigated">mitigated</option>
            <option value="resolved">resolved</option>
          </select>

          <select
            className="select select-inline"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="">All severities</option>
            <option value="SEV1">SEV1</option>
            <option value="SEV2">SEV2</option>
            <option value="SEV3">SEV3</option>
            <option value="SEV4">SEV4</option>
          </select>

          <select
            className="select select-inline"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
          >
            <option value="">All services</option>
            {services.map((svc) => (
              <option key={svc._id} value={svc._id}>{svc.name}</option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setStatusFilter('');
                setSeverityFilter('');
                setServiceFilter('');
              }}
            >
              Clear
            </button>
          )}

          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenCreate}>
            + Report Incident
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">No incidents match the selected filters.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Title</th>
                <th>Service</th>
                <th>Status</th>
                <th>MTTR / Elapsed</th>
                <th>Updates</th>
                <th>Opened</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inc) => (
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
                  <td className={inc.status === 'resolved' ? 'text-healthy' : 'text-muted'}>
                    {inc.status === 'resolved'
                      ? formatMttr(inc.mttrMinutes)
                      : `${formatMttr(elapsedMinutes(inc.createdAt))} open`}
                  </td>
                  <td className="text-muted">{inc.timeline?.length || 0}</td>
                  <td className="text-muted">{formatRelativeTime(inc.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
