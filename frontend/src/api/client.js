const RAW_ORIGIN = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export class ApiError extends Error {
  constructor(message, status = 0, code = 'NETWORK_ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      sp.set(key, String(val));
    }
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

async function request(path, options = {}) {
  const url = `${RAW_ORIGIN}/api${path}`;
  const config = {
    method: options.method || 'GET',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  };

  let res;
  try {
    res = await fetch(url, config);
  } catch {
    throw new ApiError(
      'Cannot reach the OpsPulse API. Verify the backend is running on port 5000.',
      0,
      'NETWORK_ERROR'
    );
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errPayload = data?.error || {};
    throw new ApiError(
      errPayload.message ||
        (res.status >= 500
          ? 'Backend error — check that MongoDB is connected and the API server is running.'
          : `Request failed with status ${res.status}`),
      res.status,
      errPayload.code || 'REQUEST_FAILED',
      errPayload.details || null
    );
  }

  return data;
}

export function formatApiError(err) {
  if (!err) return 'Something went wrong.';
  if (Array.isArray(err.details) && err.details.length > 0) {
    return `${err.message}: ${err.details.map((d) => (d.field ? `${d.field} — ${d.message}` : d.message)).join('; ')}`;
  }
  return err.message || 'Something went wrong.';
}

export const api = {
  getStats: () => request('/stats'),

  listServices: () => request('/services'),
  getService: (id) => request(`/services/${id}`),
  createService: (body) => request('/services', { method: 'POST', body }),
  updateService: (id, body) => request(`/services/${id}`, { method: 'PATCH', body }),
  deleteService: (id) => request(`/services/${id}`, { method: 'DELETE' }),

  listIncidents: (filters) => request(`/incidents${buildQuery(filters)}`),
  getIncident: (id) => request(`/incidents/${id}`),
  createIncident: (body) => request('/incidents', { method: 'POST', body }),
  updateIncidentStatus: (id, body) =>
    request(`/incidents/${id}/status`, { method: 'PATCH', body }),
  addTimelineNote: (id, body) =>
    request(`/incidents/${id}/timeline`, { method: 'POST', body }),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),

  listRunbooks: (filters) => request(`/runbooks${buildQuery(filters)}`),
  createRunbook: (body) => request('/runbooks', { method: 'POST', body }),
  deleteRunbook: (id) => request(`/runbooks/${id}`, { method: 'DELETE' }),
};
