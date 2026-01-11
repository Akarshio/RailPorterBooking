import { Hono } from 'npm:hono';
import { cors } from 'npm:hono/cors';
import { logger } from 'npm:hono/logger';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import * as kv from './kv_store.tsx';

const app = new Hono();

// Middleware
app.use('*', cors({
  origin: '*',
  allowHeaders: ['*'],
  allowMethods: ['POST', 'GET', 'OPTIONS', 'PUT', 'DELETE'],
}));
app.use('*', logger(console.log));

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

// ============= UTILITY FUNCTIONS =============

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  const hashedInput = await hashPassword(password);
  return hashedInput === hashedPassword;
}

// JWT-like token generation for porters
function generatePorterToken(porterId: string): string {
  return `porter_${porterId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Porter timeout handler
const porterTimeouts = new Map();

function startPorterTimeout(bookingId: string, porterId: string) {
  if (porterTimeouts.has(bookingId)) {
    clearTimeout(porterTimeouts.get(bookingId));
  }

  const timeoutId = setTimeout(async () => {
    await handlePorterTimeout(bookingId, porterId);
    porterTimeouts.delete(bookingId);
  }, 120000); // 2 minutes

  porterTimeouts.set(bookingId, timeoutId);
}

async function handlePorterTimeout(bookingId: string, porterId: string) {
  console.log(`Porter timeout for booking ${bookingId}, porter ${porterId}`);
  
  try {
    const booking = await kv.get(`booking_${bookingId}`);
    if (booking) {
      booking.porter_id = null;
      booking.booking_status = 'Pending';
      booking.porter_response = 'Timeout';
      await kv.set(`booking_${bookingId}`, booking);
    }

    const porterStatus = await kv.get(`porter_status_${porterId}`);
    if (porterStatus) {
      porterStatus.current_status = 'Available';
      porterStatus.last_active = new Date().toISOString();
      await kv.set(`porter_status_${porterId}`, porterStatus);
    }

    console.log(`Booking ${bookingId} reset due to porter timeout`);
  } catch (error) {
    console.error('Error handling porter timeout:', error);
  }
}

// Default stations data
const DEFAULT_STATIONS = [
  { station_id: 1, station_name: "VADODARA JN", station_code: "BRC", state: "Gujarat" },
  { station_id: 2, station_name: "AHMEDABAD JN", station_code: "ADI", state: "Gujarat" },
  { station_id: 3, station_name: "MUMBAI CENTRAL", station_code: "BCT", state: "Maharashtra" },
  { station_id: 4, station_name: "NEW DELHI", station_code: "NDLS", state: "Delhi" },
  { station_id: 5, station_name: "CHENNAI CENTRAL", station_code: "MAS", state: "Tamil Nadu" }
];

// Initialize stations if not exists
async function initializeStations() {
  const existingStations = await kv.get('railway_stations');
  if (!existingStations) {
    await kv.set('railway_stations', DEFAULT_STATIONS);
    console.log('Default stations initialized');
  }
}

// Call initialization
initializeStations();

// ============= ROOT ROUTES =============

app.get('/make-server-233587fd', async (c) => {
  return c.json({ 
    message: 'RailPorter API - Exact Endpoints Implementation',
    timestamp: new Date().toISOString(),
    status: 'All API endpoints matching specification',
    base_path: '/make-server-233587fd/api'
  });
});

app.get('/make-server-233587fd/health', async (c) => {
  try {
    await kv.get('health_test');
    return c.json({ 
      status: 'healthy', 
      timestamp: new Date().toISOString(),
      message: 'RailPorter API operational - All endpoints ready'
    });
  } catch (error) {
    return c.json({ 
      status: 'error', 
      error: 'KV store connection failed',
      timestamp: new Date().toISOString()
    }, 500);
  }
});

// ============= 1. USER/CUSTOMER APIs =============

// User Signup
app.post('/make-server-233587fd/api/users/register', async (c) => {
  try {
    const { email, password, full_name, phone_number, address } = await c.req.json();

    if (!email || !password || !full_name || !phone_number) {
      return c.json({ 
        success: false, 
        error: 'All fields are required: email, password, full_name, phone_number' 
      }, 400);
    }

    // Check if user already exists
    const existingUser = await kv.get(`user_email_${email}`);
    if (existingUser) {
      return c.json({ 
        success: false, 
        error: 'User already exists with this email' 
      }, 409);
    }

    // Create user with Supabase Auth
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name: full_name, phone: phone_number },
      email_confirm: true
    });

    if (error) {
      console.error('User registration error:', error);
      return c.json({ 
        success: false, 
        error: 'Registration failed: ' + error.message 
      }, 400);
    }

    const userId = data.user.id;
    const userProfile = {
      user_id: userId,
      email,
      full_name,
      phone_number,
      address: address || '',
      created_at: new Date().toISOString(),
      profile_status: 'Active'
    };

    await kv.set(`user_profile_${userId}`, userProfile);
    await kv.set(`user_email_${email}`, userId);

    return c.json({ 
      success: true, 
      message: 'User registered successfully',
      user_id: userId
    });

  } catch (error) {
    console.error('User registration error:', error);
    return c.json({ 
      success: false, 
      error: 'Internal server error during registration' 
    }, 500);
  }
});

// User Login
app.post('/make-server-233587fd/api/users/login', async (c) => {
  try {
    const { email, password } = await c.req.json();

    if (!email || !password) {
      return c.json({ 
        success: false, 
        error: 'Email and password are required' 
      }, 400);
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      return c.json({ 
        success: false, 
        error: 'Invalid credentials' 
      }, 401);
    }

    const userId = data.user.id;
    const userProfile = await kv.get(`user_profile_${userId}`);

    return c.json({
      success: true,
      token: data.session.access_token,
      user: {
        id: userId,
        email: data.user.email,
        ...userProfile
      }
    });

  } catch (error) {
    console.error('User login error:', error);
    return c.json({ 
      success: false, 
      error: 'Login failed' 
    }, 500);
  }
});

// ============= 2. PORTER APIs =============

// Porter Registration Request
app.post('/make-server-233587fd/api/porters/register', async (c) => {
  try {
    const {
      email, password, full_name, phone_number, railway_station_id,
      aadhaar_card_image, coolie_licence_image, address
    } = await c.req.json();

    if (!email || !password || !full_name || !phone_number || !railway_station_id || !address) {
      return c.json({ 
        success: false, 
        error: 'All required fields must be provided' 
      }, 400);
    }

    // Check if porter application already exists
    const existingApp = await kv.get(`porter_email_${email}`);
    if (existingApp) {
      return c.json({ 
        success: false, 
        error: 'Porter application already exists for this email' 
      }, 409);
    }

    const porterRegId = `porter_reg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const hashedPassword = await hashPassword(password);

    const porterRegistration = {
      porter_reg_id: porterRegId,
      email,
      password: hashedPassword,
      full_name,
      phone_number,
      railway_station_id,
      aadhaar_card_image: aadhaar_card_image || null,
      coolie_licence_image: coolie_licence_image || null,
      address,
      approval_status: 'Pending',
      can_login: false,
      submitted_at: new Date().toISOString(),
      admin_comments: null
    };

    await kv.set(`porter_registration_${porterRegId}`, porterRegistration);
    await kv.set(`porter_email_${email}`, porterRegId);

    // Add to pending applications list
    const pendingApps = await kv.get('pending_porter_applications') || [];
    pendingApps.push(porterRegId);
    await kv.set('pending_porter_applications', pendingApps);

    return c.json({
      success: true,
      message: 'Registration submitted for admin approval',
      porter_reg_id: porterRegId
    });

  } catch (error) {
    console.error('Porter registration error:', error);
    return c.json({ 
      success: false, 
      error: 'Registration failed' 
    }, 500);
  }
});

