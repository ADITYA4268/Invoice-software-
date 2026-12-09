import { Injectable, signal, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { Organization, User } from '../models';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);

  private tokenSignal = signal<string | null>(this.getStoredToken());
  private currentUserSignal = signal<User | null>(this.getStoredUser());
  private activeOrgSignal = signal<Organization | null>(this.getStoredOrg());
  private organizationsSignal = signal<Organization[]>(this.getStoredOrgs());

  token = computed(() => this.tokenSignal());
  currentUser = computed(() => this.currentUserSignal());
  activeOrganization = computed(() => this.activeOrgSignal());
  organizations = computed(() => this.organizationsSignal());
  isAuthenticated = computed(() => !!this.tokenSignal());
  isAdmin = computed(() => this.currentUserSignal()?.role === 'ADMIN');
  isSales = computed(() => this.currentUserSignal()?.role === 'SALES');
  isAccounts = computed(() => this.currentUserSignal()?.role === 'ACCOUNTS');

  private getStoredToken(): string | null {
    return localStorage.getItem('sedna_token');
  }

  private getStoredUser(): User | null {
    const raw = localStorage.getItem('sedna_user');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private getStoredOrg(): Organization | null {
    const raw = localStorage.getItem('sedna_org');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private getStoredOrgs(): Organization[] {
    const raw = localStorage.getItem('sedna_orgs');
    try {
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  login(credentials: { email: string; password: string }): Observable<any> {
    return this.api.post<any>('/auth/login', credentials).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.setSession(
            res.data.token,
            res.data.user,
            res.data.organization,
            res.data.organizations
          );
        }
      })
    );
  }

  loadOrganizations(): void {
    if (!this.tokenSignal()) return;
    this.api.get<any>('/organizations').subscribe({
      next: (res) => {
        if (res.success && Array.isArray(res.data)) {
          this.organizationsSignal.set(res.data);
          localStorage.setItem('sedna_orgs', JSON.stringify(res.data));
          const active =
            res.data.find((o: Organization) => o.id === res.activeOrganizationId) ||
            res.data[0] ||
            null;
          if (active) {
            this.activeOrgSignal.set(active);
            localStorage.setItem('sedna_org', JSON.stringify(active));
          }
        }
      },
      error: () => {},
    });
  }

  switchOrganization(orgId: number): Observable<any> {
    return this.api.post<any>('/organizations/switch', { organizationId: orgId }).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.tokenSignal.set(res.data.token);
          localStorage.setItem('sedna_token', res.data.token);

          if (res.data.organization) {
            this.activeOrgSignal.set(res.data.organization);
            localStorage.setItem('sedna_org', JSON.stringify(res.data.organization));
          }

          const user = this.currentUserSignal();
          if (user && res.data.organization) {
            const updatedUser = {
              ...user,
              organizationId: res.data.organization.id,
              role: res.data.organization.role || user.role,
            };
            this.currentUserSignal.set(updatedUser);
            localStorage.setItem('sedna_user', JSON.stringify(updatedUser));
          }
        }
      })
    );
  }

  setSession(
    token: string,
    user: User,
    organization?: Organization,
    organizations?: Organization[]
  ) {
    this.tokenSignal.set(token);
    this.currentUserSignal.set(user);
    localStorage.setItem('sedna_token', token);
    localStorage.setItem('sedna_user', JSON.stringify(user));

    if (organization) {
      this.activeOrgSignal.set(organization);
      localStorage.setItem('sedna_org', JSON.stringify(organization));
    }
    if (organizations) {
      this.organizationsSignal.set(organizations);
      localStorage.setItem('sedna_orgs', JSON.stringify(organizations));
    }
  }

  logout() {
    this.tokenSignal.set(null);
    this.currentUserSignal.set(null);
    this.activeOrgSignal.set(null);
    this.organizationsSignal.set([]);
    localStorage.removeItem('sedna_token');
    localStorage.removeItem('sedna_user');
    localStorage.removeItem('sedna_org');
    localStorage.removeItem('sedna_orgs');
    this.router.navigate(['/login']);
  }
}
