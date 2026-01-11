import { useState, useEffect } from 'react';
import { errorHandler, ErrorType } from './errorHandling';

export interface NetworkStatus {
  isOnline: boolean;
  isSlowConnection: boolean;
  connectionType: string;
  lastOnlineTime?: number;
  retryCount: number;
}

export class NetworkManager {
  private static instance: NetworkManager;
  private listeners: Set<(status: NetworkStatus) => void> = new Set();
  private status: NetworkStatus = {
    isOnline: navigator.onLine,
    isSlowConnection: false,
    connectionType: 'unknown',
    retryCount: 0
  };
  private retryTimeouts: Set<NodeJS.Timeout> = new Set();
  private maxRetries = 3;
  private retryDelays = [1000, 3000, 5000]; // Progressive delays

  static getInstance(): NetworkManager {
    if (!NetworkManager.instance) {
      NetworkManager.instance = new NetworkManager();
    }
    return NetworkManager.instance;
  }

  constructor() {
    if (typeof window !== 'undefined') {
      this.setupEventListeners();
      this.detectConnectionType();
    }
  }

  private setupEventListeners(): void {
    window.addEventListener('online', this.handleOnline.bind(this));
    window.addEventListener('offline', this.handleOffline.bind(this));
    
    // Listen for retry events
    window.addEventListener('retryOperation', this.handleRetryOperation.bind(this));
  }

  private handleOnline(): void {
    this.status = {
      ...this.status,
      isOnline: true,
      retryCount: 0
    };
    this.notifyListeners();
    this.syncPendingOperations();
  }

  private handleOffline(): void {
    this.status = {
      ...this.status,
      isOnline: false,
      lastOnlineTime: Date.now()
    };
    this.notifyListeners();
  }

  private handleRetryOperation(event: CustomEvent): void {
    const error = event.detail;
    if (error.retryable && this.status.retryCount < this.maxRetries) {
      this.scheduleRetry(error);
    }
  }

  private scheduleRetry(error: any): void {
    const delay = this.retryDelays[this.status.retryCount] || 5000;
    
    const timeout = setTimeout(() => {
      this.status.retryCount++;
      this.attemptRetry(error);
      this.retryTimeouts.delete(timeout);
    }, delay);
    
    this.retryTimeouts.add(timeout);
  }

  private async attemptRetry(error: any): Promise<void> {
    if (!this.status.isOnline) {
      return;
    }

    try {
      // Emit retry attempt event
      window.dispatchEvent(new CustomEvent('retryAttempt', { 
        detail: { error, attempt: this.status.retryCount } 
      }));
    } catch (retryError) {
      if (this.status.retryCount < this.maxRetries) {
        this.scheduleRetry(error);
      } else {
        errorHandler.createError(
          ErrorType.NETWORK_ERROR,
          'Max retry attempts reached',
          'MAX_RETRIES',
          { originalError: error }
        );
      }
    }
  }

  private detectConnectionType(): void {
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      this.status.connectionType = connection.effectiveType || 'unknown';
      this.status.isSlowConnection = connection.effectiveType === 'slow-2g' || 
                                   connection.effectiveType === '2g';
      
      connection.addEventListener('change', () => {
        this.status.connectionType = connection.effectiveType;
        this.status.isSlowConnection = connection.effectiveType === 'slow-2g' || 
                                     connection.effectiveType === '2g';
        this.notifyListeners();
      });
    }
  }

  private syncPendingOperations(): void {
    // Emit sync event for components to handle
    window.dispatchEvent(new CustomEvent('syncPendingOperations'));
  }

  private notifyListeners(): void {
    this.listeners.forEach(listener => listener(this.status));
  }

  subscribe(listener: (status: NetworkStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status); // Immediate update
    
    return () => {
      this.listeners.delete(listener);
    };
  }

  getStatus(): NetworkStatus {
    return { ...this.status };
  }

  cleanup(): void {
    this.retryTimeouts.forEach(timeout => clearTimeout(timeout));
    this.retryTimeouts.clear();
  }
}

// React hook for network status
export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>(() => 
    NetworkManager.getInstance().getStatus()
  );

  useEffect(() => {
    const networkManager = NetworkManager.getInstance();
    const unsubscribe = networkManager.subscribe(setStatus);
    
    return unsubscribe;
  }, []);

  return status;
}

export const networkManager = NetworkManager.getInstance();