import { networkManager } from './networkStatus';

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiry: number;
  key: string;
}

export interface CacheConfig {
  defaultExpiry: number;
  maxSize: number;
  persistToLocalStorage: boolean;
  keyPrefix: string;
}

export class CacheManager {
  private static instance: CacheManager;
  private cache: Map<string, CacheEntry<any>> = new Map();
  private config: CacheConfig = {
    defaultExpiry: 5 * 60 * 1000, // 5 minutes
    maxSize: 100,
    persistToLocalStorage: true,
    keyPrefix: 'railporter_cache_'
  };
  private pendingSync: Map<string, any> = new Map();

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  constructor() {
    this.loadFromLocalStorage();
    this.setupNetworkListeners();
  }

  private setupNetworkListeners(): void {
    // Listen for network status changes
    networkManager.subscribe((status) => {
      if (status.isOnline && this.pendingSync.size > 0) {
        this.syncPendingData();
      }
    });

    // Listen for sync events
    window.addEventListener('syncPendingOperations', () => {
      this.syncPendingData();
    });
  }

  set<T>(key: string, data: T, expiry?: number): void {
    const now = Date.now();
    const cacheExpiry = expiry || this.config.defaultExpiry;
    
    const entry: CacheEntry<T> = {
      data,
      timestamp: now,
      expiry: now + cacheExpiry,
      key
    };

    // Check cache size and evict if necessary
    if (this.cache.size >= this.config.maxSize) {
      this.evictOldest();
    }

    this.cache.set(key, entry);
    
    if (this.config.persistToLocalStorage) {
      this.saveToLocalStorage(key, entry);
    }
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      // Try loading from localStorage
      const storedEntry = this.loadFromLocalStorageKey<T>(key);
      if (storedEntry && storedEntry.expiry > Date.now()) {
        this.cache.set(key, storedEntry);
        return storedEntry.data;
      }
      return null;
    }

    // Check if expired
    if (entry.expiry < Date.now()) {
      this.cache.delete(key);
      this.removeFromLocalStorage(key);
      return null;
    }

    return entry.data;
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    if (entry.expiry < Date.now()) {
      this.cache.delete(key);
      this.removeFromLocalStorage(key);
      return false;
    }
    
