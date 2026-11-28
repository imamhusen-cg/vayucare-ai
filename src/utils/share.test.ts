import { describe, it, expect, vi, afterEach } from 'vitest';
import { copyTextSafely, openWhatsAppShare } from './share';

describe('share utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('copies text safely when clipboard API succeeds and returns false on empty or failing writes', async () => {
    expect(await copyTextSafely('')).toBe(false);

    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    expect(await copyTextSafely('Clean air update')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('Clean air update');
    expect(await copyTextSafely('Retry fail')).toBe(false);
  });

  it('opens encoded WhatsApp share URL with strict window isolation attributes', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    openWhatsAppShare('Delhi AQI 210 — Stay safe');
    expect(openSpy).toHaveBeenCalledWith(
      'https://api.whatsapp.com/send?text=Delhi%20AQI%20210%20%E2%80%94%20Stay%20safe',
      '_blank',
      'noopener,noreferrer'
    );

    openSpy.mockClear();
    openWhatsAppShare('');
    expect(openSpy).not.toHaveBeenCalled();
  });
});
