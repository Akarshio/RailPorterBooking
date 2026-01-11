import { errorHandler, ErrorType } from './errorHandling';
import { supabase } from './supabase/client';
import { projectId } from './supabase/info';

export interface PorterActivity {
  porterId: string;
  lastActivity: number;
  isActive: boolean;
  status: 'available' | 'on_break' | 'off_duty';
  heartbeatInterval?: NodeJS.Timeout;
}

export class PorterActivityManager {
  private static instance: PorterActivityManager;
  private activities: Map<string, PorterActivity> = new Map();
  private inactivityThreshold = 30 * 60 * 1000; // 30 minutes
  private heartbeatInterval = 60 * 1000; // 1 minute heartbeat
  private checkInterval: NodeJS.Timeout | null = null;

  static getInstance(): PorterActivityManager {
    if (!PorterActivityManager.instance) {
      PorterActivityManager.instance = new PorterActivityManager();
    }
    return PorterActivityManager.instance;
  }

  constructor() {
    this.startActivityMonitoring();
  }

  private startActivityMonitoring(): void {
    this.checkInterval = setInterval(() => {
      this.checkInactivePorters();
    }, this.heartbeatInterval);
  }

  async startPorterSession(porterId: string): Promise<void> {
    try {
      const activity: PorterActivity = {
        porterId,
        lastActivity: Date.now(),
        isActive: true,
        status: 'available'
      };

      this.activities.set(porterId, activity);
      
      // Start heartbeat for this porter
      this.startHeartbeat(porterId);
      
      // Update server
      await this.updatePorterActivityOnServer(porterId, true);
    } catch (error) {
      console.error('Error starting porter session:', error);
    }
  }

  async endPorterSession(porterId: string): Promise<void> {
    try {
      const activity = this.activities.get(porterId);
      if (activity) {
        // Clear heartbeat
        if (activity.heartbeatInterval) {
          clearInterval(activity.heartbeatInterval);
        }
        
        // Mark as inactive
        activity.isActive = false;
        activity.status = 'off_duty';
        
        // Update server
        await this.updatePorterActivityOnServer(porterId, false);
        
        // Remove from local tracking
        this.activities.delete(porterId);
      }
    } catch (error) {
      console.error('Error ending porter session:', error);
    }
  }

  private startHeartbeat(porterId: string): void {
    const activity = this.activities.get(porterId);
    if (!activity) return;

    // Clear existing heartbeat
    if (activity.heartbeatInterval) {
      clearInterval(activity.heartbeatInterval);
    }

    // Start new heartbeat
    activity.heartbeatInterval = setInterval(async () => {
      await this.sendHeartbeat(porterId);
    }, this.heartbeatInterval);
  }

  private async sendHeartbeat(porterId: string): Promise<void> {
    try {
      const activity = this.activities.get(porterId);
      if (!activity || !activity.isActive) return;

      // Update local timestamp
      activity.lastActivity = Date.now();

      // Send heartbeat to server
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/porter/heartbeat`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            porterId,
            timestamp: activity.lastActivity,
            status: activity.status
          }),
        }
      );
    } catch (error) {
      console.error('Heartbeat error for porter', porterId, error);
    }
  }

  private async checkInactivePorters(): Promise<void> {
    const now = Date.now();
    
    for (const [porterId, activity] of this.activities) {
      if (activity.isActive && 
          (now - activity.lastActivity) > this.inactivityThreshold) {
        
        console.log(`Porter ${porterId} inactive for ${(now - activity.lastActivity) / 1000}s`);
        
        // Mark porter as offline
        await this.markPorterOffline(porterId);
        
        // Create error notification
        const error = errorHandler.createError(
          ErrorType.PORTER_OFFLINE,
          `Porter ${porterId} has been marked offline due to inactivity`,
          'PORTER_INACTIVE',
          { porterId, inactivityDuration: now - activity.lastActivity }
        );
        errorHandler.handleError(error);
      }
    }
  }

  private async markPorterOffline(porterId: string): Promise<void> {
    try {
      const activity = this.activities.get(porterId);
      if (activity) {
        activity.isActive = false;
        activity.status = 'off_duty';
        
        // Clear heartbeat
        if (activity.heartbeatInterval) {
          clearInterval(activity.heartbeatInterval);
        }
      }

      // Update server status
      await this.updatePorterActivityOnServer(porterId, false);
      
      // Remove from active tracking
      this.activities.delete(porterId);
    } catch (error) {
      console.error('Error marking porter offline:', error);
    }
  }

  private async updatePorterActivityOnServer(porterId: string, isActive: boolean): Promise<void> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/porter/activity-status`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            porterId,
            isActive,
            status: isActive ? 'available' : 'off_duty',
            lastActivity: Date.now()
          }),
        }
      );
    } catch (error) {
      console.error('Error updating porter activity on server:', error);
    }
  }

  updateActivity(porterId: string): void {
    const activity = this.activities.get(porterId);
    if (activity) {
      activity.lastActivity = Date.now();
    }
  }

  updatePorterStatus(porterId: string, status: 'available' | 'on_break' | 'off_duty'): void {
    const activity = this.activities.get(porterId);
    if (activity) {
      activity.status = status;
      activity.lastActivity = Date.now();
      
      if (status === 'off_duty') {
        activity.isActive = false;
        if (activity.heartbeatInterval) {
          clearInterval(activity.heartbeatInterval);
        }
      } else if (!activity.isActive) {
        activity.isActive = true;
        this.startHeartbeat(porterId);
      }
    }
  }

  getPorterActivity(porterId: string): PorterActivity | undefined {
    return this.activities.get(porterId);
  }

  getActivePorters(): string[] {
    return Array.from(this.activities.values())
      .filter(activity => activity.isActive)
      .map(activity => activity.porterId);
  }

  cleanup(): void {
    // Clear all heartbeats
    for (const activity of this.activities.values()) {
      if (activity.heartbeatInterval) {
        clearInterval(activity.heartbeatInterval);
      }
    }
    
    // Clear check interval
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
    
    this.activities.clear();
  }
}

// React hook for porter activity tracking
export function usePorterActivity(porterId?: string) {
  const activityManager = PorterActivityManager.getInstance();
  
  const startSession = async () => {
    if (porterId) {
      await activityManager.startPorterSession(porterId);
    }
  };

  const endSession = async () => {
    if (porterId) {
      await activityManager.endPorterSession(porterId);
    }
  };

  const updateActivity = () => {
    if (porterId) {
      activityManager.updateActivity(porterId);
    }
  };

  const updateStatus = (status: 'available' | 'on_break' | 'off_duty') => {
    if (porterId) {
      activityManager.updatePorterStatus(porterId, status);
    }
  };

  return {
    startSession,
    endSession,
    updateActivity,
    updateStatus,
    getActivity: () => porterId ? activityManager.getPorterActivity(porterId) : undefined
  };
}

export const porterActivityManager = PorterActivityManager.getInstance();