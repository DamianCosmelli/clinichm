import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppNotification, NOTIFICATION_EVENT } from '../../utils/notification';

const DISMISS_AFTER_MS = 6000;

interface VisibleNotification extends AppNotification {
  id: number;
}

const toneByKind: Record<AppNotification['kind'], string> = {
  error: 'border-red-300 bg-red-50 text-red-900',
  success: 'border-green-300 bg-green-50 text-green-900',
  info: 'border-slate-300 bg-slate-50 text-slate-900',
};

/**
 * Capa de notificación central. Escucha el evento `app:notify` que publican el cliente HTTP y los
 * servicios, así que no hace falta pasar callbacks por props ni acoplar la capa de datos a React.
 */
export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<VisibleNotification[]>([]);
  const nextId = useRef(0);
  const timers = useRef<number[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const onNotify = (event: Event) => {
      const detail = (event as CustomEvent<AppNotification>).detail;
      if (!detail?.message) {
        return;
      }

      const id = nextId.current + 1;
      nextId.current = id;
      setItems((current) => [...current, { ...detail, id }]);

      const timer = window.setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
      timers.current.push(timer);
    };

    window.addEventListener(NOTIFICATION_EVENT, onNotify);

    const pendingTimers = timers.current;
    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, onNotify);
      pendingTimers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [dismiss]);

  return (
    <>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-[1000] flex w-full max-w-sm flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="alert"
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-md border px-4 py-3 shadow-md ${toneByKind[item.kind]}`}
          >
            <p className="text-sm">{item.message}</p>
            <button
              type="button"
              aria-label="Cerrar notificación"
              className="text-lg leading-none opacity-70 hover:opacity-100"
              onClick={() => dismiss(item.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </>
  );
};

export default NotificationProvider;