// Porter Login
app.post('/make-server-233587fd/api/porters/login', async (c) => {
  try {
    const { email, password } = await c.req.json();

    if (!email || !password) {
      return c.json({ 
        success: false, 
        error: 'Email and password are required' 
      }, 400);
    }

    const porterRegId = await kv.get(`porter_email_${email}`);
    if (!porterRegId) {
      return c.json({ 
        success: false, 
        error: 'Porter not found' 
      }, 404);
    }

    const porterReg = await kv.get(`porter_registration_${porterRegId}`);
    if (!porterReg) {
      return c.json({ 
        success: false, 
        error: 'Porter registration not found' 
      }, 404);
    }

    // Check if porter can login
    if (!porterReg.can_login) {
      return c.json({ 
        success: false, 
        message: `Account pending approval or rejected. Status: ${porterReg.approval_status}` 
      }, 403);
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, porterReg.password);
    if (!isValidPassword) {
      return c.json({ 
        success: false, 
        error: 'Invalid credentials' 
      }, 401);
    }

    // Generate access token
    const accessToken = generatePorterToken(porterRegId);
    await kv.set(`porter_session_${accessToken}`, {
      porter_id: porterRegId,
      email,
      created_at: new Date().toISOString()
    });

    // Get porter status
    const porterStatus = await kv.get(`porter_status_${porterRegId}`);
    
    return c.json({
      success: true,
      token: accessToken,
      porter: {
        id: porterRegId,
        email,
        full_name: porterReg.full_name,
        phone_number: porterReg.phone_number,
        railway_station_id: porterReg.railway_station_id,
        status: porterStatus?.current_status || 'Available'
      }
    });

  } catch (error) {
    console.error('Porter login error:', error);
    return c.json({ 
      success: false, 
      error: 'Login failed' 
    }, 500);
  }
});

