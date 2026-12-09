// All calls to the backend live here, so components never build URLs or handle fetch details.
// Each function returns a Promise that resolves to the parsed JSON,
// or rejects with an Error whose message is the backend's { error } text.

const BASE_URL = import.meta.env.VITE_API_URL;

// Private helper (not exported): fetch + JSON parsing + error check in one place
async function request(path, options) {
  const res = await fetch(BASE_URL + path, options);
  const body = await res.json();

  if (!res.ok) {
    throw new Error(body.error || 'Request failed (' + res.status + ')');
  }
  return body;
}

export function getHealth() {
  return request('/health');
}

export function getLatestReading() {
  return request('/readings/latest');
}

export function getReadings(hours = 24) {
  return request('/readings?hours=' + hours);
}

export function getSettings() {
  return request('/settings');
}

export function updateSettings(changes) {
  return request('/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  });
}

export function getPumpEvents(limit = 20) {
  return request('/pump-events?limit=' + limit);
}
