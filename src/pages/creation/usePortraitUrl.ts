import { useEffect, useState } from 'react';
import { getPortrait } from '@/services/storage/portraitStore';
import type { PortraitChoice } from '@/services/validation/creationSchemas';

/** URL temporária do retrato importado (liberada ao desmontar). */
export function usePortraitUrl(portrait: PortraitChoice): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const key = portrait.kind === 'upload' ? portrait.uploadKey : '';
  useEffect(() => {
    if (!key) {
      setUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    void getPortrait(key).then((blob) => {
      if (cancelled || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key]);
  return url;
}
