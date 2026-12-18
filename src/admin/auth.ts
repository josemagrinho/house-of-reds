const TOKEN_KEY = 'hor_admin_pat';

export interface StoredToken {
  token: string;
  remembered: boolean;
}

export function loadStoredToken(): StoredToken | null {
  try {
    const persistent = window.localStorage.getItem(TOKEN_KEY);
    if (persistent) {
      return { token: persistent, remembered: true };
    }
    const session = window.sessionStorage.getItem(TOKEN_KEY);
    if (session) {
      return { token: session, remembered: false };
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export function saveStoredToken(token: string, rememberMe: boolean): void {
  const trimmed = token.trim();
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
    if (rememberMe) {
      window.localStorage.setItem(TOKEN_KEY, trimmed);
    } else {
      window.sessionStorage.setItem(TOKEN_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}
