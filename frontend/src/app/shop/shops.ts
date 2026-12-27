import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { OfferedService, Period, Profile, Shop } from './shop';

@Injectable({ providedIn: 'root' })
export class Shops {
  private readonly http = inject(HttpClient);

  search(text: string) {
    return this.http.get<Profile[]>('/api/shops', { params: { search: text } });
  }

  get(slug: string) {
    return this.http.get<Shop>(`/api/shops/${encodeURIComponent(slug)}`);
  }

  mine() {
    return this.http.get<Shop>('/api/my/shop');
  }

  saveProfile(profile: Profile) {
    return this.http.put<Shop>('/api/my/shop', profile);
  }

  saveHours(hours: Period[]) {
    return this.http.put<Shop>('/api/my/shop/hours', hours);
  }

  addService(service: Omit<OfferedService, 'id'>) {
    return this.http.post<Shop>('/api/my/shop/services', service);
  }

  removeService(id: string) {
    return this.http.delete<Shop>(`/api/my/shop/services/${id}`);
  }
}
