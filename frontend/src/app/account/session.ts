import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);

  isOpen() {
    return this.http.get('/api/session').pipe(map(() => true));
  }

  signIn(email: string, password: string) {
    return this.http.post('/api/session', { email, password });
  }

  register(email: string, password: string, website: string) {
    return this.http.post('/api/owners', { email, password, website });
  }

  signOut() {
    return this.http.delete('/api/session');
  }
}

export const ownerOnly: CanActivateFn = () => {
  const signIn = inject(Router).createUrlTree(['/sign-in']);
  return inject(Session).isOpen().pipe(catchError(() => of(signIn)));
};