// Porter middleware for authentication
async function requirePorterAuth(c: any, next: any) {
  const accessToken = c.req.header('Authorization')?.split(' ')[1];
  
  if (!accessToken) {
    return c.json({ 
      success: false, 
      error: 'Authorization token required' 
    }, 401);
  }

  const session = await kv.get(`porter_session_${accessToken}`);
  if (!session) {
    return c.json({ 
      success: false, 
      error: 'Invalid or expired token' 
    }, 401);
  }

  c.set('porterId', session.porter_id);
  c.set('porterEmail', session.email);
  await next();
}

// Get Porter Dashboard
app.get('/make-server-233587fd/api/porters/:porter_id/dashboard', requirePorterAuth, async (c) => {
  try {
    const porterId = c.req.param('porter_id');
    const authenticatedPorterId = c.get('porterId');

    // Check if porter is accessing their own dashboard
    if (porterId !== authenticatedPorterId) {
      return c.json({ 
        success: false, 
        error: 'Unauthorized access' 
      }, 403);
    }

    // Get porter dashboard data
    const dashboardData = await kv.get(`porter_dashboard_${porterId}`) || {
      total_earnings: 0,
      completed_orders: 0,
      rejected_orders: 0
    };

    // Get porter status
    const porterStatus = await kv.get(`porter_status_${porterId}`) || {
      rating: 4.0,
      total_reviews: 0,
      current_status: 'Available'
    };

    return c.json({
      success: true,
      total_earnings: dashboardData.total_earnings,
      completed_orders: dashboardData.completed_orders,
      rejected_orders: dashboardData.rejected_orders,
      current_rating: porterStatus.rating,
      total_reviews: porterStatus.total_reviews,
      current_status: porterStatus.current_status
    });

  } catch (error) {
    console.error('Porter dashboard error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch dashboard data' 
    }, 500);
  }
});

// Update Porter Status
app.put('/make-server-233587fd/api/porters/:porter_id/status', requirePorterAuth, async (c) => {
  try {
    const porterId = c.req.param('porter_id');
    const authenticatedPorterId = c.get('porterId');
    const { status } = await c.req.json();

    if (porterId !== authenticatedPorterId) {
      return c.json({ 
        success: false, 
        error: 'Unauthorized access' 
      }, 403);
    }

    if (!['Available', 'On_Break', 'Off_Duty'].includes(status)) {
      return c.json({ 
        success: false, 
        error: 'Invalid status. Use: Available, On_Break, Off_Duty' 
      }, 400);
    }

    // Update porter status
    const porterStatus = await kv.get(`porter_status_${porterId}`) || {};
    porterStatus.current_status = status;
    porterStatus.last_active = new Date().toISOString();
    await kv.set(`porter_status_${porterId}`, porterStatus);

    return c.json({
      success: true,
      message: 'Status updated'
    });

  } catch (error) {
    console.error('Update porter status error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to update status' 
    }, 500);
  }
});

// ============= 3. ADMIN DASHBOARD APIs =============

// Simple admin auth middleware
async function requireAdminAuth(c: any, next: any) {
  const adminToken = c.req.header('Admin-Token');
  
  if (adminToken !== 'admin_railporter_2024') {
    return c.json({ 
      success: false, 
      error: 'Admin authorization required' 
    }, 401);
  }

  await next();
}

