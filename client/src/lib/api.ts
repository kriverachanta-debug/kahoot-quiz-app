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

/* ==================== Flashcards ==================== */

export async function listMyFlashcardSets(): Promise<{ sets: import('../types').FlashcardSetSummary[] }> {
  return apiFetch('/api/flashcards/mine');
}

export async function listPublicFlashcardSets(): Promise<{ sets: import('../types').FlashcardSetSummary[] }> {
  return apiFetch('/api/flashcards/public');
}

export async function getFlashcardSet(setId: string): Promise<{ set: import('../types').FlashcardSetDetail['set']; flashcards: import('../types').Flashcard[] }> {
  return apiFetch(`/api/flashcards/${setId}`);
}

export async function createFlashcardSet(data: import('../types').CreateFlashcardSetInput): Promise<{ set: import('../types').FlashcardSetSummary }> {
  return apiFetch('/api/flashcards', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateFlashcardSet(setId: string, data: import('../types').UpdateFlashcardSetInput): Promise<{ set: import('../types').FlashcardSetSummary }> {
  return apiFetch(`/api/flashcards/${setId}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteFlashcardSet(setId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/flashcards/${setId}`, { method: 'DELETE' });
}

export async function addFlashcard(setId: string, data: import('../types').CreateFlashcardInput): Promise<{ card: import('../types').Flashcard }> {
  return apiFetch(`/api/flashcards/${setId}/cards`, { method: 'POST', body: JSON.stringify(data) });
}

export async function updateFlashcard(cardId: string, data: import('../types').UpdateFlashcardInput): Promise<{ card: import('../types').Flashcard }> {
  return apiFetch(`/api/flashcards/cards/${cardId}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteFlashcard(cardId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/flashcards/cards/${cardId}`, { method: 'DELETE' });
}

export async function reorderFlashcards(setId: string, cardIds: string[]): Promise<{ ok: boolean }> {
  return apiFetch(`/api/flashcards/${setId}/order`, { method: 'PUT', body: JSON.stringify({ quizIds: cardIds }) });
}

export async function convertQuizToFlashcards(quizId: string, data: import('../types').QuizToFlashcardsInput): Promise<{ set: import('../types').FlashcardSetSummary; flashcards: import('../types').Flashcard[] }> {
  return apiFetch(`/api/flashcards/quizzes/${quizId}/to-flashcards`, { method: 'POST', body: JSON.stringify(data) });
}

/* ==================== Flashcards Import/Export ==================== */

export async function exportFlashcards(setId: string): Promise<any> {
  const res = await fetch(`/api/flashcards/${setId}/export`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${getStoredToken() ?? ''}`,
    },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return res.json();
}

export async function importFlashcards(setId: string, flashcards: Array<{ front: string | null; back: string | null; frontImageUrl: string | null; backImageUrl: string | null }>): Promise<{ ok: boolean; imported: number; message: string }> {
  return apiFetch(`/api/flashcards/${setId}/import`, {
    method: 'POST',
    body: JSON.stringify(flashcards),
  });
}

/* ==================== Perfil de usuario (público) ==================== */

export async function listUserQuizzes(userId: string): Promise<{ quizzes: import('../types').QuizSummary[] }> {
  return apiFetch(`/api/folders/users/${userId}/quizzes`);
}

export async function listUserFavorites(userId: string): Promise<{ quizzes: import('../types').QuizSummary[] }> {
  return apiFetch(`/api/folders/users/${userId}/favorites`);
}

export async function listUserFlashcardSets(userId: string): Promise<{ sets: import('../types').FlashcardSetSummary[] }> {
  return apiFetch(`/api/folders/users/${userId}/flashcards`);
}
