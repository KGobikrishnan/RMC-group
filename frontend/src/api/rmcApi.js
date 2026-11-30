const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getAuthHeaders(extra = {}) {
  const token = sessionStorage.getItem('rmc_auth_token');
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra };
}

// Auth API Calls
export async function loginUser(username, password) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return await res.json();
}

export async function fetchCurrentUser(token) {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { 
      'Authorization': `Bearer ${token}` 
    },
  });
  return await res.json();
}

// Health Check
export async function checkBackendHealth() {
  try {
    const res = await fetch(`${API_BASE_URL}/health`);
    return await res.json();
  } catch (err) {
    return { status: 'offline', error: err.message };
  }
}

// Project API Calls
export async function fetchProjects() {
  const res = await fetch(`${API_BASE_URL}/projects`, {
    headers: getAuthHeaders(),
  });
  return await res.json();
}

export async function fetchProjectById(id) {
  const res = await fetch(`${API_BASE_URL}/projects/${id}`, {
    headers: getAuthHeaders(),
  });
  return await res.json();
}

export async function saveProjectToBackend(projectPayload) {
  const res = await fetch(`${API_BASE_URL}/projects/save`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(projectPayload),
  });
  return await res.json();
}

export async function deleteProjectFromBackend(id) {
  const res = await fetch(`${API_BASE_URL}/projects/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  return await res.json();
}

// Client API Calls
export async function fetchClients() {
  const res = await fetch(`${API_BASE_URL}/clients`, {
    headers: getAuthHeaders(),
  });
  return await res.json();
}

export async function saveClientToBackend(clientPayload) {
  const res = await fetch(`${API_BASE_URL}/clients/save`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(clientPayload),
  });
  return await res.json();
}

export async function deleteClientFromBackend(id) {
  const res = await fetch(`${API_BASE_URL}/clients/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  return await res.json();
}

// Materials Catalog API Calls (PostgreSQL)
export async function fetchMaterials() {
  const res = await fetch(`${API_BASE_URL}/materials`, {
    headers: getAuthHeaders(),
  });
  return await res.json();
}

export async function saveMaterialToBackend(materialPayload) {
  const res = await fetch(`${API_BASE_URL}/materials/save`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(materialPayload),
  });
  return await res.json();
}

export async function deleteMaterialFromBackend(id) {
  const res = await fetch(`${API_BASE_URL}/materials/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  return await res.json();
}

export async function resetMaterialsInBackend() {
  const res = await fetch(`${API_BASE_URL}/materials/reset`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  return await res.json();
}

