import { Component, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSelectModule } from '@angular/material/select';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ReportService, DonorNotPaidModel } from '../../../core/services/report.service';
import { EventGroupService } from '../../../core/services/event-group.service';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-donor-not-paid',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCheckboxModule,
    MatSelectModule,
    MatTableModule,
    MatSortModule,
    MatIconModule,
    MatCardModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './donor-not-paid.component.html',
  styleUrls: ['./donor-not-paid.component.css']
})
export class DonorNotPaidComponent {
  // Filter: "Last paid in year" = donors whose last contribution was for an event in that
  // year, nothing for any later event. The list runs from the first event year up to the
  // latest event year that has already started (a new calendar year whose events have not
  // begun yet is not offered). "All years" = every donor who has contributed.
  baseYear = new Date().getFullYear();
  yearOptions: number[] = this.buildYears(this.baseYear - 8, this.baseYear);
  lastPaidYearSel: number = 0;   // All years by default
  includeNeverPaid = false;
  parishOnly = false;
  minTotalPaid: number | null = null;
  minReceipts: number | null = null;

  // Filters used for the report currently on screen (shown in the header and exports)
  appliedParishOnly = false;
  appliedMinTotalPaid: number | null = null;
  appliedMinReceipts: number | null = null;
  appliedLastPaidYear = 0;
  appliedIncludeNeverPaid = false;

  isLoading = false;
  hasRun = false;

  dataSource = new MatTableDataSource<DonorNotPaidModel>([]);
  displayedColumns = ['expand', 'donorName', 'city', 'firstEventYear', 'lastEventYear', 'lastEventNames', 'yearsSinceLastPaid', 'receiptCount', 'totalContribution'];
  
  expanded = new Set<number>();

  @ViewChild(MatSort) set sort(sort: MatSort) {
    if (sort) this.dataSource.sort = sort;
  }

  constructor(private reportService: ReportService, private eventGroupService: EventGroupService, private snackBar: MatSnackBar) {
    this.loadBaseYear();
    this.dataSource.filterPredicate = (d, filter) =>
      [d.donorName, d.mobileNumber, d.email, d.city]
        .some(v => (v || '').toLowerCase().includes(filter));
    // Open with All years already loaded
    this.viewReport();
  }

  private loadBaseYear(): void {
    this.eventGroupService.getEventGroups().subscribe({
      next: groups => {
        const today = this.formatDate(new Date());
        const single = (groups || [])
          .filter(g => g.startDate && (!g.endDate || g.endDate.substring(0, 4) === g.startDate.substring(0, 4)));
        const started = single
          .filter(g => g.startDate.substring(0, 10) <= today)
          .map(g => +g.startDate.substring(0, 4));
        if (!started.length) return;
        this.baseYear = Math.min(Math.max(...started), new Date().getFullYear());
        const first = Math.min(...single.map(g => +g.startDate.substring(0, 4)));
        this.yearOptions = this.buildYears(first, this.baseYear);
      },
      error: () => { /* keep the calendar year */ }
    });
  }

  // Newest first, e.g. [2025, 2024, ... 2018]
  private buildYears(from: number, to: number): number[] {
    const list: number[] = [];
    for (let y = to; y >= from; y--) list.push(y);
    return list;
  }

  // Year of the report currently on screen (0 = All years)
  get lastPaidYear(): number {
    return this.appliedLastPaidYear;
  }

  /** The dropdown's "All" option */
  readonly ALL = 0;

  get isAll(): boolean {
    return this.appliedLastPaidYear === this.ALL;
  }

  /** Report description, e.g. "Last paid in 2024: ..." or "All years: ..." */
  get criteriaLabel(): string {
    return this.isAll
      ? `All years: every donor who has contributed, with the year of their last contribution`
      : `Last paid in ${this.lastPaidYear}: last contributed to a ${this.lastPaidYear} event, nothing for events from ${this.lastPaidYear + 1} onwards`;
  }

  /** Extra filters on screen, e.g. "parish members only · total paid more than ₹10,000" */
  get extraFiltersText(): string {
    const parts: string[] = [];
    if (this.appliedParishOnly) parts.push('parish members only');
    if (this.appliedMinTotalPaid != null) parts.push(`total paid more than ₹${this.appliedMinTotalPaid.toLocaleString('en-IN')}`);
    if (this.appliedMinReceipts != null) parts.push(`more than ${this.appliedMinReceipts} receipt${this.appliedMinReceipts === 1 ? '' : 's'}`);
    return parts.join(' · ');
  }

