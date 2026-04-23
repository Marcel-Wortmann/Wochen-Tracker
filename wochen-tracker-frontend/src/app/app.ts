import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './header/header';
import { NotificationComponent } from './notification/notification';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, NotificationComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('wochen-tracker-frontend');
}