    return true;
  }

  delete(key: string): void {
    this.cache.delete(key);
    this.removeFromLocalStorage(key);
  }

  clear(): void {
    this.cache.clear();
    this.clearLocalStorage();
  }

  // Porter-specific caching methods
  cachePorterList(stationName: string, porters: any[]): void {
    const key = `porters_${stationName}`;
    this.set(key, porters, 10 * 60 * 1000); // 10 minutes for porter list
  }

  getCachedPorterList(stationName: string): any[] | null {
    const key = `porters_${stationName}`;
    return this.get<any[]>(key);
  }

  cacheStationData(stations: any[]): void {
    this.set('stations', stations, 24 * 60 * 60 * 1000); // 24 hours for stations
  }

  getCachedStationData(): any[] | null {
    return this.get<any[]>('stations');
  }

  cacheBookingHistory(userId: string, bookings: any[]): void {
    const key = `booking_history_${userId}`;
    this.set(key, bookings, 30 * 60 * 1000); // 30 minutes for booking history
  }

  getCachedBookingHistory(userId: string): any[] | null {
    const key = `booking_history_${userId}`;
    return this.get<any[]>(key);
  }

  // Offline operation management
  addPendingSync(key: string, data: any): void {
    this.pendingSync.set(key, data);
    this.savePendingSyncToLocalStorage();
  }

  private async syncPendingData(): Promise<void> {
    if (this.pendingSync.size === 0) return;

    console.log(`Syncing ${this.pendingSync.size} pending operations`);

    const syncPromises: Promise<void>[] = [];

    for (const [key, data] of this.pendingSync) {
      syncPromises.push(this.syncOperation(key, data));
    }

    try {
      await Promise.allSettled(syncPromises);
      this.pendingSync.clear();
      this.savePendingSyncToLocalStorage();
    } catch (error) {
      console.error('Error syncing pending data:', error);
    }
  }

  private async syncOperation(key: string, data: any): Promise<void> {
    try {
      // Determine operation type from key and sync accordingly
      if (key.startsWith('booking_')) {
        await this.syncBookingOperation(data);
      } else if (key.startsWith('porter_status_')) {
        await this.syncPorterStatusOperation(data);
      }
      // Add more sync operations as needed
    } catch (error) {
      console.error(`Failed to sync operation ${key}:`, error);
      throw error;
    }
  }

  private async syncBookingOperation(data: any): Promise<void> {
    // Implementation for syncing booking operations
    console.log('Syncing booking operation:', data);
  }

  private async syncPorterStatusOperation(data: any): Promise<void> {
    // Implementation for syncing porter status operations
    console.log('Syncing porter status operation:', data);
  }

  // Local storage operations
  private loadFromLocalStorage(): void {
    if (typeof window === 'undefined') return;

    try {
      const keys = Object.keys(localStorage).filter(key => 
        key.startsWith(this.config.keyPrefix)
      );

      keys.forEach(storageKey => {
        const key = storageKey.replace(this.config.keyPrefix, '');
        const entry = this.loadFromLocalStorageKey(key);
        if (entry && entry.expiry > Date.now()) {
          this.cache.set(key, entry);
        }
      });

      // Load pending sync data
      this.loadPendingSyncFromLocalStorage();
    } catch (error) {
      console.error('Error loading cache from localStorage:', error);
    }
  }

  private loadFromLocalStorageKey<T>(key: string): CacheEntry<T> | null {
    if (typeof window === 'undefined') return null;

    try {
      const stored = localStorage.getItem(this.config.keyPrefix + key);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.error(`Error loading cache key ${key} from localStorage:`, error);
    }
    return null;
  }

  private saveToLocalStorage<T>(key: string, entry: CacheEntry<T>): void {
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem(
        this.config.keyPrefix + key, 
        JSON.stringify(entry)
      );
    } catch (error) {
      console.error(`Error saving cache key ${key} to localStorage:`, error);
    }
  }

  private removeFromLocalStorage(key: string): void {
    if (typeof window === 'undefined') return;

    try {
      localStorage.removeItem(this.config.keyPrefix + key);
    } catch (error) {
      console.error(`Error removing cache key ${key} from localStorage:`, error);
    }
  }

  private clearLocalStorage(): void {
    if (typeof window === 'undefined') return;

    try {
      const keys = Object.keys(localStorage).filter(key => 
        key.startsWith(this.config.keyPrefix)
      );
      keys.forEach(key => localStorage.removeItem(key));
    } catch (error) {
      console.error('Error clearing cache from localStorage:', error);
    }
  }

  private loadPendingSyncFromLocalStorage(): void {
    if (typeof window === 'undefined') return;

    try {
      const stored = localStorage.getItem(this.config.keyPrefix + 'pending_sync');
      if (stored) {
        const pendingData = JSON.parse(stored);
        this.pendingSync = new Map(pendingData);
      }
    } catch (error) {
      console.error('Error loading pending sync from localStorage:', error);
    }
  }

  private savePendingSyncToLocalStorage(): void {
    if (typeof window === 'undefined') return;

    try {
      const pendingArray = Array.from(this.pendingSync.entries());
      localStorage.setItem(
        this.config.keyPrefix + 'pending_sync',
        JSON.stringify(pendingArray)
      );
    } catch (error) {
      console.error('Error saving pending sync to localStorage:', error);
    }
  }

  private evictOldest(): void {
    let oldestKey = '';
    let oldestTimestamp = Date.now();

    for (const [key, entry] of this.cache) {
      if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.delete(oldestKey);
    }
  }

  getStats(): {
    size: number;
    pendingSyncCount: number;
    oldestEntry?: number;
    newestEntry?: number;
  } {
    let oldest = Date.now();
    let newest = 0;

    for (const entry of this.cache.values()) {
      oldest = Math.min(oldest, entry.timestamp);
      newest = Math.max(newest, entry.timestamp);
    }

    return {
      size: this.cache.size,
      pendingSyncCount: this.pendingSync.size,
      oldestEntry: this.cache.size > 0 ? oldest : undefined,
      newestEntry: this.cache.size > 0 ? newest : undefined
    };
  }
}

// React hook for cache operations
export function useCache() {
  const cache = CacheManager.getInstance();

  const cachePorters = (stationName: string, porters: any[]) => {
    cache.cachePorterList(stationName, porters);
  };

  const getCachedPorters = (stationName: string): any[] | null => {
    return cache.getCachedPorterList(stationName);
  };

  const cacheStations = (stations: any[]) => {
    cache.cacheStationData(stations);
  };

  const getCachedStations = (): any[] | null => {
    return cache.getCachedStationData();
  };

  const addPendingOperation = (key: string, data: any) => {
    cache.addPendingSync(key, data);
  };

  return {
    cachePorters,
    getCachedPorters,
    cacheStations,
    getCachedStations,
    addPendingOperation,
    getStats: () => cache.getStats()
  };
}

export const cacheManager = CacheManager.getInstance();