  /** Empty box = no filter; otherwise a number of 0 or more (whole number for receipts). */
  private numberOrNull(v: unknown, whole: boolean): number | null | undefined {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!isFinite(n) || n < 0 || (whole && !Number.isInteger(n))) return undefined;
    return n;
  }

  private get fileTag(): string {
    return this.isAll ? 'All' : String(this.lastPaidYear);
  }

  get donorCount(): number {
    return this.dataSource.filteredData.length;
  }

  get grandTotal(): number {
    return this.dataSource.filteredData.reduce((s, d) => s + (d.totalContribution || 0), 0);
  }

  get allExpanded(): boolean {
    const rows = this.dataSource.filteredData;
    return rows.length > 0 && rows.every(d => this.expanded.has(d.donorId));
  }

  viewReport(): void {
    if (this.lastPaidYearSel == null) {
      this.snackBar.open('Select the year last paid in', 'Close', { duration: 3000 });
      return;
    }
    const minTotalPaid = this.numberOrNull(this.minTotalPaid, false);
    const minReceipts = this.numberOrNull(this.minReceipts, true);
    if (minTotalPaid === undefined) {
      this.snackBar.open('Enter a valid amount (0 or more)', 'Close', { duration: 3000 });
      return;
    }
    if (minReceipts === undefined) {
      this.snackBar.open('Enter a whole number of receipts (0 or more)', 'Close', { duration: 3000 });
      return;
    }
    // Parish / amount / receipt filters apply only to All years (shown only then)
    const allSelected = this.lastPaidYearSel === this.ALL;
    const parishOnly = allSelected && this.parishOnly;
    const minTotal = allSelected ? minTotalPaid : null;
    const minRcpts = allSelected ? minReceipts : null;
    this.isLoading = true;
    this.expanded.clear();

    this.reportService.getDonorNotPaid(this.lastPaidYearSel, this.formatDate(new Date()), this.includeNeverPaid, { parishOnly, minTotalPaid: minTotal, minReceipts: minRcpts }).subscribe({
      next: data => {
        this.dataSource.data = data || [];
        this.appliedLastPaidYear = this.lastPaidYearSel;
        this.appliedParishOnly = parishOnly;
        this.appliedMinTotalPaid = minTotal;
        this.appliedMinReceipts = minRcpts;
        this.appliedIncludeNeverPaid = this.includeNeverPaid;
        this.hasRun = true;
        this.isLoading = false;
      },
      error: err => {
        this.isLoading = false;
        this.snackBar.open(err.error?.message || 'Failed to load report', 'Close', { duration: 3000 });
      }
    });
  }

  /** Back to the default: All years, no filters, report reloaded. */
  clearFilters(): void {
    this.lastPaidYearSel = this.ALL;
    this.includeNeverPaid = false;
    this.parishOnly = false;
    this.minTotalPaid = null;
    this.minReceipts = null;
    this.dataSource.filter = '';
    this.viewReport();
  }

  applySearch(event: Event): void {
    this.dataSource.filter = (event.target as HTMLInputElement).value.trim().toLowerCase();
  }

  toggle(donor: DonorNotPaidModel): void {
    if (this.expanded.has(donor.donorId)) {
      this.expanded.delete(donor.donorId);
    } else {
      this.expanded.add(donor.donorId);
    }
  }

  toggleAll(): void {
    if (this.allExpanded) {
      this.expanded.clear();
    } else {
      this.dataSource.filteredData.forEach(d => this.expanded.add(d.donorId));
    }
  }

  // ---------- Export ----------

  private get rowsForExport(): DonorNotPaidModel[] {
    // Respect the current search and sort
    return this.dataSource.sortData(this.dataSource.filteredData.slice(), this.dataSource.sort!);
  }

  private get criteriaText(): string {
    let text = `${this.criteriaLabel} (year from event group start date)`;
    if (this.extraFiltersText) text += `; ${this.extraFiltersText}`;
    if (this.appliedIncludeNeverPaid) text += ', including donors who never paid';
    return text;
  }

  exportExcel(): void {
    const rows = this.rowsForExport;
    if (!rows.length) return;

    const summary: any[][] = [
      ['NIRANTHAR UDYAVAR'],
      ['DONORS NOT PAID'],
      [this.criteriaText],
      [],
      ['Donor', 'Mobile', 'Email', 'City', 'First Event Year', 'Last Event Year', 'Last Event', 'Years Since', 'Receipts', 'Total Contribution']
    ];
    rows.forEach(d => summary.push([
      d.donorName, d.mobileNumber || '', d.email || '', d.city || '',
      d.firstEventYear ?? '', d.lastEventYear ?? '', d.lastEventNames || '',
      d.yearsSinceLastPaid ?? '', d.receiptCount, d.totalContribution
    ]));
    summary.push([]);
    summary.push(['Total', '', '', '', '', '', '', '', rows.reduce((s, d) => s + d.receiptCount, 0), this.sum(rows.map(d => d.totalContribution))]);

    const details: any[][] = [
      ['Donor', 'Event Year', 'Event Group', 'Start Date', 'End Date', 'Amount']
    ];
    rows.forEach(d => d.receipts.forEach(r => details.push([
      d.donorName, r.eventYear, r.eventGroupName || '', this.displayDate(r.eventStartDate), this.displayDate(r.eventEndDate), r.amount
    ])));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Donors');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(details), 'Receipts');
    XLSX.writeFile(wb, `Donors_Last_Paid_${this.fileTag}.xlsx`);
  }

  exportPDF(): void {
    const rows = this.rowsForExport;
    if (!rows.length) return;

    const doc = new jsPDF('l', 'mm', 'a4');
    doc.setFontSize(16);
    doc.text('NIRANTHAR UDYAVAR', 14, 15);
    doc.setFontSize(12);
    doc.text('DONORS NOT PAID', 14, 22);
    doc.setFontSize(10);
    doc.text(this.criteriaText, 14, 28);

    const body: any[] = [];
    rows.forEach(d => {
      body.push([
        { content: d.donorName, styles: { fontStyle: 'bold' } },
        d.mobileNumber || '', d.city || '',
        d.firstEventYear ?? '', d.lastEventYear ?? '', d.lastEventNames || '',
        d.yearsSinceLastPaid ?? '', d.receiptCount,
        { content: this.formatCurrency(d.totalContribution), styles: { fontStyle: 'bold', halign: 'right' } }
      ]);
      if (this.expanded.has(d.donorId)) {
        d.receipts.forEach(r => body.push([
          { content: `    ${r.eventYear}  ·  ${r.eventGroupName || '(No event)'}  ·  ${this.displayDate(r.eventStartDate)} to ${this.displayDate(r.eventEndDate)}`, colSpan: 8, styles: { textColor: 90, fontSize: 8 } },
          { content: this.formatCurrency(r.amount), styles: { textColor: 90, fontSize: 8, halign: 'right' } }
        ]));
      }
    });

    autoTable(doc, {
      startY: 34,
      head: [['Donor', 'Mobile', 'City', 'First Event Yr', 'Last Event Yr', 'Last Event', 'Years Since', 'Receipts', 'Total Contribution']],
      body,
      foot: [['Total', '', '', '', '', '', '', rows.reduce((s, d) => s + d.receiptCount, 0), this.formatCurrency(this.sum(rows.map(d => d.totalContribution)))]],
      theme: 'grid',
      styles: { fontSize: 9 },
      columnStyles: { 3: { halign: 'center' }, 4: { halign: 'center' }, 6: { halign: 'center' }, 7: { halign: 'center' }, 8: { halign: 'right' } },
      footStyles: { halign: 'right' }
    });

    doc.save(`Donors_Last_Paid_${this.fileTag}.pdf`);
  }

  printReport(): void {
    window.print();
  }

  // ---------- Helpers ----------

  private sum(values: number[]): number {
    return values.reduce((s, v) => s + (v || 0), 0);
  }

  private formatDate(date: Date | string | null | undefined): string {
    if (!date) return '';
    const d = new Date(date);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  private displayDate(date: Date | string | null | undefined): string {
    if (!date) return '';
    return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  }

  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount || 0);
  }
}
