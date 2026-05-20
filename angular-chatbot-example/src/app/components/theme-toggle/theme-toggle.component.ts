import { Component } from '@angular/core';
import { ThemeService } from '../../services/theme.service';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';

@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  imports: [MatIconButton, MatIcon, MatTooltip],
  template: `
    <button 
      mat-icon-button 
      (click)="themeService.toggleTheme()"
      [matTooltip]="themeService.getCurrentTheme() === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'"
    >
      <mat-icon>{{ themeService.getCurrentTheme() === 'light' ? 'dark_mode' : 'light_mode' }}</mat-icon>
    </button>
  `,
  styles: [`
    button {
      transition: transform 0.2s ease;
    }
    button:hover {
      transform: scale(1.1);
    }
  `]
})
export class ThemeToggleComponent {
  constructor(public readonly themeService: ThemeService) {}
}
