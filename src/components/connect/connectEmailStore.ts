const SESSION_KEY = "campus-market-connect-email";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const emailListeners = new Set<() => void>();

export function getStoredConnectEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}

export function subscribeStoredConnectEmail(listener: () => void): () => void {
  emailListeners.add(listener);
  return () => {
    emailListeners.delete(listener);
  };
}

export function saveStoredConnectEmail(email: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, email);
  } catch {
    // Ignore restricted storage contexts.
  }
  for (const listener of emailListeners) listener();
}

export function validateConnectEmail(
  raw: string,
): { email: string; error: null } | { email: null; error: string } {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return {
      email: null,
      error: "Enter the email address used on your Campus Market listings.",
    };
  }
  if (!EMAIL_RE.test(trimmed)) {
    return { email: null, error: "Enter a valid email address." };
  }
  return { email: trimmed, error: null };
}