// Get Pending Porter Registrations
app.get('/make-server-233587fd/api/admin/porter-approvals', requireAdminAuth, async (c) => {
  try {
    const pendingApps = await kv.get('pending_porter_applications') || [];
    const applications = [];
    const stations = await kv.get('railway_stations') || DEFAULT_STATIONS;

    for (const appId of pendingApps) {
      const application = await kv.get(`porter_registration_${appId}`);
      if (application && application.approval_status === 'Pending') {
        // Find station details
        const station = stations.find(s => s.station_id === application.railway_station_id);
        
        applications.push({
          porter_reg_id: application.porter_reg_id,
          full_name: application.full_name,
          email: application.email,
          phone_number: application.phone_number,
          station_name: station?.station_name || 'Unknown Station',
          station_code: station?.station_code || 'UNK',
          aadhaar_card_image: application.aadhaar_card_image,
          coolie_licence_image: application.coolie_licence_image,
          address: application.address,
          approval_status: application.approval_status,
          submitted_at: application.submitted_at
        });
      }
    }

    return c.json(applications);

  } catch (error) {
    console.error('Get pending applications error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch pending applications' 
    }, 500);
  }
});

// Approve Porter Registration
app.put('/make-server-233587fd/api/admin/porter-approvals/:porter_reg_id/approve', requireAdminAuth, async (c) => {
  try {
    const porterId = c.req.param('porter_reg_id');
    const { admin_comments } = await c.req.json();

    const porterReg = await kv.get(`porter_registration_${porterId}`);
    if (!porterReg) {
      return c.json({ 
        success: false, 
        error: 'Porter application not found' 
      }, 404);
    }

    // Update porter registration
    porterReg.approval_status = 'Approved';
    porterReg.can_login = true;
    porterReg.admin_comments = admin_comments;
    porterReg.approved_at = new Date().toISOString();

    await kv.set(`porter_registration_${porterId}`, porterReg);

    // Initialize porter status
    const porterStatus = {
      porter_id: porterId,
      current_status: 'Available',
      languages_spoken: ['Hindi'],
      rating: 4.0,
      total_reviews: 0,
      last_active: new Date().toISOString()
    };

    await kv.set(`porter_status_${porterId}`, porterStatus);

    // Initialize porter dashboard
    const porterDashboard = {
      porter_id: porterId,
      total_earnings: 0,
      completed_orders: 0,
      rejected_orders: 0,
      created_at: new Date().toISOString()
    };

    await kv.set(`porter_dashboard_${porterId}`, porterDashboard);

    // Remove from pending applications
    const pendingApps = await kv.get('pending_porter_applications') || [];
    const updatedPending = pendingApps.filter(id => id !== porterId);
    await kv.set('pending_porter_applications', updatedPending);

    return c.json({
      success: true,
      message: 'Porter approved and can now login'
    });

  } catch (error) {
    console.error('Approve porter error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to approve porter application' 
    }, 500);
  }
});

// Reject Porter Registration
app.put('/make-server-233587fd/api/admin/porter-approvals/:porter_reg_id/reject', requireAdminAuth, async (c) => {
  try {
    const porterId = c.req.param('porter_reg_id');
    const { admin_comments } = await c.req.json();

    const porterReg = await kv.get(`porter_registration_${porterId}`);
    if (!porterReg) {
      return c.json({ 
        success: false, 
        error: 'Porter application not found' 
      }, 404);
    }

    // Update porter registration
    porterReg.approval_status = 'Rejected';
    porterReg.can_login = false;
    porterReg.admin_comments = admin_comments;
    porterReg.rejected_at = new Date().toISOString();

    await kv.set(`porter_registration_${porterId}`, porterReg);

    // Remove from pending applications
    const pendingApps = await kv.get('pending_porter_applications') || [];
    const updatedPending = pendingApps.filter(id => id !== porterId);
    await kv.set('pending_porter_applications', updatedPending);

    return c.json({
      success: true,
      message: 'Porter registration rejected'
    });

  } catch (error) {
    console.error('Reject porter error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to reject porter application' 
    }, 500);
  }
});

// Get All Stations
app.get('/make-server-233587fd/api/admin/stations', requireAdminAuth, async (c) => {
  try {
    const stations = await kv.get('railway_stations') || DEFAULT_STATIONS;
    return c.json(stations);
  } catch (error) {
    console.error('Get stations error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch stations' 
    }, 500);
  }
});

