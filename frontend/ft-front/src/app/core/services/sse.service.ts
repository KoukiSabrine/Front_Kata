import { Injectable, inject, NgZone, PLATFORM_ID, Inject } from "@angular/core";
import { Observable } from "rxjs";
import { AuctionResponse, User } from "../models/auction.types";
import { isPlatformBrowser } from "@angular/common";

@Injectable({
  providedIn: 'root'
})
export class SseService {
  private apiUrl = 'http://localhost:8080/api/v1/sse';

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {}
  private getToken(): string | null {
    if (isPlatformBrowser(this.platformId)) {
      return localStorage.getItem('token');
    }
    return null;
  }

  
  getAuctionUpdates(): Observable<AuctionResponse> {
    return new Observable<AuctionResponse>(observer => {
      if (!isPlatformBrowser(this.platformId)) {
        observer.complete();
        return;
      }

      const token = this.getToken();
      const url = token 
        ? `${this.apiUrl}/auctions?token=${token}` 
        : `${this.apiUrl}/auctions`;

      const eventSource = new EventSource(url);

      eventSource.addEventListener('auction-update', (event: MessageEvent) => {
        try {
            const data = JSON.parse(event.data) as AuctionResponse;
            observer.next(data);
        } catch (e) {
            console.error('Erreur parsing SSE auction:', e);
        }
      });

      eventSource.onerror = (error) => {
        console.error('SSE Error (Auctions) - Connexion perdue ou refusée');
        observer.error(error);
        eventSource.close();
      };

      return () => {
        eventSource.close();
      };
    });
  }
 
  getCustomerUpdates(customerId: number): Observable<User> {
    return new Observable<User>(observer => {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      const token = this.getToken();
      
      const url = token 
        ? `${this.apiUrl}/customer/${customerId}?token=${token}` 
        : `${this.apiUrl}/customer/${customerId}`;

      const eventSource = new EventSource(url);

      eventSource.addEventListener('customer-update', (event: MessageEvent) => {
        try {
            const data = JSON.parse(event.data) as User;
            observer.next(data);
        } catch (e) {
            console.error('Erreur parsing SSE customer:', e);
        }
      });

      eventSource.onerror = (error) => {
        console.error('SSE Error (Customer) - Connexion perdue ou refusée');
        observer.error(error);
        eventSource.close();
      };

      return () => {
         eventSource.close();
      };
    });
  }
}