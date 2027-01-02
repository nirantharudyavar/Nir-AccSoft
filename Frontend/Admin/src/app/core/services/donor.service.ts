import { environment } from '../../../environments/environment';
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Donor {
  donorId: number;
  donorName: string;
  mobileNumber: string;
  dPlace: string;
  dAddr1: string;
  dAddr2: string;
  dAddr3: string;
  dCity: string;
  dState: string;
  isUdyavarParish: boolean;
  panNumber: string;
  email: string;
  remarks: string;
  isActive: boolean;
}

/** Donor with payment totals, from NU_sp_Donor_Search */
export interface DonorSearchResult extends Donor {
  receiptCount: number;
  totalPaid: number;
  lastReceiptDate?: string | null;
}

export interface DonorFilters {
  neverPaid: boolean;
  parishOnly: boolean;
  minTotalPaid: number | null;
  minReceipts: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class DonorService {
  private apiUrl = environment.apiUrl + '/Donor';

  constructor(private http: HttpClient) { }

  getDonors(): Observable<Donor[]> {
    return this.http.get<Donor[]>(this.apiUrl);
  }

  /** Donor master list with filters; all filter logic is in the stored procedure. */
  searchDonors(f: DonorFilters): Observable<DonorSearchResult[]> {
    let params = new HttpParams()
      .set('neverPaid', String(!!f.neverPaid))
      .set('parishOnly', String(!!f.parishOnly));
    if (f.minTotalPaid != null) params = params.set('minTotalPaid', String(f.minTotalPaid));
    if (f.minReceipts != null) params = params.set('minReceipts', String(f.minReceipts));
    return this.http.get<DonorSearchResult[]>(`${this.apiUrl}/search`, { params });
  }

  createDonor(donor: Partial<Donor>): Observable<any> {
    return this.http.post(this.apiUrl, donor);
  }

  updateDonor(id: number, donor: Donor): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, donor);
  }

  deleteDonor(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }
}
