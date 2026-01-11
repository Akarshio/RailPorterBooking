import React, { useState, useEffect } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { AlertCircle, ArrowLeft, Train, Star, Phone, MapPin, Clock, CreditCard, Users } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { RailPorterAPI, AuthStorage } from '../utils/api';
import { toast } from 'sonner@2.0.3';

interface CustomerAppProps {
  onBack: () => void;
}

interface Station {
  station_id: number;
  station_name: string;
  station_code: string;
  state: string;
}

interface Porter {
  porter_reg_id: string;
  full_name: string;
  phone_number: string;
  current_status: string;
  languages_spoken: string[];
  rating: number;
  total_reviews: number;
}

export function CustomerApp({ onBack }: CustomerAppProps) {
  const [currentView, setCurrentView] = useState<'auth' | 'main'>('auth');
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [selectedStation, setSelectedStation] = useState<number | null>(null);
  const [availablePorters, setAvailablePorters] = useState<Porter[]>([]);
  const [selectedPorter, setSelectedPorter] = useState<Porter | null>(null);
  const [bookingStep, setBookingStep] = useState<'details' | 'porter' | 'payment' | 'success'>('details');

  // Form states
  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
    full_name: '',
    phone_number: '',
    address: ''
  });

  const [bookingForm, setBookingForm] = useState({
    train_no: '',
    coach_no: '',
    seat_no: '',
    from_location: 'Platform',
    to_location: 'Exit Gate',
    luggage_pieces: 1,
    contact_number: '',
    special_instructions: '',
    luggage_charge: 50,
    delivery_charge: 40,
    platform_fee: 25,
    tip_amount: 20,
    payment_method: 'UPI'
  });

  const [porterFilters, setPorterFilters] = useState({
    rating_filter: 4,
    language_filter: '',
    sort_by: 'rating'
  });

  // Check for existing auth on mount
  useEffect(() => {
    const { token, user: userData } = AuthStorage.getUserAuth();
    if (token && userData) {
      setUser(userData);
      setCurrentView('main');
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

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (isLogin) {
        const response = await RailPorterAPI.userLogin({
          email: authForm.email,
          password: authForm.password
        });

        if (response.success) {
          AuthStorage.setUserAuth(response.token, response.user);
          setUser(response.user);
          setCurrentView('main');
          toast.success('Login successful!');
        }
      } else {
        const response = await RailPorterAPI.userRegister({
          email: authForm.email,
          password: authForm.password,
          full_name: authForm.full_name,
          phone_number: authForm.phone_number,
          address: authForm.address
        });

        if (response.success) {
          toast.success('Registration successful! Please login.');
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
    AuthStorage.clearUserAuth();
    setUser(null);
    setCurrentView('auth');
    setBookingStep('details');
    setSelectedPorter(null);
    setSelectedStation(null);
  };

  const loadAvailablePorters = async () => {
    if (!selectedStation) return;

    setIsLoading(true);
    try {
      const response = await RailPorterAPI.getAvailablePorters({
        station_id: selectedStation,
        ...porterFilters
      });

      setAvailablePorters(response);
    } catch (error: any) {
      toast.error('Failed to load available porters');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const createBooking = async () => {
    if (!selectedStation) {
      toast.error('Please select a station');
      return;
    }

    const { token } = AuthStorage.getUserAuth();
    if (!token) {
      toast.error('Please login first');
      return;
    }

    setIsLoading(true);
    try {
      const totalAmount = bookingForm.luggage_charge + bookingForm.delivery_charge + 
                         bookingForm.platform_fee + bookingForm.tip_amount;

      const bookingData = {
        ...bookingForm,
        station_id: selectedStation,
        total_amount: totalAmount,
        contact_number: bookingForm.contact_number || user.phone_number
      };

      const response = await RailPorterAPI.createBooking(bookingData, token);
      
      if (response.success) {
        if (selectedPorter) {
          // Assign specific porter
          try {
            await RailPorterAPI.assignPorterToBooking(response.booking_id, selectedPorter.porter_reg_id);
            toast.success('Booking created and porter assigned!');
          } catch (error) {
            toast.warning('Booking created but porter assignment failed. We will find another porter.');
          }
        } else {
          toast.success('Booking created successfully!');
        }
        
        setBookingStep('success');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create booking');
    } finally {
      setIsLoading(false);
    }
  };

  if (currentView === 'auth') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-6">
        <div className="max-w-md mx-auto">
          <Button variant="ghost" onClick={onBack} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>

          <Card className="p-8">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800">Customer {isLogin ? 'Login' : 'Register'}</h2>
              <p className="text-gray-600 mt-2">
                {isLogin ? 'Welcome back! Please login to continue.' : 'Create your account to book porters.'}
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
                    <Label htmlFor="address">Address (Optional)</Label>
                    <Textarea
                      id="address"
                      value={authForm.address}
                      onChange={(e) => setAuthForm({ ...authForm, address: e.target.value })}
                      placeholder="Enter your address"
                      rows={2}
                    />
                  </div>
                </>
              )}

              <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
                {isLoading ? 'Please wait...' : (isLogin ? 'Login' : 'Register')}
              </Button>

              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => setIsLogin(!isLogin)}
                  className="text-blue-600 hover:underline text-sm"
                >
                  {isLogin ? "Don't have an account? Register" : "Already have an account? Login"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
          
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">Welcome, {user.full_name}</span>
            <Button variant="outline" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </div>

        <Card className="p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <Train className="h-8 w-8 text-blue-600" />
            <h1 className="text-2xl font-bold">Book Porter Service</h1>
          </div>

          <Tabs value={bookingStep} className="space-y-6">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="details" disabled={bookingStep !== 'details'}>
                Booking Details
              </TabsTrigger>
              <TabsTrigger value="porter" disabled={bookingStep !== 'porter'}>
                Choose Porter
              </TabsTrigger>
              <TabsTrigger value="payment" disabled={bookingStep !== 'payment'}>
                Payment
              </TabsTrigger>
              <TabsTrigger value="success" disabled={bookingStep !== 'success'}>
                Success
              </TabsTrigger>
            </TabsList>

            {/* Booking Details */}
            <TabsContent value="details" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label>Railway Station</Label>
                    <Select 
                      onValueChange={(value) => setSelectedStation(parseInt(value))}
                      value={selectedStation?.toString()}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select railway station" />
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

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label>Train No. (Optional)</Label>
                      <Input
                        value={bookingForm.train_no}
                        onChange={(e) => setBookingForm({ ...bookingForm, train_no: e.target.value })}
                        placeholder="12345"
                      />
                    </div>
                    <div>
                      <Label>Coach (Optional)</Label>
                      <Input
                        value={bookingForm.coach_no}
                        onChange={(e) => setBookingForm({ ...bookingForm, coach_no: e.target.value })}
                        placeholder="S1"
                      />
                    </div>
                    <div>
                      <Label>Seat (Optional)</Label>
                      <Input
                        value={bookingForm.seat_no}
                        onChange={(e) => setBookingForm({ ...bookingForm, seat_no: e.target.value })}
                        placeholder="45"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>From Location</Label>
                      <Input
                        value={bookingForm.from_location}
                        onChange={(e) => setBookingForm({ ...bookingForm, from_location: e.target.value })}
                        placeholder="Platform 1"
                      />
                    </div>
                    <div>
                      <Label>To Location</Label>
                      <Input
                        value={bookingForm.to_location}
                        onChange={(e) => setBookingForm({ ...bookingForm, to_location: e.target.value })}
                        placeholder="Exit Gate"
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Contact Number</Label>
                    <Input
                      value={bookingForm.contact_number}
                      onChange={(e) => setBookingForm({ ...bookingForm, contact_number: e.target.value })}
                      placeholder={user.phone_number || "Enter contact number"}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Number of Luggage Pieces</Label>
                    <Input
                      type="number"
                      min="1"
                      value={bookingForm.luggage_pieces}
                      onChange={(e) => setBookingForm({ ...bookingForm, luggage_pieces: parseInt(e.target.value) })}
                    />
                  </div>

                  <div>
                    <Label>Special Instructions (Optional)</Label>
                    <Textarea
                      value={bookingForm.special_instructions}
                      onChange={(e) => setBookingForm({ ...bookingForm, special_instructions: e.target.value })}
                      placeholder="Heavy luggage, fragile items, etc."
                      rows={3}
                    />
                  </div>

                  {/* Price Breakdown */}
                  <Card className="p-4 bg-gray-50">
                    <h4 className="font-semibold mb-3">Price Breakdown</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Luggage Charge</span>
                        <span>₹{bookingForm.luggage_charge}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Delivery Charge</span>
                        <span>₹{bookingForm.delivery_charge}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Platform Fee</span>
                        <span>₹{bookingForm.platform_fee}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tip Amount</span>
                        <span>₹{bookingForm.tip_amount}</span>
                      </div>
                      <hr />
                      <div className="flex justify-between font-semibold">
                        <span>Total Amount</span>
                        <span>₹{bookingForm.luggage_charge + bookingForm.delivery_charge + bookingForm.platform_fee + bookingForm.tip_amount}</span>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>

              <div className="flex justify-end">
                <Button 
                  onClick={() => setBookingStep('porter')}
                  disabled={!selectedStation}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Continue to Choose Porter
                </Button>
              </div>
            </TabsContent>

            {/* Choose Porter */}
            <TabsContent value="porter" className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Available Porters at {stations.find(s => s.station_id === selectedStation)?.station_name}</h3>
                <Button onClick={loadAvailablePorters} disabled={isLoading}>
                  {isLoading ? 'Loading...' : 'Refresh'}
                </Button>
              </div>

              {/* Porter Filters */}
              <Card className="p-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label>Minimum Rating</Label>
                    <Select 
                      onValueChange={(value) => setPorterFilters({ ...porterFilters, rating_filter: parseFloat(value) })}
                      value={porterFilters.rating_filter.toString()}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3">3 Stars & Above</SelectItem>
                        <SelectItem value="4">4 Stars & Above</SelectItem>
                        <SelectItem value="4.5">4.5 Stars & Above</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Preferred Language</Label>
                    <Select 
                      onValueChange={(value) => setPorterFilters({ ...porterFilters, language_filter: value })}
                      value={porterFilters.language_filter}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Any language" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Any Language</SelectItem>
                        <SelectItem value="Hindi">Hindi</SelectItem>
                        <SelectItem value="English">English</SelectItem>
                        <SelectItem value="Gujarati">Gujarati</SelectItem>
                        <SelectItem value="Marathi">Marathi</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Sort By</Label>
                    <Select 
                      onValueChange={(value) => setPorterFilters({ ...porterFilters, sort_by: value })}
                      value={porterFilters.sort_by}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="rating">Highest Rating</SelectItem>
                        <SelectItem value="reviews">Most Reviews</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </Card>

              {/* Porter List */}
              <div className="space-y-4">
                {availablePorters.length === 0 ? (
                  <Card className="p-8 text-center">
                    <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="font-semibold text-gray-600 mb-2">No Porters Available</h3>
                    <p className="text-gray-500 mb-4">
                      No porters are currently available at this station. Please try refreshing or adjust your filters.
                    </p>
                    <Button onClick={loadAvailablePorters} variant="outline">
                      Refresh Porter List
                    </Button>
                  </Card>
                ) : (
                  availablePorters.map((porter) => (
                    <Card 
                      key={porter.porter_reg_id} 
                      className={`p-4 cursor-pointer border-2 transition-colors ${
                        selectedPorter?.porter_reg_id === porter.porter_reg_id 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setSelectedPorter(porter)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                            <Users className="h-6 w-6 text-purple-600" />
                          </div>
                          
                          <div>
                            <h4 className="font-semibold">{porter.full_name}</h4>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex items-center gap-1">
                                <Star className="h-4 w-4 text-yellow-400 fill-current" />
                                <span className="text-sm">{porter.rating} ({porter.total_reviews} reviews)</span>
                              </div>
                              <Badge variant="secondary" className="text-xs">
                                {porter.current_status}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <Phone className="h-4 w-4 text-gray-400" />
                              <span className="text-sm text-gray-600">{porter.phone_number}</span>
                            </div>
                            <div className="flex gap-1 mt-1">
                              {porter.languages_spoken.map((lang) => (
                                <Badge key={lang} variant="outline" className="text-xs">
                                  {lang}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <Button 
                            size="sm"
                            variant={selectedPorter?.porter_reg_id === porter.porter_reg_id ? 'default' : 'outline'}
                          >
                            {selectedPorter?.porter_reg_id === porter.porter_reg_id ? 'Selected' : 'Select'}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setBookingStep('details')}>
                  Back to Details
                </Button>
                <div className="space-x-3">
                  <Button 
                    variant="outline"
                    onClick={() => setBookingStep('payment')}
                  >
                    Continue Without Specific Porter
                  </Button>
                  <Button 
                    onClick={() => setBookingStep('payment')}
                    disabled={!selectedPorter}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    Continue with Selected Porter
                  </Button>
                </div>
              </div>
            </TabsContent>

            {/* Payment */}
            <TabsContent value="payment" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Booking Summary</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span>Station:</span>
                      <span>{stations.find(s => s.station_id === selectedStation)?.station_name}</span>
                    </div>
                    {bookingForm.train_no && (
                      <div className="flex justify-between">
                        <span>Train:</span>
                        <span>{bookingForm.train_no}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>From - To:</span>
                      <span>{bookingForm.from_location} → {bookingForm.to_location}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Luggage Pieces:</span>
                      <span>{bookingForm.luggage_pieces}</span>
                    </div>
                    {selectedPorter && (
                      <div className="flex justify-between">
                        <span>Porter:</span>
                        <span>{selectedPorter.full_name}</span>
                      </div>
                    )}
                    <hr />
                    <div className="flex justify-between font-semibold">
                      <span>Total Amount:</span>
                      <span>₹{bookingForm.luggage_charge + bookingForm.delivery_charge + bookingForm.platform_fee + bookingForm.tip_amount}</span>
                    </div>
                  </div>
                </Card>

                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Payment Method</h3>
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <input 
                        type="radio" 
                        id="upi" 
                        name="payment" 
                        value="UPI"
                        checked={bookingForm.payment_method === 'UPI'}
                        onChange={(e) => setBookingForm({ ...bookingForm, payment_method: e.target.value })}
                      />
                      <Label htmlFor="upi" className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4" />
                        UPI Payment
                      </Label>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <input 
                        type="radio" 
                        id="cod" 
                        name="payment" 
                        value="COD"
                        checked={bookingForm.payment_method === 'COD'}
                        onChange={(e) => setBookingForm({ ...bookingForm, payment_method: e.target.value })}
                      />
                      <Label htmlFor="cod">Cash on Delivery</Label>
                    </div>

                    {bookingForm.payment_method === 'UPI' && (
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          You will be redirected to your UPI app to complete the payment.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                </Card>
              </div>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setBookingStep('porter')}>
                  Back to Porter Selection
                </Button>
                <Button 
                  onClick={createBooking}
                  disabled={isLoading}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isLoading ? 'Creating Booking...' : 'Confirm Booking'}
                </Button>
              </div>
            </TabsContent>

            {/* Success */}
            <TabsContent value="success" className="space-y-6">
              <Card className="p-8 text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="h-8 w-8 text-green-600" />
                </div>
                <h3 className="text-2xl font-bold text-green-600 mb-2">Booking Successful!</h3>
                <p className="text-gray-600 mb-6">
                  Your porter booking has been created successfully. 
                  {selectedPorter ? ' Your selected porter will be notified.' : ' We are finding the best porter for you.'}
                </p>
                
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Station:</span>
                      <span className="font-semibold">{stations.find(s => s.station_id === selectedStation)?.station_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Amount:</span>
                      <span className="font-semibold">₹{bookingForm.luggage_charge + bookingForm.delivery_charge + bookingForm.platform_fee + bookingForm.tip_amount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment Method:</span>
                      <span className="font-semibold">{bookingForm.payment_method}</span>
                    </div>
                  </div>
                </div>

                <div className="space-x-3">
                  <Button 
                    onClick={() => {
                      setBookingStep('details');
                      setSelectedPorter(null);
                      setSelectedStation(null);
                    }}
                    variant="outline"
                  >
                    Book Another Porter
                  </Button>
                  <Button onClick={onBack} className="bg-blue-600 hover:bg-blue-700">
                    Back to Home
                  </Button>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}