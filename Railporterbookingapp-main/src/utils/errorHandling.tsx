import { toast } from 'sonner@2.0.3';

// Error types for different scenarios
export enum ErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  CONCURRENT_BOOKING = 'CONCURRENT_BOOKING',
  PORTER_UNAVAILABLE = 'PORTER_UNAVAILABLE',
  BOOKING_TIMEOUT = 'BOOKING_TIMEOUT',
  INVALID_STATION = 'INVALID_STATION',
  PORTER_OFFLINE = 'PORTER_OFFLINE',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  SERVER_ERROR = 'SERVER_ERROR',
  AUTH_ERROR = 'AUTH_ERROR'
}

export interface AppError {
  type: ErrorType;
  message: string;
  code?: string;
  context?: any;
  timestamp: number;
  retryable: boolean;
}

export class ErrorHandler {
  private static instance: ErrorHandler;
  private errorLog: AppError[] = [];
  private maxLogSize = 100;

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  createError(
    type: ErrorType, 
    message: string, 
    code?: string, 
    context?: any, 
    retryable: boolean = false
  ): AppError {
    const error: AppError = {
      type,
      message,
      code,
      context,
      timestamp: Date.now(),
      retryable
    };

    this.logError(error);
    return error;
  }

  private logError(error: AppError): void {
    this.errorLog.push(error);
    
    // Keep log size manageable
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog.shift();
    }

    // Log to console for debugging
    console.error(`[${error.type}] ${error.message}`, error.context);
  }

  handleError(error: AppError): void {
    switch (error.type) {
      case ErrorType.NETWORK_ERROR:
        this.handleNetworkError(error);
        break;
      case ErrorType.CONCURRENT_BOOKING:
        this.handleConcurrentBooking(error);
        break;
      case ErrorType.PORTER_UNAVAILABLE:
        this.handlePorterUnavailable(error);
        break;
      case ErrorType.BOOKING_TIMEOUT:
        this.handleBookingTimeout(error);
        break;
      case ErrorType.INVALID_STATION:
        this.handleInvalidStation(error);
        break;
      case ErrorType.PORTER_OFFLINE:
        this.handlePorterOffline(error);
        break;
      default:
        this.handleGenericError(error);
    }
  }

  private handleNetworkError(error: AppError): void {
    toast.error('Network Connection Lost', {
      description: 'Using cached data. Will sync when connection is restored.',
      duration: 5000,
      action: error.retryable ? {
        label: 'Retry',
        onClick: () => this.retryOperation(error)
      } : undefined
    });
  }

  private handleConcurrentBooking(error: AppError): void {
    toast.error('Porter Already Booked', {
      description: 'This porter was just booked by another customer. Showing alternatives.',
      duration: 4000
    });
  }

  private handlePorterUnavailable(error: AppError): void {
    toast.warning('Porter Declined Request', {
      description: 'Finding alternative porters for you...',
      duration: 3000
    });
  }

  private handleBookingTimeout(error: AppError): void {
    toast.error('Booking Request Timeout', {
      description: 'Porter didn\'t respond within 2 minutes. Booking cancelled.',
      duration: 5000
    });
  }

  private handleInvalidStation(error: AppError): void {
    toast.error('Invalid Station', {
      description: 'Please select a valid IRCTC railway station.',
      duration: 4000
    });
  }

  private handlePorterOffline(error: AppError): void {
    toast.warning('Porter Offline', {
      description: 'Porter has been marked offline due to inactivity.',
      duration: 3000
    });
  }

  private handleGenericError(error: AppError): void {
    toast.error('Something went wrong', {
      description: error.message,
      duration: 4000,
      action: error.retryable ? {
        label: 'Retry',
        onClick: () => this.retryOperation(error)
      } : undefined
    });
  }

  private retryOperation(error: AppError): void {
    // Emit retry event that components can listen to
    window.dispatchEvent(new CustomEvent('retryOperation', { 
      detail: error 
    }));
  }

  getErrorLog(): AppError[] {
    return [...this.errorLog];
  }

  clearErrorLog(): void {
    this.errorLog = [];
  }
}

export const errorHandler = ErrorHandler.getInstance();