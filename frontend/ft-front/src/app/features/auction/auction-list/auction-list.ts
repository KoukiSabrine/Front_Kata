import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { Auction, AuctionResponse, PlaceBetRequest } from '../../../core/models/auction.types';
import { AuthService } from '../../../core/auth/auth';
import { AuctionService } from '../auction';
import { AuctionCard } from '../auction-card/auction-card';
import { ToastService } from '../../../shared/toast.service';
import { Subscription } from 'rxjs';
import { SseService } from '../../../core/services/sse.service';
import { HttpErrorResponse } from '@angular/common/http';


@Component({
  selector: 'app-auction-list',
  standalone: true,
  imports: [CommonModule, AuctionCard, ReactiveFormsModule],
  templateUrl: './auction-list.html'
})
export class AuctionListComponent implements OnInit,OnDestroy {
  private toastService = inject(ToastService);
  private auctionService = inject(AuctionService);
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);

  private sseService = inject(SseService);
  private auctionSubscription?: Subscription;
  auctions = signal<Auction[]>([]);
  selectedAuction = signal<Auction | null>(null); 
  isLoading = signal(false);

  bidForm = this.fb.group({
    amount: [0, [Validators.required, Validators.min(1)]],
    maxAutoBidAmount: [null as number | null] 
  });

  ngOnInit() {
    this.loadAuctions();
    this.auctionSubscription = this.sseService.getAuctionUpdates().subscribe({
      next: (updatedAuction: AuctionResponse) => {
        console.log(' Update SSE reçu :', updatedAuction);
        this.auctions.update(currentList => 
          currentList.map(a => {
            if (a.id === updatedAuction.id) {
               return { ...a, ...updatedAuction } as Auction;
            }
            return a;
          })
        );
      },
      error: err => console.error('Erreur Stream', err)
    });
  }

  loadAuctions() {
    this.auctionService.getAllAuctions().subscribe(data => this.auctions.set(data));
  }

  
  openBidModal(auction: Auction) {
    if (!this.authService.isAuthenticated()) {
      this.toastService.show("Veuillez vous connecter pour enchérir !");
      return;
    }
    this.selectedAuction.set(auction);
    const minBid = auction.currentPrice + 1;
    this.bidForm.patchValue({ amount: minBid, maxAutoBidAmount: null });
  }

  
  closeModal() {
    this.selectedAuction.set(null);
    this.bidForm.reset();
  }

 submitBid() {
    const auction = this.selectedAuction();
    const user = this.authService.currentUser();
    
    if (!auction || !user || this.bidForm.invalid) return;

    if (auction.currentWinnerId === user.id) {
       this.toastService.showError("Vous menez déjà cette enchère !");
       this.closeModal();
       return;
    }

    const request: PlaceBetRequest = {
      auctionId: auction.id,
      customerId: user.id,
      amount: this.bidForm.value.amount!,
      maxAutoBidAmount: this.bidForm.value.maxAutoBidAmount || undefined
    };

    this.isLoading.set(true);

    this.auctionService.placeBet(request).subscribe({
      next: (response) => {
      
        this.toastService.show('Enchère validée avec succès !');
        this.closeModal(); 
        
      },
      error: (err: HttpErrorResponse) => {
        console.error('Erreur enchère:', err);

        
        const errorMessage = err.error?.detail || "Impossible de placer l'enchère.";
        
        this.toastService.showError(errorMessage);
        
        this.isLoading.set(false);
        
      },
      complete: () => {
        this.isLoading.set(false);
      }
    });
  }
  ngOnDestroy() {
    this.auctionSubscription?.unsubscribe();
  }
}