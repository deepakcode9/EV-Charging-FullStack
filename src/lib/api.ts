export function getAuthToken(): string | null {
  try {
    return localStorage.getItem('ev_auth_token');
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem('ev_auth_token', token);
    } else {
      localStorage.removeItem('ev_auth_token');
    }
  } catch {
    // ignore
  }
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(init?.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(input, {
    credentials: 'include',
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(25000) : undefined,
    ...init,
    headers,
  });
}