// Add New Station
app.post('/make-server-233587fd/api/admin/stations', requireAdminAuth, async (c) => {
  try {
    const { station_name, station_code, state } = await c.req.json();

    if (!station_name || !station_code || !state) {
      return c.json({ 
        success: false, 
        error: 'station_name, station_code, and state are required' 
      }, 400);
    }

    const stations = await kv.get('railway_stations') || DEFAULT_STATIONS;
    const newStationId = Math.max(...stations.map(s => s.station_id)) + 1;

    const newStation = {
      station_id: newStationId,
      station_name,
      station_code,
      state
    };

    stations.push(newStation);
    await kv.set('railway_stations', stations);

    return c.json({
      success: true,
      station_id: newStationId
    });

  } catch (error) {
    console.error('Add station error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to add station' 
    }, 500);
  }
});

// Get Live Porter Status
app.get('/make-server-233587fd/api/admin/monitoring/porters', requireAdminAuth, async (c) => {
  try {
    const allPorters = await kv.getByPrefix('porter_registration_') || [];
    const stations = await kv.get('railway_stations') || DEFAULT_STATIONS;
    const livePorters = [];

    for (const porter of allPorters) {
      if (porter.can_login) {
        const porterStatus = await kv.get(`porter_status_${porter.porter_reg_id}`) || {};
        const porterDashboard = await kv.get(`porter_dashboard_${porter.porter_reg_id}`) || {};
        const station = stations.find(s => s.station_id === porter.railway_station_id);

        livePorters.push({
          porter_reg_id: porter.porter_reg_id,
          full_name: porter.full_name,
          station_name: station?.station_name || 'Unknown',
          current_status: porterStatus.current_status || 'Available',
          last_active: porterStatus.last_active || porter.created_at,
          total_earnings: porterDashboard.total_earnings || 0
        });
      }
    }

    return c.json(livePorters);

  } catch (error) {
    console.error('Get live porters error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch live porter status' 
    }, 500);
  }
});

// Get Live Orders
app.get('/make-server-233587fd/api/admin/monitoring/live-orders', requireAdminAuth, async (c) => {
  try {
    const allBookings = await kv.getByPrefix('booking_') || [];
    const stations = await kv.get('railway_stations') || DEFAULT_STATIONS;
    const liveOrders = [];

    for (const booking of allBookings) {
      if (['Pending', 'Porter_Assigned', 'Confirmed', 'In_Progress'].includes(booking.booking_status)) {
        // Get user and porter names
        const userProfile = await kv.get(`user_profile_${booking.user_id}`) || {};
        let porterName = 'Not Assigned';
        
        if (booking.porter_id) {
          const porterReg = await kv.get(`porter_registration_${booking.porter_id}`) || {};
          porterName = porterReg.full_name || 'Unknown Porter';
        }

        const station = stations.find(s => s.station_id === booking.station_id);

        liveOrders.push({
          booking_id: booking.booking_id,
          user_name: userProfile.full_name || 'Unknown User',
          porter_name: porterName,
          station_name: station?.station_name || 'Unknown Station',
          booking_status: booking.booking_status,
          total_amount: booking.total_amount || 0,
          created_at: booking.created_at
        });
      }
    }

    return c.json(liveOrders);

  } catch (error) {
    console.error('Get live orders error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch live orders' 
    }, 500);
  }
});

// Get Booking Analytics
app.get('/make-server-233587fd/api/admin/analytics', requireAdminAuth, async (c) => {
  try {
    const period = c.req.query('period') || 'today';
    const allBookings = await kv.getByPrefix('booking_') || [];
    const allPorters = await kv.getByPrefix('porter_registration_') || [];

    // Filter bookings by period
    let filteredBookings = allBookings;
    const now = new Date();
    
    if (period === 'today') {
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      filteredBookings = allBookings.filter(b => 
        new Date(b.created_at) >= startOfDay
      );
    }

    const analytics = {
      total_bookings: filteredBookings.length,
      completed_bookings: filteredBookings.filter(b => b.booking_status === 'Completed').length,
      cancelled_bookings: filteredBookings.filter(b => b.booking_status === 'Cancelled').length,
      pending_bookings: filteredBookings.filter(b => 
        ['Pending', 'Porter_Assigned', 'Confirmed'].includes(b.booking_status)
      ).length,
      total_revenue: filteredBookings
        .filter(b => b.payment_status === 'Completed')
        .reduce((sum, b) => sum + (b.total_amount || 0), 0),
      active_porters: allPorters.filter(p => p.can_login).length
    };

    return c.json(analytics);

  } catch (error) {
    console.error('Get analytics error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch analytics' 
    }, 500);
  }
});

