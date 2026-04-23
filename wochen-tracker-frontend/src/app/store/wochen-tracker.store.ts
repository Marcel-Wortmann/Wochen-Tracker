import { inject } from '@angular/core';
import { tapResponse } from '@ngrx/operators';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { FormInterface } from '@shared/interfaces/Form.interface';
import { pipe, switchMap, tap } from 'rxjs';
import { WochenTracker } from '../services/wochen-tracker';
import { NotificationStore } from './notification.store';

export type WochenTrackerStateInterface = {
  History: FormInterface[];
  historyForWeek: FormInterface | null;
};

const initialstate: WochenTrackerStateInterface = {
  History: [],
  historyForWeek: null,
};

export const WochenTrackerStore = signalStore(
  { providedIn: 'root' },
  withState(initialstate),
  withMethods(
    (
      store,
      notificationStore = inject(NotificationStore),
      wochenTracker = inject(WochenTracker),
    ) => ({
      saveForm: rxMethod<FormInterface>(
        pipe(
          tap(() => notificationStore.addLoading('saveForm', 'Speichern...')),
          switchMap((formData: FormInterface) =>
            wochenTracker.saveForm(formData).pipe(
              tapResponse({
                next: (history: FormInterface) => {
                  patchState(store, { History: [...store.History(), history] });
                  notificationStore.removeNotification('saveForm');
                },
                error: (error) => {
                  console.error(error);
                  notificationStore.addError(
                    'saveForm',
                    'Fehler beim speichern der Woche',
                  );
                },
              }),
            ),
          ),
        ),
      ),

      getWeek: rxMethod<{ weekSelector: string }>(
        pipe(
          tap(() => {
            notificationStore.addLoading('getWeek', 'Lade Woche...');
            patchState(store, { historyForWeek: null });
          }),
          switchMap((data) =>
            wochenTracker.getWeek(data).pipe(
              tapResponse({
                next: (history: FormInterface) => {
                  patchState(store, { historyForWeek: history });
                  notificationStore.removeNotification('getWeek');
                },
                error: (error) => {
                  console.error(error);
                  patchState(store, { historyForWeek: null });
                  notificationStore.addError(
                    'getWeek',
                    'Fehler beim Laden der Woche',
                  );
                },
              }),
            ),
          ),
        ),
      ),

      getHistorySince: rxMethod<{ since: Date }>(
        pipe(
          tap(() =>
            notificationStore.addLoading('getHistorySince', 'Lade Historie...'),
          ),
          switchMap((data) =>
            wochenTracker.getHistorySince(data).pipe(
              tapResponse({
                next: (history: FormInterface[]) => {
                  patchState(store, { History: history });
                  notificationStore.removeNotification('getHistorySince');
                },
                error: (error) => {
                  console.error(error);
                  notificationStore.addError(
                    'getHistorySince',
                    'Fehler beim Laden der Historie',
                  );
                },
              }),
            ),
          ),
        ),
      ),
    }),
  ),
);
