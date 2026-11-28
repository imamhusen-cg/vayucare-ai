/**
 * Safely copies plain text to the system clipboard, returning whether the write succeeded.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (!text || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens a pre-filled WhatsApp share compose window with safe window opener isolation.
 */
export function openWhatsAppShare(text: string): void {
  if (!text || typeof window === 'undefined') return;
  const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
