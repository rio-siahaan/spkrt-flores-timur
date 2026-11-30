import { useCallback, useRef, useState } from 'react';
import { copyText, vibrate } from './clipboard';
import { useToast } from '../components/Toast';

export function useCopy() {
  const { showToast } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const copy = useCallback(
    async (text: string, key?: string) => {
      const ok = await copyText(text);
      if (ok) {
        vibrate(30);
        showToast(`Disalin: ${text}`, 'success');
        setCopiedKey(key ?? text);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setCopiedKey(null), 1500);
      } else {
        showToast('Gagal menyalin. Salin manual dari teks kode.', 'error');
      }
      return ok;
    },
    [showToast],
  );

  return { copy, copiedKey };
}
