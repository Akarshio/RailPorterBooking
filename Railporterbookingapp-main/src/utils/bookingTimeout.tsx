import { errorHandler, ErrorType } from './errorHandling';
import { concurrentBookingManager } from './concurrentBooking';
import { supabase } from './supabase/client';
import { projectId } from './supabase/info';

export interface BookingTimeout {
  bookingId: string;
  porterId: string;
  customerId: string;
  startTime: number;
  timeoutDuration: number;
  timeoutId: NodeJS.Timeout;
  status: 'active' | 'expired' | 'completed' | 'cancelled';
  onTimeout?: () => void;
  onWarning?: (timeLeft: number) => void;
}

export class BookingTimeoutManager {
  private static instance: BookingTimeoutManager;
  private activeTimeouts: Map<string, BookingTimeout> = new Map();
  private defaultTimeout = 2 * 60 * 1000; // 2 minutes
  private warningTime = 30 * 1000; // 30 seconds before timeout

  static getInstance(): BookingTimeoutManager {
    if (!BookingTimeoutManager.instance) {
      BookingTimeoutManager.instance = new BookingTimeoutManager();
    }
    return BookingTimeoutManager.instance;
  }

  startBookingTimeout(
    bookingId: string,
    porterId: string,
    customerId: string,
    options?: {
      timeoutDuration?: number;
      onTimeout?: () => void;
      onWarning?: (timeLeft: number) => void;
    }
  ): void {
    // Clear existing timeout if any
    this.clearBookingTimeout(bookingId);

    const timeoutDuration = options?.timeoutDuration || this.defaultTimeout;
    const startTime = Date.now();

    // Set warning timer
    const warningTimeoutId = setTimeout(() => {
      if (options?.onWarning) {
        options.onWarning(this.warningTime);
      }
    }, timeoutDuration - this.warningTime);

    // Set main timeout
    const timeoutId = setTimeout(async () => {
      await this.handleBookingTimeout(bookingId);
    }, timeoutDuration);

    const bookingTimeout: BookingTimeout = {
      bookingId,
      porterId,
      customerId,
      startTime,
      timeoutDuration,
      timeoutId,
      status: 'active',
      onTimeout: options?.onTimeout,
      onWarning: options?.onWarning
    };

    this.activeTimeouts.set(bookingId, bookingTimeout);

    console.log(`Booking timeout started for ${bookingId}, expires in ${timeoutDuration}ms`);
  }

  private async handleBookingTimeout(bookingId: string): Promise<void> {
    const timeout = this.activeTimeouts.get(bookingId);
    if (!timeout || timeout.status !== 'active') {
      return;
    }

    console.log(`Booking ${bookingId} timed out`);

    // Update timeout status
    timeout.status = 'expired';

    try {
      // Cancel booking on server
      await this.cancelBookingOnServer(bookingId, 'timeout');

      // Release porter lock
      await concurrentBookingManager.releasePorterLock(
        timeout.porterId, 
        timeout.customerId
      );

      // Create error notification
      const error = errorHandler.createError(
        ErrorType.BOOKING_TIMEOUT,
        'Porter did not respond within 2 minutes',
        'BOOKING_TIMEOUT',
        { 
          bookingId, 
          porterId: timeout.porterId,
          duration: timeout.timeoutDuration 
        }
      );
      errorHandler.handleError(error);

      // Call custom timeout handler
      if (timeout.onTimeout) {
        timeout.onTimeout();
      }

      // Emit timeout event for components to handle
      window.dispatchEvent(new CustomEvent('bookingTimeout', {
        detail: { 
          bookingId, 
          porterId: timeout.porterId,
          customerId: timeout.customerId
        }
      }));

    } catch (error) {
      console.error('Error handling booking timeout:', error);
    } finally {
      this.activeTimeouts.delete(bookingId);
    }
  }

  private async cancelBookingOnServer(bookingId: string, reason: string): Promise<void> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/booking/cancel`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            bookingId,
            reason,
            cancelledBy: 'system'
          }),
        }
      );
    } catch (error) {
      console.error('Error cancelling booking on server:', error);
    }
  }

  clearBookingTimeout(bookingId: string): void {
    const timeout = this.activeTimeouts.get(bookingId);
    if (timeout) {
      clearTimeout(timeout.timeoutId);
      timeout.status = 'cancelled';
      this.activeTimeouts.delete(bookingId);
      console.log(`Booking timeout cleared for ${bookingId}`);
    }
  }

  completeBookingTimeout(bookingId: string): void {
    const timeout = this.activeTimeouts.get(bookingId);
    if (timeout) {
      clearTimeout(timeout.timeoutId);
      timeout.status = 'completed';
      this.activeTimeouts.delete(bookingId);
      console.log(`Booking timeout completed for ${bookingId}`);
    }
  }

  getTimeoutInfo(bookingId: string): {
    timeLeft: number;
    totalDuration: number;
    status: string;
  } | null {
    const timeout = this.activeTimeouts.get(bookingId);
    if (!timeout) return null;

    const elapsed = Date.now() - timeout.startTime;
    const timeLeft = Math.max(0, timeout.timeoutDuration - elapsed);

    return {
      timeLeft,
      totalDuration: timeout.timeoutDuration,
      status: timeout.status
    };
  }

  getActiveTimeouts(): BookingTimeout[] {
    return Array.from(this.activeTimeouts.values())
      .filter(timeout => timeout.status === 'active');
  }

  extendTimeout(bookingId: string, additionalTime: number): boolean {
    const timeout = this.activeTimeouts.get(bookingId);
    if (!timeout || timeout.status !== 'active') {
      return false;
    }

    // Clear existing timeout
    clearTimeout(timeout.timeoutId);

    // Calculate new timeout duration
    const elapsed = Date.now() - timeout.startTime;
    const newDuration = timeout.timeoutDuration + additionalTime;
    
    // Set new timeout
    const timeoutId = setTimeout(async () => {
      await this.handleBookingTimeout(bookingId);
    }, newDuration - elapsed);

    timeout.timeoutId = timeoutId;
    timeout.timeoutDuration = newDuration;

    console.log(`Booking timeout extended for ${bookingId} by ${additionalTime}ms`);
    return true;
  }

  cleanup(): void {
    for (const timeout of this.activeTimeouts.values()) {
      clearTimeout(timeout.timeoutId);
    }
    this.activeTimeouts.clear();
  }
}

// React hook for booking timeout management
export function useBookingTimeout() {
  const timeoutManager = BookingTimeoutManager.getInstance();

  const startTimeout = (
    bookingId: string,
    porterId: string,
    customerId: string,
    options?: {
      timeoutDuration?: number;
      onTimeout?: () => void;
      onWarning?: (timeLeft: number) => void;
    }
  ) => {
    timeoutManager.startBookingTimeout(bookingId, porterId, customerId, options);
  };

  const clearTimeout = (bookingId: string) => {
    timeoutManager.clearBookingTimeout(bookingId);
  };

  const completeTimeout = (bookingId: string) => {
    timeoutManager.completeBookingTimeout(bookingId);
  };

  const getTimeoutInfo = (bookingId: string) => {
    return timeoutManager.getTimeoutInfo(bookingId);
  };

  const extendTimeout = (bookingId: string, additionalTime: number) => {
    return timeoutManager.extendTimeout(bookingId, additionalTime);
  };

  return {
    startTimeout,
    clearTimeout,
    completeTimeout,
    getTimeoutInfo,
    extendTimeout,
    getActiveTimeouts: () => timeoutManager.getActiveTimeouts()
  };
}

export const bookingTimeoutManager = BookingTimeoutManager.getInstance();