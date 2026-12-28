import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { LocalDate, LocalTime, shortTime } from '../shared/time';

export interface Confirmation {
  id: string;
  shop: string;
  service: string;
  startsAt: string;
  endsAt: string;
  cancelCode: string;
}

@Injectable({ providedIn: 'root' })
export class Appointments {
  private readonly http = inject(HttpClient);

  freeTimes(slug: string, serviceId: string, date: LocalDate) {
    return this.http.get<string[]>(`/api/shops/${encodeURIComponent(slug)}/free-times`, { params: { serviceId, date } })
      .pipe(map((times) => times.map(shortTime)));
  }

  book(slug: string, serviceId: string, date: LocalDate, time: LocalTime, customerName: string, customerPhone: string, website: string) {
    return this.http.post<Confirmation>(`/api/shops/${encodeURIComponent(slug)}/appointments`,
      { serviceId, startsAt: `${date}T${time}:00`, customerName, customerPhone, website });
  }

  cancel(id: string, code: string) {
    return this.http.post(`/api/appointments/${encodeURIComponent(id)}/cancellation`, { code });
  }
}
