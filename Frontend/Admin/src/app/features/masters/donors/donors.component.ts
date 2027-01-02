import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import * as XLSX from 'xlsx';
import { DonorService, Donor, DonorSearchResult, DonorFilters } from '../../../core/services/donor.service';
import { FormsModule } from '@angular/forms';
import { PermissionService } from '../../../core/services/permission.service';
import { AuthService } from '../../../core/services/auth.service';
import { DonorDialogComponent, DonorDialogData } from './donor-dialog/donor-dialog.component';

@Component({
  selector: 'app-donors',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    MatCheckboxModule,
    FormsModule
  ],
  templateUrl: './donors.component.html',
  styleUrl: './donors.component.css'
})
export class DonorsComponent implements OnInit {
  private confirmDialog = inject(ConfirmDialogService);

  displayedColumns: string[] = ['donorName', 'mobileNumber', 'dPlace', 'dCity', 'dState', 'isUdyavarParish', 'receiptCount', 'totalPaid', 'isActive', 'actions'];
  dataSource: MatTableDataSource<DonorSearchResult> = new MatTableDataSource<DonorSearchResult>();
  private searchText = '';

  // Filters (applied in NU_sp_Donor_Search)
  filters: DonorFilters = { neverPaid: false, parishOnly: false, minTotalPaid: null, minReceipts: null };
  applied: DonorFilters = { ...this.filters };

