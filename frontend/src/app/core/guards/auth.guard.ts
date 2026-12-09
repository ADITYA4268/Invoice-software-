import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
  return false;
};

export function roleGuard(allowedRoles: Array<'ADMIN' | 'SALES' | 'ACCOUNTS'>): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const role = authService.currentUser()?.role as 'ADMIN' | 'SALES' | 'ACCOUNTS' | undefined;
    if (role && allowedRoles.includes(role)) {
      return true;
    }
    router.navigate(['/quotations']);
    return false;
  };
}
