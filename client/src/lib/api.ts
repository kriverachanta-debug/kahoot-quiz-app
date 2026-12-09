const TOKEN_KEY = 'quizpulse_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export async function uploadImage(dataUrl: string): Promise<string> {
  const res = await apiFetch<{ url: string }>('/api/uploads/image', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.url;
}

/* ==================== Carpetas / Listas ==================== */

export interface CreateFolderInput {
  title: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export interface UpdateFolderInput {
  title?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export async function createFolder(data: CreateFolderInput): Promise<{ folder: import('../types').FolderSummary }> {
  return apiFetch('/api/folders', { method: 'POST', body: JSON.stringify(data) });
}

export async function listMyFolders(): Promise<{ folders: import('../types').FolderSummary[] }> {
  return apiFetch('/api/folders/mine');
}

export async function listPublicFolders(): Promise<{ folders: import('../types').FolderSummary[] }> {
  return apiFetch('/api/folders/public');
}

export async function getFolder(folderId: string): Promise<{ folder: import('../types').FolderDetail['folder']; quizzes: import('../types').FolderQuizItem[] }> {
  return apiFetch(`/api/folders/${folderId}`);
}

export async function updateFolder(folderId: string, data: UpdateFolderInput): Promise<{ folder: import('../types').FolderSummary }> {
  return apiFetch(`/api/folders/${folderId}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteFolder(folderId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/folders/${folderId}`, { method: 'DELETE' });
}

export async function addQuizToFolder(folderId: string, quizId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/folders/${folderId}/quizzes/${quizId}`, { method: 'POST' });
}

export async function removeQuizFromFolder(folderId: string, quizId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/folders/${folderId}/quizzes/${quizId}`, { method: 'DELETE' });
}

export async function reorderFolderQuizzes(folderId: string, quizIds: string[]): Promise<{ ok: boolean }> {
  return apiFetch(`/api/folders/${folderId}/order`, { method: 'PUT', body: JSON.stringify({ quizIds }) });
}
