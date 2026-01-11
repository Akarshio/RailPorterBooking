import React, { useState, useEffect } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  ArrowLeft, UserCheck, Star, Phone, MapPin, Clock, DollarSign, 
  TrendingUp, Package, CheckCircle, XCircle, AlertCircle, Upload 
} from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { RailPorterAPI, AuthStorage } from '../utils/api';
import { toast } from 'sonner@2.0.3';

interface PorterAppProps {
  onBack: () => void;
}

interface Station {
  station_id: number;
  station_name: string;
  station_code: string;
  state: string;
}

interface DashboardData {
  total_earnings: number;
  completed_orders: number;
  rejected_orders: number;
  current_rating: number;
  total_reviews: number;
  current_status: string;
}

interface CurrentOrder {
  booking_id: string;
  user_name: string;
  phone_number: string;
  train_no: string;
  coach_no: string;
  seat_no: string;
  from_location: string;
  to_location: string;
  total_amount: number;
  payment_method: string;
  breakdown: {
    luggage_charge: number;
    delivery_charge: number;
    platform_fee: number;
    tip_amount: number;
  };
  special_instructions: string;
}

export function PorterApp({ onBack }: PorterAppProps) {
  const [currentView, setCurrentView] = useState<'auth' | 'main'>('auth');
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [porter, setPorter] = useState<any>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [currentOrder, setCurrentOrder] = useState<CurrentOrder | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Form states
  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
    full_name: '',
    phone_number: '',
    railway_station_id: '',
    address: '',
    aadhaar_card_image: '',
    coolie_licence_image: ''
  });

  // Check for existing auth on mount
  useEffect(() => {
    const { token, porter: porterData } = AuthStorage.getPorterAuth();
    if (token && porterData) {
      setPorter(porterData);
      setCurrentView('main');
      loadDashboard();
      loadCurrentOrder();
    }
  }, []);

  // Load stations
  useEffect(() => {
    loadStations();
  }, []);

  const loadStations = async () => {
    try {
      const response = await RailPorterAPI.getStations();
      setStations(response);
    } catch (error) {
      console.error('Failed to load stations:', error);
      // Use default stations from our comprehensive list
      setStations([
        { station_id: 1, station_name: "VADODARA JN", station_code: "BRC", state: "Gujarat" },
        { station_id: 2, station_name: "AHMEDABAD JN", station_code: "ADI", state: "Gujarat" },
        { station_id: 3, station_name: "MUMBAI CENTRAL", station_code: "BCT", state: "Maharashtra" },
        { station_id: 4, station_name: "NEW DELHI", station_code: "NDLS", state: "Delhi" },
        { station_id: 5, station_name: "CHENNAI CENTRAL", station_code: "MAS", state: "Tamil Nadu" },
        { station_id: 6, station_name: "BANGALORE CITY", station_code: "SBC", state: "Karnataka" },
        { station_id: 7, station_name: "PUNE JN", station_code: "PUNE", state: "Maharashtra" },
        { station_id: 8, station_name: "HYDERABAD", station_code: "HYB", state: "Telangana" },
        { station_id: 9, station_name: "JAIPUR", station_code: "JP", state: "Rajasthan" },
        { station_id: 10, station_name: "HOWRAH JN", station_code: "HWH", state: "West Bengal" }
      ]);
    }
  };

  const loadDashboard = async () => {
    const { token, porter: porterData } = AuthStorage.getPorterAuth();
    if (!token || !porterData) return;

    try {
      const response = await RailPorterAPI.getPorterDashboard(porterData.id, token);
      setDashboardData(response);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    }
  };

  const loadCurrentOrder = async () => {
    const { token, porter: porterData } = AuthStorage.getPorterAuth();
    if (!token || !porterData) return;

    try {
      const response = await RailPorterAPI.getPorterCurrentOrder(porterData.id, token);
      setCurrentOrder(response);
    } catch (error) {
      console.log('No current order found');
      setCurrentOrder(null);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (isLogin) {
        const response = await RailPorterAPI.porterLogin({
          email: authForm.email,
          password: authForm.password
        });

        if (response.success) {
          AuthStorage.setPorterAuth(response.token, response.porter);
          setPorter(response.porter);
          setCurrentView('main');
          toast.success('Login successful!');
          loadDashboard();
          loadCurrentOrder();
        }
      } else {
        const response = await RailPorterAPI.porterRegister({
          email: authForm.email,
          password: authForm.password,
          full_name: authForm.full_name,
          phone_number: authForm.phone_number,
          railway_station_id: parseInt(authForm.railway_station_id),
          address: authForm.address,
          aadhaar_card_image: authForm.aadhaar_card_image,
          coolie_licence_image: authForm.coolie_licence_image
        });

        if (response.success) {
          toast.success('Registration submitted for admin approval!');
          setIsLogin(true);
        }
      }
    } catch (error: any) {
      toast.error(error.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    AuthStorage.clearPorterAuth();
    setPorter(null);
    setCurrentView('auth');
    setDashboardData(null);
    setCurrentOrder(null);
  };

  const updatePorterStatus = async (status: string) => {
    const { token, porter: porterData } = AuthStorage.getPorterAuth();
    if (!token || !porterData) return;

    setIsLoading(true);
    try {
      const response = await RailPorterAPI.updatePorterStatus(porterData.id, status, token);
      if (response.success) {
        toast.success('Status updated successfully');
        setPorter({ ...porterData, status });
        loadDashboard();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status');
    } finally {
      setIsLoading(false);
    }
  };

  const respondToBooking = async (response: 'Accept' | 'Decline') => {
    if (!currentOrder) return;

    const { token } = AuthStorage.getPorterAuth();
    if (!token) return;

    setIsLoading(true);
    try {
      const result = await RailPorterAPI.porterResponseToBooking(currentOrder.booking_id, response, token);
      if (result.success) {
        toast.success(result.message);
        if (response === 'Accept') {
          setActiveTab('current-order');
        } else {
          setCurrentOrder(null);
        }
        loadDashboard();
      }
    } catch (error: any) {
      toast.error(error.message || `Failed to ${response.toLowerCase()} booking`);
    } finally {
      setIsLoading(false);
    }
  };

  if (currentView === 'auth') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-indigo-50 p-6">
        <div className="max-w-md mx-auto">
          <Button variant="ghost" onClick={onBack} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>

          <Card className="p-8">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <UserCheck className="h-8 w-8 text-purple-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800">Porter {isLogin ? 'Login' : 'Registration'}</h2>
              <p className="text-gray-600 mt-2">
                {isLogin ? 'Welcome back! Please login to continue.' : 'Apply to become a porter. Admin approval required.'}
              </p>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="Enter your email"
                  required
                />
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="Enter your password"
                  required
                />
              </div>

              {!isLogin && (
                <>
                  <div>
                    <Label htmlFor="full_name">Full Name</Label>
                    <Input
                      id="full_name"
                      value={authForm.full_name}
                      onChange={(e) => setAuthForm({ ...authForm, full_name: e.target.value })}
                      placeholder="Enter your full name"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="phone_number">Phone Number</Label>
                    <Input
                      id="phone_number"
                      value={authForm.phone_number}
                      onChange={(e) => setAuthForm({ ...authForm, phone_number: e.target.value })}
                      placeholder="+91 9876543210"
                      required
                    />
                  </div>

                  <div>
                    <Label>Railway Station</Label>
                    <Select 
                      onValueChange={(value) => setAuthForm({ ...authForm, railway_station_id: value })}
                      value={authForm.railway_station_id}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select your station" />
                      </SelectTrigger>
                      <SelectContent>
                        {stations.map((station) => (
                          <SelectItem key={station.station_id} value={station.station_id.toString()}>
                            {station.station_name} ({station.station_code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="address">Address</Label>
                    <Textarea
                      id="address"
                      value={authForm.address}
                      onChange={(e) => setAuthForm({ ...authForm, address: e.target.value })}
                      placeholder="Enter your address"
                      rows={2}
                      required
                    />
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="aadhaar">Aadhaar Card Image URL (Optional)</Label>
                      <Input
                        id="aadhaar"
                        value={authForm.aadhaar_card_image}
                        onChange={(e) => setAuthForm({ ...authForm, aadhaar_card_image: e.target.value })}
                        placeholder="Upload Aadhaar card image URL"
                      />
                    </div>

                    <div>
                      <Label htmlFor="licence">Coolie License Image URL (Optional)</Label>
                      <Input
                        id="licence"
                        value={authForm.coolie_licence_image}
                        onChange={(e) => setAuthForm({ ...authForm, coolie_licence_image: e.target.value })}
                        placeholder="Upload coolie license image URL"
                      />
                    </div>

                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        Your application will be reviewed by admin. You can login only after approval.
                      </AlertDescription>
                    </Alert>
                  </div>
                </>
              )}

              <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700" disabled={isLoading}>
                {isLoading ? 'Please wait...' : (isLogin ? 'Login' : 'Submit Application')}
              </Button>

              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => setIsLogin(!isLogin)}
                  className="text-purple-600 hover:underline text-sm"
                >
                  {isLogin ? "Need to register? Apply here" : "Already registered? Login"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-indigo-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
          
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">Welcome, {porter.full_name}</span>
            <Badge variant="secondary">
              {stations.find(s => s.station_id === porter.railway_station_id)?.station_name}
            </Badge>
            <Button variant="outline" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </div>

        <Card className="p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <UserCheck className="h-8 w-8 text-purple-600" />
            <h1 className="text-2xl font-bold">Porter Dashboard</h1>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
              <TabsTrigger value="current-order">Current Order</TabsTrigger>
              <TabsTrigger value="status">Status & Settings</TabsTrigger>
              <TabsTrigger value="history">Order History</TabsTrigger>
            </TabsList>

            {/* Dashboard */}
            <TabsContent value="dashboard" className="space-y-6">
              {dashboardData && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <DollarSign className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Total Earnings</p>
                        <p className="text-xl font-bold">₹{dashboardData.total_earnings}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <Package className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Completed Orders</p>
                        <p className="text-xl font-bold">{dashboardData.completed_orders}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                        <Star className="h-5 w-5 text-yellow-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Current Rating</p>
                        <p className="text-xl font-bold">{dashboardData.current_rating}/5</p>
                        <p className="text-xs text-gray-500">({dashboardData.total_reviews} reviews)</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                        <TrendingUp className="h-5 w-5 text-purple-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Status</p>
                        <Badge variant={dashboardData.current_status === 'Available' ? 'default' : 'secondary'}>
                          {dashboardData.current_status}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Recent Performance</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span>Completed Orders</span>
                      <span className="font-semibold">{dashboardData?.completed_orders || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rejected Orders</span>
                      <span className="font-semibold text-red-600">{dashboardData?.rejected_orders || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Success Rate</span>
                      <span className="font-semibold text-green-600">
                        {dashboardData ? 
                          Math.round((dashboardData.completed_orders / (dashboardData.completed_orders + dashboardData.rejected_orders || 1)) * 100) 
                          : 100}%
                      </span>
                    </div>
                  </div>
                </Card>

                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Porter Information</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span>Name:</span>
                      <span className="font-semibold">{porter.full_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Phone:</span>
                      <span className="font-semibold">{porter.phone_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Station:</span>
                      <span className="font-semibold">
                        {stations.find(s => s.station_id === porter.railway_station_id)?.station_name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Status:</span>
                      <Badge variant={porter.status === 'Available' ? 'default' : 'secondary'}>
                        {porter.status || 'Available'}
                      </Badge>
                    </div>
                  </div>
                </Card>
              </div>
            </TabsContent>

            {/* Current Order */}
            <TabsContent value="current-order" className="space-y-6">
              {currentOrder ? (
                <Card className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-semibold">Current Order</h3>
                    <Badge className="bg-blue-600">Active</Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold mb-2">Customer Details</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4 text-gray-400" />
                            <span>{currentOrder.user_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-gray-400" />
                            <span>{currentOrder.phone_number}</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <h4 className="font-semibold mb-2">Journey Details</h4>
                        <div className="space-y-2 text-sm">
                          {currentOrder.train_no && (
                            <div>Train: <span className="font-semibold">{currentOrder.train_no}</span></div>
                          )}
                          {currentOrder.coach_no && (
                            <div>Coach: <span className="font-semibold">{currentOrder.coach_no}</span></div>
                          )}
                          {currentOrder.seat_no && (
                            <div>Seat: <span className="font-semibold">{currentOrder.seat_no}</span></div>
                          )}
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-gray-400" />
                            <span>{currentOrder.from_location} → {currentOrder.to_location}</span>
                          </div>
                        </div>
                      </div>

                      {currentOrder.special_instructions && (
                        <div>
                          <h4 className="font-semibold mb-2">Special Instructions</h4>
                          <p className="text-sm bg-yellow-50 p-3 rounded border border-yellow-200">
                            {currentOrder.special_instructions}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold mb-2">Payment Details</h4>
                        <div className="bg-gray-50 p-4 rounded border space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>Luggage Charge</span>
                            <span>₹{currentOrder.breakdown.luggage_charge}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Delivery Charge</span>
                            <span>₹{currentOrder.breakdown.delivery_charge}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Platform Fee</span>
                            <span>₹{currentOrder.breakdown.platform_fee}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Tip Amount</span>
                            <span>₹{currentOrder.breakdown.tip_amount}</span>
                          </div>
                          <hr />
                          <div className="flex justify-between font-semibold">
                            <span>Total Amount</span>
                            <span>₹{currentOrder.total_amount}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Payment Method</span>
                            <span className="font-semibold">{currentOrder.payment_method}</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <Button 
                          onClick={() => respondToBooking('Accept')}
                          disabled={isLoading}
                          className="w-full bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Accept Order
                        </Button>
                        <Button 
                          onClick={() => respondToBooking('Decline')}
                          disabled={isLoading}
                          variant="destructive"
                          className="w-full"
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Decline Order
                        </Button>
                      </div>

                      <Alert>
                        <Clock className="h-4 w-4" />
                        <AlertDescription>
                          You have 2 minutes to respond to this booking request.
                        </AlertDescription>
                      </Alert>
                    </div>
                  </div>
                </Card>
              ) : (
                <Card className="p-8 text-center">
                  <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-600 mb-2">No Current Orders</h3>
                  <p className="text-gray-500 mb-4">
                    You don't have any active orders right now. Make sure your status is set to "Available" to receive new bookings.
                  </p>
                  <Button 
                    onClick={() => setActiveTab('status')}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    Check Status Settings
                  </Button>
                </Card>
              )}
            </TabsContent>

            {/* Status & Settings */}
            <TabsContent value="status" className="space-y-6">
              <Card className="p-6">
                <h3 className="font-semibold mb-4">Porter Status Management</h3>
                <div className="space-y-4">
                  <div>
                    <Label>Current Status</Label>
                    <div className="flex gap-3 mt-2">
                      <Button
                        variant={porter.status === 'Available' ? 'default' : 'outline'}
                        onClick={() => updatePorterStatus('Available')}
                        disabled={isLoading}
                        className="flex items-center gap-2"
                      >
                        <CheckCircle className="h-4 w-4" />
                        Available
                      </Button>
                      <Button
                        variant={porter.status === 'On_Break' ? 'default' : 'outline'}
                        onClick={() => updatePorterStatus('On_Break')}
                        disabled={isLoading}
                        className="flex items-center gap-2"
                      >
                        <Clock className="h-4 w-4" />
                        On Break
                      </Button>
                      <Button
                        variant={porter.status === 'Off_Duty' ? 'default' : 'outline'}
                        onClick={() => updatePorterStatus('Off_Duty')}
                        disabled={isLoading}
                        className="flex items-center gap-2"
                      >
                        <XCircle className="h-4 w-4" />
                        Off Duty
                      </Button>
                    </div>
                  </div>

                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      Set your status to "Available" to receive new booking requests. 
                      Use "On Break" for short breaks and "Off Duty" when you're done for the day.
                    </AlertDescription>
                  </Alert>
                </div>
              </Card>

              <Card className="p-6">
                <h3 className="font-semibold mb-4">Profile Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <Label>Full Name</Label>
                      <Input value={porter.full_name} disabled />
                    </div>
                    <div>
                      <Label>Phone Number</Label>
                      <Input value={porter.phone_number} disabled />
                    </div>
                    <div>
                      <Label>Email</Label>
                      <Input value={porter.email} disabled />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <Label>Railway Station</Label>
                      <Input 
                        value={stations.find(s => s.station_id === porter.railway_station_id)?.station_name || 'Unknown'} 
                        disabled 
                      />
                    </div>
                    <div>
                      <Label>Current Rating</Label>
                      <div className="flex items-center gap-2">
                        <Star className="h-4 w-4 text-yellow-400 fill-current" />
                        <span>{dashboardData?.current_rating || 4.0}/5</span>
                        <span className="text-sm text-gray-500">
                          ({dashboardData?.total_reviews || 0} reviews)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <Alert className="mt-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Profile information can only be updated by contacting admin. 
                    Your rating is automatically calculated based on customer feedback.
                  </AlertDescription>
                </Alert>
              </Card>
            </TabsContent>

            {/* Order History */}
            <TabsContent value="history" className="space-y-6">
              <Card className="p-6">
                <h3 className="font-semibold mb-4">Order History</h3>
                
                <div className="text-center py-8">
                  <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <h4 className="text-lg font-semibold text-gray-600 mb-2">Order History Coming Soon</h4>
                  <p className="text-gray-500">
                    This feature will show your complete order history with customer feedback and earnings details.
                  </p>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}