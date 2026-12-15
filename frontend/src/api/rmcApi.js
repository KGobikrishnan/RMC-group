import { cachedRequest, invalidateResource, queryClient } from './queryClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getAuthHeaders(extra = {}) {
  const token = sessionStorage.getItem('rmc_auth_token');
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra };
}

async function parseResponse(res) {
  if (res.status === 401 && !res.url.includes('/auth/login') && typeof window !== 'undefined') {
    queryClient.clear();
    sessionStorage.removeItem('rmc_auth_token');
    sessionStorage.removeItem('rmc_user');
    window.location.assign('/login');
  }
  let payload;
  try {
    payload = await res.json();
  } catch {
    throw new Error(`Server returned an invalid response (${res.status}).`);
  }
  if (!res.ok) throw new Error(payload?.error || `Request failed (${res.status}).`);
  return payload;
}

// Auth API Calls
export async function loginUser(username, password) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseResponse(res);
}

export async function fetchCurrentUser(token) {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { 
      'Authorization': `Bearer ${token}` 
    },
  });
  return parseResponse(res);
}

// Health Check
export async function checkBackendHealth() {
  try {
    const res = await fetch(`${API_BASE_URL}/health`);
    return await parseResponse(res);
  } catch (err) {
    return { status: 'offline', error: err.message };
  }
}

// Project API Calls
export async function fetchProjects() {
  return cachedRequest(['projects'], () => fetchAllPages('/projects'));
}

async function fetchAllPages(path) {
  const pageSize = 100;
  const first = await parseResponse(await fetch(`${API_BASE_URL}${path}?page=1&limit=${pageSize}`, {
    headers: getAuthHeaders(),
  }));
  const totalPages = first.pagination?.totalPages || 1;
  const remaining = [];
  for (let startPage = 2; startPage <= totalPages; startPage += 5) {
    const endPage = Math.min(startPage + 4, totalPages);
    const chunk = await Promise.all(Array.from({ length: endPage - startPage + 1 }, (_, index) =>
      fetch(`${API_BASE_URL}${path}?page=${startPage + index}&limit=${pageSize}`, { headers: getAuthHeaders() })
        .then(parseResponse)
    ));
    remaining.push(...chunk);
  }
  return {
    ...first,
    data: [first, ...remaining].flatMap((result) => result.data || []),
  };
}

export async function fetchProjectById(id) {
  return cachedRequest(['projects', String(id)], async () => {
    const res = await fetch(`${API_BASE_URL}/projects/${encodeURIComponent(id)}`, { headers: getAuthHeaders() });
    return parseResponse(res);
  });
}

export async function saveProjectToBackend(projectPayload) {
  const res = await fetch(`${API_BASE_URL}/projects/save`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(projectPayload),
  });
  const result = await parseResponse(res);
  invalidateResource('projects');
  return result;
}

export async function deleteProjectFromBackend(id) {
  const res = await fetch(`${API_BASE_URL}/projects/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const result = await parseResponse(res);
  invalidateResource('projects');
  return result;
}

// Client API Calls
export async function fetchClients() {
  return cachedRequest(['clients'], () => fetchAllPages('/clients'));
}

export async function fetchClientById(id) {
  return cachedRequest(['clients', String(id)], async () => {
    const res = await fetch(`${API_BASE_URL}/clients/${encodeURIComponent(id)}`, { headers: getAuthHeaders() });
    return parseResponse(res);
  });
}

export async function saveClientToBackend(clientPayload) {
  const res = await fetch(`${API_BASE_URL}/clients/save`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(clientPayload),
  });
  const result = await parseResponse(res);
  invalidateResource('clients');
  return result;
}

export async function deleteClientFromBackend(id) {
  const res = await fetch(`${API_BASE_URL}/clients/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const result = await parseResponse(res);
  invalidateResource('clients');
  return result;
}

// Materials Catalog API Calls (PostgreSQL)
export async function fetchMaterials() {
  return cachedRequest(['materials'], async () => {
    const res = await fetch(`${API_BASE_URL}/materials`, { headers: getAuthHeaders() });
    return parseResponse(res);
  });
}

export async function saveMaterialToBackend(materialPayload) {
  const res = await fetch(`${API_BASE_URL}/materials/save`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(materialPayload),
  });
  const result = await parseResponse(res);
  invalidateResource('materials');
  return result;
}

export async function deleteMaterialFromBackend(id) {
  const res = await fetch(`${API_BASE_URL}/materials/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const result = await parseResponse(res);
  invalidateResource('materials');
  return result;
}

export async function resetMaterialsInBackend() {
  const res = await fetch(`${API_BASE_URL}/materials/reset`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  const result = await parseResponse(res);
  invalidateResource('materials');
  return result;
}