// Get Open Disputes (placeholder)
app.get('/make-server-233587fd/api/admin/disputes', requireAdminAuth, async (c) => {
  try {
    const status = c.req.query('status') || 'open';
    
    // Placeholder implementation - in real app, you'd have a disputes table
    const disputes = await kv.get('open_disputes') || [];
    
    return c.json(disputes.filter(d => d.status === status));

  } catch (error) {
    console.error('Get disputes error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch disputes' 
    }, 500);
  }
});

// ============= 4. BOOKING & CHOOSE PORTER APIs =============

// Get Available Porters for Station with Filters
app.get('/make-server-233587fd/api/porters/available', async (c) => {
  try {
    const station_id = parseInt(c.req.query('station_id'));
    const rating_filter = parseFloat(c.req.query('rating_filter')) || 0;
    const language_filter = c.req.query('language_filter');
    const sort_by = c.req.query('sort_by') || 'rating';

    if (!station_id) {
      return c.json({ 
        success: false, 
        error: 'station_id parameter is required' 
      }, 400);
    }

    // Get all approved porters for the station
    const allPorters = await kv.getByPrefix('porter_registration_') || [];
    const availablePorters = [];

    for (const porter of allPorters) {
      if (porter.railway_station_id === station_id && porter.can_login) {
        const porterStatus = await kv.get(`porter_status_${porter.porter_reg_id}`);
        
        if (porterStatus && ['Available', 'Unassigned'].includes(porterStatus.current_status)) {
          // Rating filter
          if (rating_filter > 0 && porterStatus.rating < rating_filter) {
            continue;
          }

          // Language filter
          if (language_filter && porterStatus.languages_spoken) {
            const requestedLanguages = language_filter.split(',').map(l => l.trim());
            const hasLanguage = requestedLanguages.some(lang => 
              porterStatus.languages_spoken.includes(lang)
            );
            if (!hasLanguage) {
              continue;
            }
          }

          availablePorters.push({
            porter_reg_id: porter.porter_reg_id,
            full_name: porter.full_name,
            phone_number: porter.phone_number,
            current_status: porterStatus.current_status,
            languages_spoken: porterStatus.languages_spoken || ['Hindi'],
            rating: porterStatus.rating || 4.0,
            total_reviews: porterStatus.total_reviews || 0
          });
        }
      }
    }

    // Sort porters
    if (sort_by === 'rating') {
      availablePorters.sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.total_reviews - a.total_reviews;
      });
    }

    return c.json(availablePorters);

  } catch (error) {
    console.error('Get available porters error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch available porters' 
    }, 500);
  }
});

// Create New Booking
app.post('/make-server-233587fd/api/bookings/create', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    if (!accessToken) {
      return c.json({ 
        success: false, 
        error: 'Authorization token required' 
      }, 401);
    }

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user?.id) {
      return c.json({ 
        success: false, 
        error: 'Unauthorized' 
      }, 401);
    }

    const bookingData = await c.req.json();
    const {
      station_id, train_no, coach_no, seat_no, from_location, to_location,
      luggage_pieces, contact_number, special_instructions, luggage_charge,
      delivery_charge, platform_fee, tip_amount, total_amount, payment_method
    } = bookingData;

    if (!station_id || !total_amount || !contact_number) {
      return c.json({ 
        success: false, 
        error: 'Required fields: station_id, total_amount, contact_number' 
      }, 400);
    }

    const bookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const booking = {
      booking_id: bookingId,
      user_id: user.id,
      station_id,
      train_no: train_no || '',
      coach_no: coach_no || '',
      seat_no: seat_no || '',
      from_location: from_location || '',
      to_location: to_location || '',
      luggage_pieces: luggage_pieces || 1,
      contact_number,
      special_instructions: special_instructions || '',
      luggage_charge: luggage_charge || 0,
      delivery_charge: delivery_charge || 40,
      platform_fee: platform_fee || 25,
      tip_amount: tip_amount || 0,
      total_amount,
      payment_method: payment_method || 'UPI',
      booking_status: 'Pending',
      payment_status: 'Pending',
      created_at: new Date().toISOString(),
      porter_id: null,
      porter_response: null
    };

    await kv.set(`booking_${bookingId}`, booking);

    return c.json({
      success: true,
      booking_id: bookingId,
      message: 'Booking created'
    });

  } catch (error) {
    console.error('Create booking error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to create booking' 
    }, 500);
  }
});

