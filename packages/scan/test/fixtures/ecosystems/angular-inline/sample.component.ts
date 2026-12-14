import { Component } from '@angular/core';

@Component({
  selector: 'app-sample',
  template: `
    <section>
      <div (click)="go()">Open</div>
      <div (click)="go()" (keydown.enter)="go()" tabindex="0">Press</div>
      <button *ngIf="open" mat-raised-button (click)="save()">Save</button>
      <ng-container *ngFor="let n of numbers"><li>{{ n }}</li></ng-container>
      <input matInput [(ngModel)]="name" [attr.aria-label]="label" />
      <input type="text" />
    </section>
  `,
})
export class SampleComponent {
  open = true;
  label = 'Name';
  go(): void {}
}
