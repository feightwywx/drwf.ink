export function passwordKey(lock: HTMLElement) {
  return `drwf-article-password:${lock.dataset.slug}`;
}

export function hasSavedPassword(lock: HTMLElement) {
  try {
    const key = passwordKey(lock);
    const saved = localStorage.getItem(key);
    if (saved === lock.dataset.pass) return true;
    if (saved !== null) localStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
  return false;
}
