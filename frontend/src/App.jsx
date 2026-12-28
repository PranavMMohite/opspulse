import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api, formatApiError } from './api/client';
import Dashboard from './pages/Dashboard';
import IncidentsBoard from './pages/IncidentsBoard';
import ServiceDetail from './pages/ServiceDetail';
import RunbookPanel from './components/RunbookPanel';
import ServiceModal from './components/ServiceModal';
import IncidentModal from './components/IncidentModal';
import TimelineDrawer from './components/TimelineDrawer';

export default function App() {
  const [view, setView] = useState('dashboard'); // dashboard | incidents | runbooks | detail
  const [selectedServiceId, setSelectedServiceId] = useState(null);

  const [stats, setStats] = useState(null);
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [runbooks, setRunbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [serviceModal, setServiceModal] = useState(null); // null | { initialService }
  const [incidentModal, setIncidentModal] = useState(null); // null | { defaultServiceId }
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [toast, setToast] = useState(null); // { message, isError }

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3400);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoadError('');
    try {
      const [statsRes, servicesRes, incidentsRes, runbooksRes] = await Promise.all([
        api.getStats(),
        api.listServices(),
        api.listIncidents(),
        api.listRunbooks(),
      ]);
      setStats(statsRes.stats);
      setServices(servicesRes.services || []);
      setIncidents(incidentsRes.incidents || []);
      setRunbooks(runbooksRes.runbooks || []);
    } catch (err) {
      setLoadError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const servicesById = useMemo(() => {
    const map = new Map();
    services.forEach((s) => map.set(String(s._id), s));
    return map;
  }, [services]);

  const selectedService = selectedServiceId
    ? servicesById.get(String(selectedServiceId)) || null
    : null;

  function openServiceDetail(id) {
    setSelectedServiceId(id);
    setView('detail');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div
            className="brand"
            onClick={() => setView('dashboard')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setView('dashboard')}
          >
            <span className={`brand-dot ${stats?.outageCount > 0 ? 'has-outage' : ''}`} />
            <div>
              <span className="brand-title">OpsPulse</span>
              <span className="brand-sub">Service Health &amp; Incident Runbooks</span>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-tab ${view === 'dashboard' || view === 'detail' ? 'active' : ''}`}
              onClick={() => setView('dashboard')}
            >
              Dashboard
            </button>
            <button
              type="button"
              className={`nav-tab ${view === 'incidents' ? 'active' : ''}`}
              onClick={() => setView('incidents')}
            >
              Incidents
            </button>
            <button
              type="button"
              className={`nav-tab ${view === 'runbooks' ? 'active' : ''}`}
              onClick={() => setView('runbooks')}
            >
              Runbooks
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setServiceModal({ initialService: null })}
            >
              + Service
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setIncidentModal({ defaultServiceId: selectedService?._id || '' })}
            >
              + Incident
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {loadError && (
          <div className="error-banner">
            <span>{loadError}</span>
            <button type="button" className="btn btn-sm" onClick={refreshAll}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="empty-state">Loading operational data...</div>
        ) : view === 'detail' && selectedService ? (
          <ServiceDetail
            service={selectedService}
            incidents={incidents}
            runbooks={runbooks}
            services={services}
            servicesById={servicesById}
            onBack={() => setView('dashboard')}
            onSelectService={openServiceDetail}
            onSelectIncident={setSelectedIncident}
            onEditService={(svc) => setServiceModal({ initialService: svc })}
            onReportIncident={(svcId) => setIncidentModal({ defaultServiceId: svcId })}
            onDeleted={async (msg) => {
              setSelectedServiceId(null);
              setView('dashboard');
              showToast(msg);
              await refreshAll();
            }}
            onChanged={async (msg) => {
              showToast(msg);
              await refreshAll();
            }}
          />
        ) : view === 'incidents' ? (
          <IncidentsBoard
            incidents={incidents}
            services={services}
            servicesById={servicesById}
            onSelectIncident={setSelectedIncident}
            onOpenCreate={() => setIncidentModal({ defaultServiceId: '' })}
          />
        ) : view === 'runbooks' ? (
          <RunbookPanel
            runbooks={runbooks}
            services={services}
            servicesById={servicesById}
            onChanged={async (msg) => {
              showToast(msg);
              await refreshAll();
            }}
          />
        ) : (
          <Dashboard
            stats={stats}
            services={services}
            incidents={incidents}
            servicesById={servicesById}
            onSelectService={openServiceDetail}
            onSelectIncident={setSelectedIncident}
            onViewAllIncidents={() => setView('incidents')}
          />
        )}
      </main>

      {serviceModal && (
        <ServiceModal
          services={services}
          initialService={serviceModal.initialService}
          onClose={() => setServiceModal(null)}
          onSaved={async (msg) => {
            showToast(msg);
            await refreshAll();
          }}
        />
      )}

      {incidentModal && (
        <IncidentModal
          services={services}
          defaultServiceId={incidentModal.defaultServiceId}
          onClose={() => setIncidentModal(null)}
          onCreated={async (msg) => {
            showToast(msg);
            await refreshAll();
          }}
        />
      )}

      {selectedIncident && (
        <TimelineDrawer
          incident={selectedIncident}
          servicesById={servicesById}
          onClose={() => setSelectedIncident(null)}
          onUpdated={async (updatedInc, msg) => {
            setSelectedIncident(updatedInc);
            showToast(msg);
            await refreshAll();
          }}
          onDeleted={async (msg) => {
            showToast(msg);
            await refreshAll();
          }}
        />
      )}

      {toast && (
        <div className={`toast ${toast.isError ? 'error' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