// Assign Porter to Booking
app.post('/make-server-233587fd/api/bookings/:booking_id/assign-porter', async (c) => {
  try {
    const bookingId = c.req.param('booking_id');
    const { porter_id } = await c.req.json();

    if (!porter_id) {
      return c.json({ 
        success: false, 
        error: 'porter_id is required' 
      }, 400);
    }

    const booking = await kv.get(`booking_${bookingId}`);
    if (!booking) {
      return c.json({ 
        success: false, 
        error: 'Booking not found' 
      }, 404);
    }

    // Check porter availability
    const porterStatus = await kv.get(`porter_status_${porter_id}`);
    if (!porterStatus || !['Available', 'Unassigned'].includes(porterStatus.current_status)) {
      return c.json({ 
        success: false, 
        error: 'PORTER_NOT_AVAILABLE',
        message: 'Porter was booked by another user'
      }, 409);
    }

    // Assign porter to booking
    booking.porter_id = porter_id;
    booking.booking_status = 'Porter_Assigned';
    booking.porter_assigned_at = new Date().toISOString();

    // Update porter status
    porterStatus.current_status = 'Assigned';
    porterStatus.last_active = new Date().toISOString();

    await kv.set(`booking_${bookingId}`, booking);
    await kv.set(`porter_status_${porter_id}`, porterStatus);

    // Start 2-minute timeout
    startPorterTimeout(bookingId, porter_id);

    return c.json({
      success: true,
      message: 'Porter assigned, waiting for response'
    });

  } catch (error) {
    console.error('Assign porter error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to assign porter' 
    }, 500);
  }
});

// Porter Response to Booking
app.put('/make-server-233587fd/api/bookings/:booking_id/porter-response', requirePorterAuth, async (c) => {
  try {
    const bookingId = c.req.param('booking_id');
    const porterId = c.get('porterId');
    const { response } = await c.req.json();

    if (!['Accept', 'Decline'].includes(response)) {
      return c.json({ 
        success: false, 
        error: 'Invalid response. Use Accept or Decline' 
      }, 400);
    }

    const booking = await kv.get(`booking_${bookingId}`);
    if (!booking) {
      return c.json({ 
        success: false, 
        error: 'Booking not found' 
      }, 404);
    }

    if (booking.porter_id !== porterId) {
      return c.json({ 
        success: false, 
        error: 'Booking not assigned to you' 
      }, 403);
    }

    if (response === 'Accept') {
      booking.porter_response = 'Accept';
      booking.booking_status = 'Confirmed';
      booking.confirmed_at = new Date().toISOString();

      // Clear timeout
      if (porterTimeouts.has(bookingId)) {
        clearTimeout(porterTimeouts.get(bookingId));
        porterTimeouts.delete(bookingId);
      }

      await kv.set(`booking_${bookingId}`, booking);

      return c.json({
        success: true,
        message: 'Booking confirmed'
      });

    } else { // Decline
      booking.porter_id = null;
      booking.booking_status = 'Pending';
      booking.porter_response = 'Decline';

      // Update porter status to available
      const porterStatus = await kv.get(`porter_status_${porterId}`) || {};
      porterStatus.current_status = 'Available';
      porterStatus.last_active = new Date().toISOString();
      await kv.set(`porter_status_${porterId}`, porterStatus);

      // Update dashboard rejected orders
      const dashboard = await kv.get(`porter_dashboard_${porterId}`) || { rejected_orders: 0 };
      dashboard.rejected_orders += 1;
      await kv.set(`porter_dashboard_${porterId}`, dashboard);

      // Clear timeout
      if (porterTimeouts.has(bookingId)) {
        clearTimeout(porterTimeouts.get(bookingId));
        porterTimeouts.delete(bookingId);
      }

      await kv.set(`booking_${bookingId}`, booking);

      return c.json({
        success: true,
        message: 'Porter declined, showing alternatives'
      });
    }

  } catch (error) {
    console.error('Porter response error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to process porter response' 
    }, 500);
  }
});

