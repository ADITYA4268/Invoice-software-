import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();
  const activeOrg = authService.activeOrganization();

  let authReq = req;
  if (token && !req.url.includes('/public/')) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    if (activeOrg?.id) {
      headers['X-Organization-Id'] = String(activeOrg.id);
    }
    authReq = req.clone({ setHeaders: headers });
  }

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.includes('/auth/login') && !req.url.includes('/public/')) {
        authService.logout();
      }
      return throwError(() => error);
    })
  );
};
