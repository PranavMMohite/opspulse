import React from 'react';
import { formatMttr } from '../utils/format';

export default function StatsHeader({ stats }) {
  const s = stats || {
    totalServices: 0,
    healthyCount: 0,
    degradedCount: 0,
    outageCount: 0,
    dependencyDegradedCount: 0,
    activeIncidents: 0,
    activeSev1Sev2: 0,
    resolvedCount: 0,
    avgMttrMinutes: null,
    runbookCount: 0,
  };

  return (
    <section className="stats-grid" aria-label="Operational summary">
      <div className="stat-card">
        <div className="stat-label">Services Monitored</div>
        <div className="stat-value">{s.totalServices}</div>
        <div className="stat-meta">{s.healthyCount} healthy · {s.runbookCount} runbooks</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">Outage / Degraded</div>
        <div className={`stat-value ${s.outageCount > 0 ? 'text-outage' : s.degradedCount > 0 ? 'text-degraded' : 'text-healthy'}`}>
          {s.outageCount} / {s.degradedCount}
        </div>
        <div className="stat-meta">
          {s.dependencyDegradedCount} impacted upstream
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-label">Active Incidents</div>
        <div className={`stat-value ${s.activeIncidents > 0 ? 'text-degraded' : 'text-healthy'}`}>
          {s.activeIncidents}
        </div>
        <div className="stat-meta">{s.resolvedCount} resolved total</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">SEV1 / SEV2 Open</div>
        <div className={`stat-value ${s.activeSev1Sev2 > 0 ? 'text-outage' : 'text-healthy'}`}>
          {s.activeSev1Sev2}
        </div>
        <div className="stat-meta">High-severity triage queue</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">Avg MTTR</div>
        <div className="stat-value text-accent">{formatMttr(s.avgMttrMinutes)}</div>
        <div className="stat-meta">Across resolved incidents</div>
      </div>
    </section>
  );
}