// Porter Views Current Order Details
app.get('/make-server-233587fd/api/porters/:porter_id/current-order', requirePorterAuth, async (c) => {
  try {
    const porterId = c.req.param('porter_id');
    const authenticatedPorterId = c.get('porterId');

    if (porterId !== authenticatedPorterId) {
      return c.json({ 
        success: false, 
        error: 'Unauthorized access' 
      }, 403);
    }

    // Find current active booking for this porter
    const allBookings = await kv.getByPrefix('booking_') || [];
    const currentBooking = allBookings.find(b => 
      b.porter_id === porterId && 
      ['Confirmed', 'In_Progress'].includes(b.booking_status)
    );

    if (!currentBooking) {
      return c.json({ 
        success: false, 
        message: 'No current order found' 
      }, 404);
    }

    // Get user details
    const userProfile = await kv.get(`user_profile_${currentBooking.user_id}`) || {};

    return c.json({
      success: true,
      booking_id: currentBooking.booking_id,
      user_name: userProfile.full_name || 'Unknown User',
      phone_number: currentBooking.contact_number,
      train_no: currentBooking.train_no,
      coach_no: currentBooking.coach_no,
      seat_no: currentBooking.seat_no,
      from_location: currentBooking.from_location,
      to_location: currentBooking.to_location,
      total_amount: currentBooking.total_amount,
      payment_method: currentBooking.payment_method,
      breakdown: {
        luggage_charge: currentBooking.luggage_charge,
        delivery_charge: currentBooking.delivery_charge,
        platform_fee: currentBooking.platform_fee,
        tip_amount: currentBooking.tip_amount
      },
      special_instructions: currentBooking.special_instructions
    });

  } catch (error) {
    console.error('Get current order error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to fetch current order' 
    }, 500);
  }
});

// ============= 5. PAYMENT APIs =============

// Initiate UPI Payment
app.post('/make-server-233587fd/api/payments/upi/initiate', async (c) => {
  try {
    const { booking_id, total_amount, selected_upi_app } = await c.req.json();

    if (!booking_id || !total_amount) {
      return c.json({ 
        success: false, 
        error: 'booking_id and total_amount are required' 
      }, 400);
    }

    const booking = await kv.get(`booking_${booking_id}`);
    if (!booking) {
      return c.json({ 
        success: false, 
        error: 'Booking not found' 
      }, 404);
    }

    const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Generate UPI URL
    const upiUrl = `upi://pay?pa=merchant@upi&pn=RailPorter&am=${total_amount}&cu=INR&tn=Booking${booking_id}&tr=${transactionId}`;

    // Store transaction details
    await kv.set(`transaction_${transactionId}`, {
      transaction_id: transactionId,
      booking_id,
      total_amount,
      selected_upi_app: selected_upi_app || 'phonepe',
      payment_status: 'Pending',
      created_at: new Date().toISOString()
    });

    return c.json({
      success: true,
      upi_url: upiUrl,
      transaction_id: transactionId
    });

  } catch (error) {
    console.error('Initiate UPI payment error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to initiate payment' 
    }, 500);
  }
});

// Verify Payment Status
app.get('/make-server-233587fd/api/payments/:transaction_id/verify', async (c) => {
  try {
    const transactionId = c.req.param('transaction_id');

    const transaction = await kv.get(`transaction_${transactionId}`);
    if (!transaction) {
      return c.json({ 
        success: false, 
        error: 'Transaction not found' 
      }, 404);
    }

    // In real implementation, you would verify with payment gateway
    // For demo, we'll simulate a successful payment after some time
    const timeSinceCreation = Date.now() - new Date(transaction.created_at).getTime();
    const paymentStatus = timeSinceCreation > 30000 ? 'Completed' : 'Pending'; // 30 seconds delay

    // Update transaction status
    transaction.payment_status = paymentStatus;
    transaction.verified_at = new Date().toISOString();
    await kv.set(`transaction_${transactionId}`, transaction);

    // Update booking payment status if completed
    if (paymentStatus === 'Completed') {
      const booking = await kv.get(`booking_${transaction.booking_id}`);
      if (booking) {
        booking.payment_status = 'Completed';
        booking.upi_transaction_id = transactionId;
        await kv.set(`booking_${transaction.booking_id}`, booking);
      }
    }

    return c.json({
      success: true,
      payment_status: paymentStatus,
      booking_id: transaction.booking_id,
      amount: transaction.total_amount,
      timestamp: transaction.verified_at || transaction.created_at
    });

  } catch (error) {
    console.error('Verify payment error:', error);
    return c.json({ 
      success: false, 
      error: 'Failed to verify payment' 
    }, 500);
  }
});

// Start the server
Deno.serve(app.fetch);