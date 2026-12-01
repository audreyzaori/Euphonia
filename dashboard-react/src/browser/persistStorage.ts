// Ask the browser not to evict IndexedDB (recordings) under storage pressure.
export async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // best-effort; ignore
  }
}
