import { Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, inject } from '@angular/core';

export interface DropdownOption { value: string; label: string; }

let nextId = 0;

/**
 * A styled single-select dropdown (the browser's own <select> list cannot be styled).
 * Keyboard: Enter/Space/Arrow keys open; Arrow keys move; Enter selects; Escape closes; typing a letter jumps.
 * Put an icon in the trigger with <svg class="ico"> as content.
 */
@Component({
  selector: 'app-dropdown',
  standalone: true,
  template: `
    <button #trigger type="button" class="trigger" [class.open]="open" (click)="toggle()" (keydown)="onKey($event)"
            aria-haspopup="listbox" [attr.aria-expanded]="open" [attr.aria-label]="ariaLabel + ': ' + selectedLabel"
            [attr.aria-controls]="listId">
      <ng-content select=".ico" />
      <span class="label">{{ selectedLabel }}</span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
    </button>
    @if (open) {
      <ul class="panel" role="listbox" [id]="listId" [attr.aria-label]="ariaLabel" [attr.aria-activedescendant]="listId + '-' + active">
        @for (o of options; track o.value; let i = $index) {
          <li role="option" [id]="listId + '-' + i" [attr.aria-selected]="o.value === value"
              [class.selected]="o.value === value" [class.active]="i === active"
              (mouseenter)="active = i" (mousedown)="$event.preventDefault()" (click)="choose(o)">
            <span>{{ o.label }}</span>
            @if (o.value === value) {
              <svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: [`
    :host { position: relative; display: flex; flex: 1; min-width: 0; align-self: stretch; }
    .trigger { all: unset; box-sizing: border-box; flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; cursor: pointer;
               font: inherit; font-size: 16px; font-weight: 600; color: var(--ink); }
    .trigger:focus-visible .label { text-decoration: underline; text-underline-offset: 4px; }
    .label { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .chev { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--ink); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; transition: transform .2s; }
    .open .chev { transform: rotate(180deg); }
    .panel { position: absolute; z-index: 30; top: calc(100% + 10px); right: -8px; min-width: calc(100% + 16px); width: max-content; max-height: min(460px, 60vh); overflow-y: auto;
             margin: 0; padding: 6px; list-style: none; background: #fff; border-radius: 18px; border: 1px solid #f1e8d8;
             box-shadow: 0 22px 50px rgba(30,27,46,.16), 0 4px 12px rgba(30,27,46,.06); animation: pop .16s ease-out; }
    @keyframes pop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: none; } }
    li { display: flex; align-items: center; justify-content: space-between; gap: 18px; min-width: 170px; padding: 10px 14px; border-radius: 12px;
         font-size: 15px; font-weight: 600; color: var(--ink); cursor: pointer; }
    li.active { background: #f8f4ec; }
    li.selected { background: #fff3cf; font-weight: 800; }
    li.selected.active { background: #ffe9a8; }
    .tick { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--ink); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } .chev { transition: none; } }
  `]
})
export class DropdownComponent {
  @Input({ required: true }) options: DropdownOption[] = [];
  @Input() value = '';
  @Input() ariaLabel = '';
  @Output() valueChange = new EventEmitter<string>();
  @ViewChild('trigger') trigger!: ElementRef<HTMLButtonElement>;

  private host = inject(ElementRef<HTMLElement>);
  listId = `dd-${++nextId}`;
  open = false;
  active = 0;

  get selectedLabel() { return this.options.find(o => o.value === this.value)?.label ?? this.options[0]?.label ?? ''; }

  toggle() { this.open ? this.close() : this.show(); }

  show() {
    this.active = Math.max(0, this.options.findIndex(o => o.value === this.value));
    this.open = true;
  }

  close(focus = false) {
    this.open = false;
    if (focus) this.trigger.nativeElement.focus();
  }

  choose(o: DropdownOption) {
    if (o.value !== this.value) { this.value = o.value; this.valueChange.emit(o.value); }
    this.close(true);
  }

  onKey(e: KeyboardEvent) {
    const n = this.options.length;
    if (!this.open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); this.show(); }
      return;
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); this.active = (this.active + 1) % n; break;
      case 'ArrowUp': e.preventDefault(); this.active = (this.active - 1 + n) % n; break;
      case 'Home': e.preventDefault(); this.active = 0; break;
      case 'End': e.preventDefault(); this.active = n - 1; break;
      case 'Enter': case ' ': e.preventDefault(); if (this.options[this.active]) this.choose(this.options[this.active]); break;
      case 'Escape': e.preventDefault(); this.close(true); break;
      case 'Tab': this.close(); break;
      default:
        if (e.key.length === 1) {
          const k = e.key.toLowerCase();
          const i = this.options.findIndex((o, idx) => idx > this.active && o.label.toLowerCase().startsWith(k));
          const j = i >= 0 ? i : this.options.findIndex(o => o.label.toLowerCase().startsWith(k));
          if (j >= 0) this.active = j;
        }
    }
    if (this.open) queueMicrotask(() => document.getElementById(`${this.listId}-${this.active}`)?.scrollIntoView({ block: 'nearest' }));
  }

  @HostListener('document:mousedown', ['$event'])
  onOutside(e: MouseEvent) { if (this.open && !this.host.nativeElement.contains(e.target as Node)) this.close(); }
}
