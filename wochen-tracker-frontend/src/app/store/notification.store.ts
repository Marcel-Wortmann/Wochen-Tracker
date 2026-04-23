import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { v4 } from 'uuid';

export type NotificationType = 'Loading' | 'Info' | 'Error';
type NotificationState = {
  Notifications: { message: string; type: string; id: string }[];
};

const initialstate: NotificationState = {
  Notifications: [],
};

export const NotificationStore = signalStore(
  { providedIn: 'root' },
  withState(initialstate),
  withMethods((store) => ({
    addLoading(id: string, message: string) {
      patchState(store, (state) => ({
        Notifications: [
          ...state.Notifications,
          { message, type: 'Loading', id },
        ],
      }));
    },
    addSuccess(id: string, message: string) {
      patchState(store, (state) => ({
        Notifications: message
          ? [
              ...state.Notifications.filter((n) => n.id !== id),
              { id: v4(), type: 'Info', message },
            ]
          : state.Notifications.filter((n) => n.id !== id),
      }));
    },
    addError(id: string, message: string) {
      patchState(store, (state) => ({
        Notifications: [
          ...state.Notifications.filter((n) => n.id !== id),
          { id: v4(), type: 'Error', message },
        ],
      }));
    },

    removeNotification(id: string) {
      patchState(store, (state) => ({
        Notifications: [...state.Notifications.filter((n) => n.id !== id)],
      }));
    },
  })),
);
