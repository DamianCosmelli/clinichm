export type NotificationKind = 'error' | 'success' | 'info';

export interface AppNotification {
  kind: NotificationKind;
  message: string;
}

export const NOTIFICATION_EVENT = 'app:notify';

/**
 * Publica una notificación para que `NotificationProvider` la muestre. Se usa un evento del
 * `window` para que la capa de datos (servicios, cliente HTTP) no dependa de React.
 */
export const notify = (kind: NotificationKind, message: string) => {
  window.dispatchEvent(
    new CustomEvent<AppNotification>(NOTIFICATION_EVENT, { detail: { kind, message } }),
  );
};

export const notifyError = (message: string) => notify('error', message);
