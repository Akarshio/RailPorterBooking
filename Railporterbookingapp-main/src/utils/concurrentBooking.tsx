import { errorHandler, ErrorType } from './errorHandling';
import { supabase } from './supabase/client';
import { projectId } from './supabase/info';

export interface BookingLock {
  porterId: string;
  customerId: string;
  lockExpiry: number;
  bookingId?: string;
}

export class ConcurrentBookingManager {
  private static instance: ConcurrentBookingManager;
  private activeLocks: Map<string, BookingLock> = new Map();
  private lockDuration = 5 * 60 * 1000; // 5 minutes
  private cleanupInterval: NodeJS.Timeout | null = null;

  static getInstance(): ConcurrentBookingManager {
    if (!ConcurrentBookingManager.instance) {
      ConcurrentBookingManager.instance = new ConcurrentBookingManager();
    }
    return ConcurrentBookingManager.instance;
  }

  constructor() {
    this.startCleanupInterval();
  }

  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredLocks();
    }, 30000); // Clean every 30 seconds
  }

  private cleanupExpiredLocks(): void {
    const now = Date.now();
    for (const [porterId, lock] of this.activeLocks) {
      if (lock.lockExpiry < now) {
        this.activeLocks.delete(porterId);
      }
    }
  }

  async attemptPorterLock(
    porterId: string, 
    customerId: string
  ): Promise<{ success: boolean; bookingId?: string; error?: string }> {
    try {
      // Check local lock first
      const existingLock = this.activeLocks.get(porterId);
      if (existingLock && existingLock.lockExpiry > Date.now()) {
        if (existingLock.customerId !== customerId) {
          const error = errorHandler.createError(
            ErrorType.CONCURRENT_BOOKING,
            'Porter is currently being booked by another customer',
            'PORTER_LOCKED',
            { porterId, customerId }
          );
          errorHandler.handleError(error);
          return { success: false, error: 'Porter already being booked' };
        }
        return { success: true, bookingId: existingLock.bookingId };
      }

      // Attempt server-side lock
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        return { success: false, error: 'Authentication required' };
      }

      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/booking/lock-porter`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            porterId,
            customerId,
            lockDuration: this.lockDuration
          }),
        }
      );

      const result = await response.json();

      if (response.ok && result.success) {
        // Store local lock
        const lock: BookingLock = {
          porterId,
          customerId,
          lockExpiry: Date.now() + this.lockDuration,
          bookingId: result.bookingId
        };
        this.activeLocks.set(porterId, lock);
        
        return { success: true, bookingId: result.bookingId };
      } else {
        const error = errorHandler.createError(
          ErrorType.CONCURRENT_BOOKING,
          result.error || 'Failed to lock porter',
          response.status.toString(),
          { porterId, customerId }
        );
        errorHandler.handleError(error);
        return { success: false, error: result.error };
      }
    } catch (error) {
      console.error('Porter lock error:', error);
      const appError = errorHandler.createError(
        ErrorType.SERVER_ERROR,
        'Failed to check porter availability',
        'LOCK_ERROR',
        { porterId, customerId, error },
        true
      );
      errorHandler.handleError(appError);
      return { success: false, error: 'Network error' };
    }
  }

  async releasePorterLock(porterId: string, customerId: string): Promise<void> {
    try {
      // Remove local lock
      const lock = this.activeLocks.get(porterId);
      if (lock && lock.customerId === customerId) {
        this.activeLocks.delete(porterId);
      }

      // Release server-side lock
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/booking/release-porter-lock`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            porterId,
            customerId
          }),
        }
      );
    } catch (error) {
      console.error('Porter lock release error:', error);
    }
  }

  async handlePorterUnavailable(
    unavailablePorterId: string,
    stationName: string,
    excludePorterIds: string[] = []
  ): Promise<any[]> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return [];

      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/porter/alternatives`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            stationName,
            excludePorterIds: [...excludePorterIds, unavailablePorterId]
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        return data.porters || [];
      }
      
      return [];
    } catch (error) {
      console.error('Error fetching alternative porters:', error);
      return [];
    }
  }

  isPorterLocked(porterId: string, customerId?: string): boolean {
    const lock = this.activeLocks.get(porterId);
    if (!lock || lock.lockExpiry < Date.now()) {
      return false;
    }
    
    if (customerId) {
      return lock.customerId !== customerId;
    }
    
    return true;
  }

  getActiveLocks(): BookingLock[] {
    this.cleanupExpiredLocks();
    return Array.from(this.activeLocks.values());
  }

  cleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.activeLocks.clear();
  }
}

export const concurrentBookingManager = ConcurrentBookingManager.getInstance();