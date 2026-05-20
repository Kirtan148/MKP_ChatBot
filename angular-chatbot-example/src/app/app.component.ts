import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { ThemeService } from './services/theme.service';
import { ThemeToggleComponent } from './components/theme-toggle/theme-toggle.component';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatToolbarModule,
    MatSidenavModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    ThemeToggleComponent
  ],
  template: `
    <mat-sidenav-container class="app-container">
      <mat-sidenav mode="side" opened class="sidebar">
        <div class="sidebar-content">
          <div class="sidebar-header">
            <span class="app-logo">Chatbot</span>
          </div>
          
          <button mat-raised-button class="new-chat-btn" color="primary">
            <mat-icon>add</mat-icon>
            New Chat
          </button>

          <div class="conversations-list">
            <div class="conversation-item active">
              <mat-icon class="conv-icon">chat_bubble</mat-icon>
              <span class="conv-title">Welcome Chat</span>
            </div>
            <div class="conversation-item">
              <mat-icon class="conv-icon">chat_bubble_outline</mat-icon>
              <span class="conv-title">Previous Chat 1</span>
            </div>
            <div class="conversation-item">
              <mat-icon class="conv-icon">chat_bubble_outline</mat-icon>
              <span class="conv-title">Previous Chat 2</span>
            </div>
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="main-content">
        <mat-toolbar color="primary" class="app-toolbar">
          <button mat-icon-button class="menu-btn">
            <mat-icon>menu</mat-icon>
          </button>
          <span class="toolbar-title">Chat</span>
          <span class="spacer"></span>
          <app-theme-toggle></app-theme-toggle>
        </mat-toolbar>

        <div class="chat-container">
          <div class="messages-list">
            <div *ngFor="let message of messages" 
                 class="message-item"
                 [ngClass]="message.role">
              <div class="message-avatar">
                <mat-icon *ngIf="message.role === 'assistant'">smart_toy</mat-icon>
                <mat-icon *ngIf="message.role === 'user'">person</mat-icon>
              </div>
              <div class="message-content">
                <div class="message-text">{{ message.content }}</div>
                <div class="message-time">{{ message.timestamp | date:'shortTime' }}</div>
              </div>
            </div>
          </div>

          <div class="input-area">
            <div class="input-wrapper">
              <textarea 
                class="chat-input"
                [(ngModel)]="inputText"
                placeholder="Ask anything..."
                rows="1"
                (keydown.enter)="handleEnter($event)"
              ></textarea>
              <button 
                mat-fab 
                color="primary"
                class="send-btn"
                (click)="sendMessage()"
                [disabled]="!inputText.trim()"
              >
                <mat-icon>send</mat-icon>
              </button>
            </div>
          </div>
        </div>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .app-container {
      height: 100vh;
      background-color: var(--bg-primary);
    }

    .sidebar {
      width: 260px;
      background-color: var(--bg-secondary);
      border: none;
    }

    .sidebar-content {
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: 16px;
    }

    .sidebar-header {
      margin-bottom: 16px;
    }

    .app-logo {
      font-size: 20px;
      font-weight: 700;
      color: var(--text-primary);
    }

    .new-chat-btn {
      width: 100%;
      margin-bottom: 20px;
      justify-content: flex-start;
      padding: 12px 16px;
      border-radius: 12px;
    }

    .conversations-list {
      flex: 1;
      overflow-y: auto;
    }

    .conversation-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 10px;
      cursor: pointer;
      margin-bottom: 4px;
      transition: all 0.2s ease;
    }

    .conversation-item:hover {
      background-color: var(--bg-tertiary);
    }

    .conversation-item.active {
      background-color: var(--bg-tertiary);
    }

    .conv-icon {
      color: var(--text-secondary);
      font-size: 20px;
    }

    .conv-title {
      color: var(--text-primary);
      font-size: 14px;
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .main-content {
      display: flex;
      flex-direction: column;
      height: 100vh;
    }

    .app-toolbar {
      box-shadow: none;
      border-bottom: 1px solid var(--border-color);
    }

    .menu-btn {
      margin-right: 16px;
    }

    .toolbar-title {
      font-size: 16px;
      font-weight: 600;
    }

    .spacer {
      flex: 1;
    }

    .chat-container {
      flex: 1;
      display: flex;
      flex-direction: column;
      background-color: var(--bg-primary);
    }

    .messages-list {
      flex: 1;
      overflow-y: auto;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 24px;
      max-width: 900px;
      margin: 0 auto;
      width: 100%;
    }

    .message-item {
      display: flex;
      gap: 16px;
      width: 100%;
    }

    .message-avatar {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      background-color: var(--bg-tertiary);
    }

    .message-avatar mat-icon {
      font-size: 20px;
      color: var(--text-primary);
    }

    .message-content {
      flex: 1;
    }

    .message-text {
      font-size: 15px;
      line-height: 1.6;
      color: var(--text-primary);
      margin-bottom: 4px;
    }

    .message-time {
      font-size: 12px;
      color: var(--text-muted);
    }

    .input-area {
      padding: 20px 24px 24px;
      border-top: 1px solid var(--border-color);
      background-color: var(--bg-primary);
    }

    .input-wrapper {
      max-width: 900px;
      margin: 0 auto;
      display: flex;
      gap: 12px;
      align-items: flex-end;
      background-color: var(--input-bg);
      border: 1px solid var(--input-border);
      border-radius: 16px;
      padding: 12px 16px;
    }

    .chat-input {
      flex: 1;
      background: transparent;
      border: none;
      outline: none;
      color: var(--text-primary);
      font-size: 15px;
      resize: none;
      font-family: inherit;
      line-height: 1.5;
      max-height: 200px;
    }

    .chat-input::placeholder {
      color: var(--text-muted);
    }

    .send-btn {
      width: 40px;
      height: 40px;
      flex-shrink: 0;
    }
  `]
})
export class AppComponent {
  public inputText = '';
  public messages: Message[] = [
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! How can I help you today?',
      timestamp: new Date(Date.now() - 3600000)
    },
    {
      id: '2',
      role: 'user',
      content: 'Tell me about Angular Material theming.',
      timestamp: new Date(Date.now() - 3500000)
    },
    {
      id: '3',
      role: 'assistant',
      content: 'Angular Material provides a powerful theming system that allows you to customize the look and feel of your application. You can define light and dark themes, use custom color palettes, and switch themes at runtime!',
      timestamp: new Date(Date.now() - 3400000)
    },
  ];

  constructor(public readonly themeService: ThemeService) {}

  public sendMessage(): void {
    if (!this.inputText.trim()) return;

    this.messages.push({
      id: Date.now().toString(),
      role: 'user',
      content: this.inputText.trim(),
      timestamp: new Date()
    });

    this.inputText = '';

    setTimeout(() => {
      this.messages.push({
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'This is a sample response. In a real application, this would be generated by an AI service.',
        timestamp: new Date()
      });
    }, 1000);
  }

  public handleEnter(event: KeyboardEvent): void {
    if (!event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }
}
