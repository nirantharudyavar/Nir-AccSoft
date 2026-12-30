import { Component, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ReportService, DonorNotPaidModel } from '../../../core/services/report.service';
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
  // Filters (calendar years: N years = last paid in currentYear - N)
  readonly currentYear = new Date().getFullYear();
  years = 2;
  includeNeverPaid = false;

  // Filters used for the report currently on screen (shown in the header and exports)
  appliedYears = 2;
  appliedIncludeNeverPaid = false;

  isLoading = false;
  hasRun = false;

  dataSource = new MatTableDataSource<DonorNotPaidModel>([]);
  displayedColumns = ['expand', 'donorName', 'mobileNumber', 'city', 'firstEventYear', 'lastEventYear', 'lastEventNames', 'yearsSinceLastPaid', 'receiptCount', 'totalContribution'];
  
  expanded = new Set<number>();

  @ViewChild(MatSort) set sort(sort: MatSort) {
    if (sort) this.dataSource.sort = sort;
  }

  constructor(private reportService: ReportService, private snackBar: MatSnackBar) {
    this.dataSource.filterPredicate = (d, filter) =>
      [d.donorName, d.mobileNumber, d.email, d.city]
        .some(v => (v || '').toLowerCase().includes(filter));
  }

  // Year being selected in the filter (live hint)
  get selectedLastPaidYear(): number | null {
    return this.years >= 1 && this.years <= 100 ? this.currentYear - this.years : null;
  }

  // Year of the report currently on screen
  get lastPaidYear(): number {
    return this.currentYear - this.appliedYears;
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
    if (!this.years || this.years < 1 || this.years > 100) {
      this.snackBar.open('Enter the number of years (1 to 100)', 'Close', { duration: 3000 });
      return;
    }
    this.isLoading = true;
    this.expanded.clear();

    this.reportService.getDonorNotPaid(this.years, this.formatDate(new Date()), this.includeNeverPaid).subscribe({
      next: data => {
        this.dataSource.data = data || [];
        this.appliedYears = this.years;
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

  clearFilters(): void {
    this.years = 2;
    this.includeNeverPaid = false;
    this.dataSource.data = [];
    this.dataSource.filter = '';
    this.expanded.clear();
    this.hasRun = false;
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
    let text = `Not paid for ${this.appliedYears} year(s): last contributed to a ${this.lastPaidYear} event, `
      + `nothing for events from ${this.lastPaidYear + 1} onwards (year from event group start date)`;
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
    XLSX.writeFile(wb, `Donors_Last_Paid_${this.lastPaidYear}.xlsx`);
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

    doc.save(`Donors_Last_Paid_${this.lastPaidYear}.pdf`);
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
