import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SednaLoginTransitionComponent } from './features/login/sedna-login-transition.component';
import { LoginTransitionService } from './core/services/login-transition.service';
import { SednaLogoutTransitionComponent } from './layout/sedna-logout-transition.component';
import { GlobalLoaderComponent } from './shared/components/global-loader.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SednaLoginTransitionComponent, SednaLogoutTransitionComponent, GlobalLoaderComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('frontend');
  protected readonly transition = inject(LoginTransitionService);
}