  get filtersActive(): boolean {
    const f = this.applied;
    return f.neverPaid || f.parishOnly || f.minTotalPaid != null || f.minReceipts != null;
  }
  canAdd = false;
  canEdit = false;
  canDelete = false;
  isLoading = false;

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  // ---------- Excel export: columns the user can pick ----------
  private static readonly EXPORT_KEY = 'donors.exportColumns';
  readonly exportColumns: { key: string; label: string; value: (d: DonorSearchResult) => string | number }[] = [
    { key: 'donorName', label: 'Donor Name', value: d => d.donorName || '' },
    { key: 'mobileNumber', label: 'Mobile', value: d => d.mobileNumber || '' },
    { key: 'email', label: 'Email', value: d => d.email || '' },
    { key: 'dPlace', label: 'Place', value: d => d.dPlace || '' },
    { key: 'dAddr1', label: 'Address 1', value: d => d.dAddr1 || '' },
    { key: 'dAddr2', label: 'Address 2', value: d => d.dAddr2 || '' },
    { key: 'dAddr3', label: 'Address 3', value: d => d.dAddr3 || '' },
    { key: 'dCity', label: 'City', value: d => d.dCity || '' },
    { key: 'dState', label: 'State', value: d => d.dState || '' },
    { key: 'panNumber', label: 'PAN', value: d => d.panNumber || '' },
    { key: 'isUdyavarParish', label: 'Parish Member', value: d => d.isUdyavarParish ? 'Yes' : 'No' },
    { key: 'receiptCount', label: 'Receipts', value: d => d.receiptCount ?? 0 },
    { key: 'totalPaid', label: 'Total Paid', value: d => d.totalPaid ?? 0 },
    { key: 'lastReceiptDate', label: 'Last Receipt Date', value: d => d.lastReceiptDate ? new Date(d.lastReceiptDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-') : '' },
    { key: 'isActive', label: 'Status', value: d => d.isActive ? 'Active' : 'Inactive' },
    { key: 'remarks', label: 'Remarks', value: d => d.remarks || '' }
  ];
  selectedExport = new Set<string>(this.loadExportColumns());

  private loadExportColumns(): string[] {
    try {
      const saved = JSON.parse(localStorage.getItem(DonorsComponent.EXPORT_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) {
        // columns added after the choice was saved start ticked
        const seen: string[] = JSON.parse(localStorage.getItem(DonorsComponent.EXPORT_KEY + '.known') || '[]');
        const added = this.exportColumns.map(c => c.key).filter(k => seen.length && !seen.includes(k));
        return [...saved, ...added];
      }
    } catch { /* ignore */ }
    return this.exportColumns.map(c => c.key);
  }

  private saveExportColumns(): void {
    localStorage.setItem(DonorsComponent.EXPORT_KEY, JSON.stringify([...this.selectedExport]));
    localStorage.setItem(DonorsComponent.EXPORT_KEY + '.known', JSON.stringify(this.exportColumns.map(c => c.key)));
  }

  toggleExportColumn(key: string, checked: boolean): void {
    checked ? this.selectedExport.add(key) : this.selectedExport.delete(key);
    this.saveExportColumns();
  }

  get allExportSelected(): boolean {
    return this.selectedExport.size === this.exportColumns.length;
  }

  setAllExport(checked: boolean): void {
    this.selectedExport = new Set(checked ? this.exportColumns.map(c => c.key) : []);
    this.saveExportColumns();
  }

  /** Exports the donors matching the current search, with the chosen columns. */
  exportExcel(): void {
    const cols = this.exportColumns.filter(c => this.selectedExport.has(c.key));
    if (!cols.length) {
      this.snackBar.open('Select at least one column', 'Close', { duration: 3000 });
      return;
    }
    const rows = [...this.dataSource.filteredData]
      .sort((a, b) => (a.donorName || '').localeCompare(b.donorName || ''));
    const aoa = [cols.map(c => c.label), ...rows.map(d => cols.map(c => c.value(d)))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = cols.map(c => ({
      wch: Math.min(50, Math.max(c.label.length, ...rows.map(d => String(c.value(d)).length)) + 2)
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Donors');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    XLSX.writeFile(wb, `Donors_${stamp}.xlsx`);
    this.snackBar.open(`Exported ${rows.length} donor${rows.length === 1 ? '' : 's'}`, 'Close', { duration: 3000 });
  }

  constructor(
    private donorService: DonorService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private permissionService: PermissionService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadDonors();
    
    const user = this.authService.getCurrentUser();
    if (user?.roleId === 1) {
      this.canAdd = this.canEdit = this.canDelete = true;
    } else {
      this.permissionService.myPermissions$.subscribe(perms => {
        const routePerm = perms.find(p => p.menuRoute === '/masters/donors');
        if (routePerm) {
          this.canAdd = routePerm.canAdd;
          this.canEdit = routePerm.canEdit;
          this.canDelete = routePerm.canDelete;
        }
      });
    }
  }

  loadDonors(): void {
    this.isLoading = true;
    const f = { ...this.applied };
    this.donorService.searchDonors(f).subscribe({
      next: (data) => {
        this.dataSource = new MatTableDataSource(data);
        this.dataSource.paginator = this.paginator;
        
        // Custom filter for searching across multiple fields
        this.dataSource.filterPredicate = (data: DonorSearchResult, filter: string) => {
          const searchStr = (
            (data.donorName || '') + 
            (data.dPlace || '') + 
            (data.dCity || '') + 
            (data.mobileNumber || '')
          ).toLowerCase();
          return searchStr.indexOf(filter.toLowerCase()) !== -1;
        };
        this.dataSource.filter = this.searchText;
        
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error fetching donors', error);
        this.snackBar.open('Failed to load donors', 'Close', { duration: 3000 });
        this.isLoading = false;
      }
    });
  }

  /** Mobile card: "Place, City, State" without blanks or repeats. */
  placeText(d: Donor): string {
    const parts = [d.dPlace, d.dCity, d.dState].map(p => (p || '').trim()).filter(p => !!p);
    return parts.filter((p, i) => parts.findIndex(q => q.toLowerCase() === p.toLowerCase()) === i).join(', ');
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.searchText = filterValue.trim().toLowerCase();
    this.dataSource.filter = this.searchText;
  }

  /** Empty box = no filter; otherwise a whole number of 0 or more. */
  private numberOrNull(v: unknown, whole: boolean): number | null | undefined {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!isFinite(n) || n < 0 || (whole && !Number.isInteger(n))) return undefined;
    return n;
  }

  applyFilters(): void {
    const minTotalPaid = this.numberOrNull(this.filters.minTotalPaid, false);
    const minReceipts = this.numberOrNull(this.filters.minReceipts, true);
    if (minTotalPaid === undefined) {
      this.snackBar.open('Enter a valid amount (0 or more)', 'Close', { duration: 3000 });
      return;
    }
    if (minReceipts === undefined) {
      this.snackBar.open('Enter a whole number of receipts (0 or more)', 'Close', { duration: 3000 });
      return;
    }
    this.applied = { neverPaid: this.filters.neverPaid, parishOnly: this.filters.parishOnly, minTotalPaid, minReceipts };
    if (this.paginator) this.paginator.firstPage();
    this.loadDonors();
  }

  clearFilters(): void {
    this.filters = { neverPaid: false, parishOnly: false, minTotalPaid: null, minReceipts: null };
    this.applyFilters();
  }

  openAddDialog(): void {
    const dialogRef = this.dialog.open(DonorDialogComponent, {
      width: '500px',
      maxWidth: '95vw',
      data: { mode: 'add' } as DonorDialogData
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.donorService.createDonor(result).subscribe({
          next: () => {
            this.snackBar.open('Donor added successfully!', 'Close', { duration: 3000 });
            this.loadDonors();
          },
          error: (err) => {
            console.error('Error creating donor', err);
            const message = err.status === 409 ? err.error?.message : 'Failed to add donor';
            this.snackBar.open(message || 'Failed to add donor', 'Close', { duration: 4000 });
          }
        });
      }
    });
  }

  openEditDialog(donor: Donor): void {
    const dialogRef = this.dialog.open(DonorDialogComponent, {
      width: '500px',
      maxWidth: '95vw',
      data: { mode: 'edit', donor: { ...donor } } as DonorDialogData
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.donorService.updateDonor(result.donorId, result).subscribe({
          next: () => {
            this.snackBar.open('Donor updated successfully!', 'Close', { duration: 3000 });
            this.loadDonors();
          },
          error: (err) => {
            console.error('Error updating donor', err);
            const message = err.status === 409 ? err.error?.message : 'Failed to update donor';
            this.snackBar.open(message || 'Failed to update donor', 'Close', { duration: 4000 });
          }
        });
      }
    });
  }

  deleteDonor(id: number): void {
    this.confirmDialog.confirm({ title: 'Delete donor', message: 'Are you sure you want to delete this donor?', confirmText: 'Delete' }).subscribe(confirmed => {
      if (!confirmed) { return; }
      this.donorService.deleteDonor(id).subscribe({
        next: () => {
          this.snackBar.open('Donor deleted successfully!', 'Close', { duration: 3000 });
          this.loadDonors();
        },
        error: (err) => {
          console.error('Error deleting donor', err);
          this.snackBar.open('Failed to delete donor', 'Close', { duration: 3000 });
        }
      });
    });
  }
}
