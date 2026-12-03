import { useEffect } from 'react';
import { useUiStore } from '@/stores/uiStore';
import type { GameNotification } from '@/types/domain';
import { Notification } from './Notification';

function TimedNotification({ notification }: { notification: GameNotification }) {
  const dismiss = useUiStore((s) => s.dismissNotification);
  useEffect(() => {
    if (!notification.autoDismissMs) return;
    const t = window.setTimeout(() => dismiss(notification.id), notification.autoDismissMs);
    return () => window.clearTimeout(t);
  }, [notification, dismiss]);
  return (
    <Notification
      title={notification.title}
      message={notification.message}
      tone={notification.tone}
      onDismiss={() => dismiss(notification.id)}
    />
  );
}

/**
 * Região de avisos temporários (aria-live). Montada uma vez na raiz. Nome próprio ("Avisos") para
 * não se confundir com a seção "Notificações" do painel de contexto na navegação por regiões.
 */
export function NotificationCenter() {
  const notifications = useUiStore((s) => s.notifications);
  return (
    <div
      aria-live="polite"
      aria-label="Avisos"
      role="region"
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 [&>*]:pointer-events-auto"
    >
      {notifications.map((n) => (
        <TimedNotification key={n.id} notification={n} />
      ))}
    </div>
  );
}
