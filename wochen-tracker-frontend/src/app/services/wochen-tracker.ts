import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { FormInterface } from '@shared/interfaces/Form.interface';
import { map } from 'rxjs';
import { environment } from '../../environment/environment';

@Injectable({
  providedIn: 'root',
})
export class WochenTracker {
  private http = inject(HttpClient);

  saveForm(formData: FormInterface) {
    return this.http.post<FormInterface>(
      `${environment.apiURL}/api/wochen-tracker`,
      formData,
    );
  }

  getWeek(formData: { weekSelector: string }) {
    const params = new HttpParams().set('weekSelector', formData.weekSelector);
    return this.http
      .get<FormInterface>(`${environment.apiURL}/api/wochen-tracker/week`, {
        params,
      })
      .pipe(
        map((i) => {
          console.log(i);
          return i;
        }),
      );
  }

  getHistorySince(formData: { since: Date }) {
    const params = new HttpParams().set('since', formData.since.toISOString());
    return this.http
      .get<
        FormInterface[]
      >(`${environment.apiURL}/api/wochen-tracker`, { params })
      .pipe(
        map((i) => {
          console.log(i);
          return i;
        }),
      );
  }
}
