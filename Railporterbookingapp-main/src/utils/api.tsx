import { projectId, publicAnonKey } from './supabase/info';

const API_BASE_URL = `https://${projectId}.supabase.co/functions/v1/make-server-233587fd/api`;

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// API utility class
export class RailPorterAPI {
  private static getHeaders(token?: string, adminToken?: string): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${publicAnonKey}`,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (adminToken) {
      headers['Admin-Token'] = adminToken;
    }

    return headers;
  }

  private static async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {},
    token?: string,
    adminToken?: string
  ): Promise<T> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
          ...this.getHeaders(token, adminToken),
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || 'API request failed');
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // ============= USER APIs =============
  static async userRegister(userData: {
    email: string;
    password: string;
    full_name: string;
    phone_number: string;
    address?: string;
  }) {
    return this.makeRequest('/users/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  static async userLogin(credentials: { email: string; password: string }) {
    return this.makeRequest('/users/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  // ============= PORTER APIs =============
  static async porterRegister(porterData: {
    email: string;
    password: string;
    full_name: string;
    phone_number: string;
    railway_station_id: number;
    aadhaar_card_image?: string;
    coolie_licence_image?: string;
    address: string;
  }) {
    return this.makeRequest('/porters/register', {
      method: 'POST',
      body: JSON.stringify(porterData),
    });
  }

  static async porterLogin(credentials: { email: string; password: string }) {
    return this.makeRequest('/porters/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  static async getPorterDashboard(porterId: string, token: string) {
    return this.makeRequest(`/porters/${porterId}/dashboard`, {
      method: 'GET',
    }, token);
  }

  static async updatePorterStatus(porterId: string, status: string, token: string) {
    return this.makeRequest(`/porters/${porterId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }, token);
  }

  static async getPorterCurrentOrder(porterId: string, token: string) {
    return this.makeRequest(`/porters/${porterId}/current-order`, {
      method: 'GET',
    }, token);
  }

  // ============= BOOKING APIs =============
  static async getAvailablePorters(filters: {
    station_id: number;
    rating_filter?: number;
    language_filter?: string;
    sort_by?: string;
  }) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString());
      }
    });

    return this.makeRequest(`/porters/available?${params}`, {
      method: 'GET',
    });
  }

  static async createBooking(bookingData: any, token: string) {
    return this.makeRequest('/bookings/create', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    }, token);
  }

  static async assignPorterToBooking(bookingId: string, porterId: string) {
    return this.makeRequest(`/bookings/${bookingId}/assign-porter`, {
      method: 'POST',
      body: JSON.stringify({ porter_id: porterId }),
    });
  }

  static async porterResponseToBooking(bookingId: string, response: 'Accept' | 'Decline', token: string) {
    return this.makeRequest(`/bookings/${bookingId}/porter-response`, {
      method: 'PUT',
      body: JSON.stringify({ response }),
    }, token);
  }

  // ============= PAYMENT APIs =============
  static async initiateUPIPayment(paymentData: {
    booking_id: string;
    total_amount: number;
    selected_upi_app?: string;
  }) {
    return this.makeRequest('/payments/upi/initiate', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  }

  static async verifyPayment(transactionId: string) {
    return this.makeRequest(`/payments/${transactionId}/verify`, {
      method: 'GET',
    });
  }

  // ============= ADMIN APIs =============
  static async getPendingPorterApplications() {
    return this.makeRequest('/admin/porter-approvals', {
      method: 'GET',
    }, undefined, 'admin_railporter_2024');
  }

  static async approvePorterApplication(porterId: string, comments: string) {
    return this.makeRequest(`/admin/porter-approvals/${porterId}/approve`, {
      method: 'PUT',
      body: JSON.stringify({ admin_comments: comments }),
    }, undefined, 'admin_railporter_2024');
  }

  static async rejectPorterApplication(porterId: string, comments: string) {
    return this.makeRequest(`/admin/porter-approvals/${porterId}/reject`, {
      method: 'PUT',
      body: JSON.stringify({ admin_comments: comments }),
    }, undefined, 'admin_railporter_2024');
  }

  static async getStations() {
    return this.makeRequest('/admin/stations', {
      method: 'GET',
    }, undefined, 'admin_railporter_2024');
  }

  static async addStation(stationData: {
    station_name: string;
    station_code: string;
    state: string;
  }) {
    return this.makeRequest('/admin/stations', {
      method: 'POST',
      body: JSON.stringify(stationData),
    }, undefined, 'admin_railporter_2024');
  }

  static async getLivePorters() {
    return this.makeRequest('/admin/monitoring/porters', {
      method: 'GET',
    }, undefined, 'admin_railporter_2024');
  }

  static async getLiveOrders() {
    return this.makeRequest('/admin/monitoring/live-orders', {
      method: 'GET',
    }, undefined, 'admin_railporter_2024');
  }

  static async getAnalytics(period?: string) {
    const params = period ? `?period=${period}` : '';
    return this.makeRequest(`/admin/analytics${params}`, {
      method: 'GET',
    }, undefined, 'admin_railporter_2024');
  }
}

// Local storage helpers
export const AuthStorage = {
  setUserAuth: (token: string, user: any) => {
    localStorage.setItem('railporter_user_token', token);
    localStorage.setItem('railporter_user_data', JSON.stringify(user));
  },

  getUserAuth: () => {
    const token = localStorage.getItem('railporter_user_token');
    const userData = localStorage.getItem('railporter_user_data');
    return {
      token,
      user: userData ? JSON.parse(userData) : null,
    };
  },

  setPorterAuth: (token: string, porter: any) => {
    localStorage.setItem('railporter_porter_token', token);
    localStorage.setItem('railporter_porter_data', JSON.stringify(porter));
  },

  getPorterAuth: () => {
    const token = localStorage.getItem('railporter_porter_token');
    const porterData = localStorage.getItem('railporter_porter_data');
    return {
      token,
      porter: porterData ? JSON.parse(porterData) : null,
    };
  },

  clearUserAuth: () => {
    localStorage.removeItem('railporter_user_token');
    localStorage.removeItem('railporter_user_data');
  },

  clearPorterAuth: () => {
    localStorage.removeItem('railporter_porter_token');
    localStorage.removeItem('railporter_porter_data');
  },
};