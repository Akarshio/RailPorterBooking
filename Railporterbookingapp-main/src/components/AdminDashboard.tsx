import React, { useState, useEffect } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { 
  ArrowLeft, Shield, Users, CheckCircle, XCircle, Eye, TrendingUp, 
  DollarSign, Package, Clock, AlertCircle, UserCheck, MapPin, Phone 
} from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { RailPorterAPI } from '../utils/api';
import { toast } from 'sonner@2.0.3';

interface AdminDashboardProps {
  onBack: () => void;
}

interface PorterApplication {
  porter_reg_id: string;
  full_name: string;
  email: string;
  phone_number: string;
  station_name: string;
  station_code: string;
  aadhaar_card_image?: string;
  coolie_licence_image?: string;
  address: string;
  approval_status: string;
  submitted_at: string;
}

interface LivePorter {
  porter_reg_id: string;
  full_name: string;
  station_name: string;
  current_status: string;
  last_active: string;
  total_earnings: number;
}

interface LiveOrder {
  booking_id: string;
  user_name: string;
  porter_name: string;
  station_name: string;
  booking_status: string;
  total_amount: number;
  created_at: string;
}

interface Analytics {
  total_bookings: number;
  completed_bookings: number;
  cancelled_bookings: number;
  pending_bookings: number;
  total_revenue: number;
  active_porters: number;
}

export function AdminDashboard({ onBack }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingApplications, setPendingApplications] = useState<PorterApplication[]>([]);
  const [livePorters, setLivePorters] = useState<LivePorter[]>([]);
  const [liveOrders, setLiveOrders] = useState<LiveOrder[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<PorterApplication | null>(null);
  const [approvalComments, setApprovalComments] = useState('');

  useEffect(() => {
    loadOverviewData();
  }, []);

  const loadOverviewData = async () => {
    setIsLoading(true);
    try {
      const [analyticsData, livePortersData, liveOrdersData] = await Promise.all([
        RailPorterAPI.getAnalytics('today'),
        RailPorterAPI.getLivePorters(),
        RailPorterAPI.getLiveOrders()
      ]);

      setAnalytics(analyticsData);
      setLivePorters(livePortersData);
      setLiveOrders(liveOrdersData);
    } catch (error) {
      console.error('Failed to load overview data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadPendingApplications = async () => {
    setIsLoading(true);
    try {
      const applications = await RailPorterAPI.getPendingPorterApplications();
      setPendingApplications(applications);
    } catch (error) {
      console.error('Failed to load pending applications:', error);
      toast.error('Failed to load porter applications');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprovePorter = async (porterId: string, comments: string) => {
    setIsLoading(true);
    try {
      const response = await RailPorterAPI.approvePorterApplication(porterId, comments);
      if (response.success) {
        toast.success('Porter application approved successfully');
        setSelectedApplication(null);
        setApprovalComments('');
        loadPendingApplications();
        loadOverviewData();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to approve porter application');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectPorter = async (porterId: string, comments: string) => {
    setIsLoading(true);
    try {
      const response = await RailPorterAPI.rejectPorterApplication(porterId, comments);
      if (response.success) {
        toast.success('Porter application rejected');
        setSelectedApplication(null);
        setApprovalComments('');
        loadPendingApplications();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to reject porter application');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    const statusColors: Record<string, string> = {
      'Available': 'bg-green-500',
      'On_Break': 'bg-yellow-500',
      'Off_Duty': 'bg-gray-500',
      'Assigned': 'bg-blue-500',
      'Pending': 'bg-orange-500',
      'Confirmed': 'bg-blue-500',
      'Completed': 'bg-green-500',
      'Cancelled': 'bg-red-500'
    };

    return (
      <Badge className={`${statusColors[status] || 'bg-gray-500'} text-white`}>
        {status.replace('_', ' ')}
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-orange-50 to-pink-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
          
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="text-red-600 border-red-200">
              Admin Dashboard
            </Badge>
          </div>
        </div>

        <Card className="p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="h-8 w-8 text-red-600" />
            <h1 className="text-2xl font-bold">RailPorter Admin Dashboard</h1>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="applications">Porter Applications</TabsTrigger>
              <TabsTrigger value="live-monitoring">Live Monitoring</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>

            {/* Overview */}
            <TabsContent value="overview" className="space-y-6">
              {analytics && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <Package className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Today's Bookings</p>
                        <p className="text-2xl font-bold">{analytics.total_bookings}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Completed</p>
                        <p className="text-2xl font-bold">{analytics.completed_bookings}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
                        <Clock className="h-5 w-5 text-orange-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Pending</p>
                        <p className="text-2xl font-bold">{analytics.pending_bookings}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                        <DollarSign className="h-5 w-5 text-purple-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Today's Revenue</p>
                        <p className="text-2xl font-bold">₹{analytics.total_revenue}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                        <Users className="h-5 w-5 text-indigo-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Active Porters</p>
                        <p className="text-2xl font-bold">{analytics.active_porters}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                        <XCircle className="h-5 w-5 text-red-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Cancelled</p>
                        <p className="text-2xl font-bold">{analytics.cancelled_bookings}</p>
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Orders */}
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Recent Orders</h3>
                  <div className="space-y-3">
                    {liveOrders.slice(0, 5).map((order) => (
                      <div key={order.booking_id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                        <div>
                          <p className="font-medium">{order.user_name}</p>
                          <p className="text-sm text-gray-600">{order.station_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">₹{order.total_amount}</p>
                          {getStatusBadge(order.booking_status)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button 
                    variant="outline" 
                    className="w-full mt-4"
                    onClick={() => setActiveTab('live-monitoring')}
                  >
                    View All Orders
                  </Button>
                </Card>

                {/* Porter Status */}
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Porter Status Overview</h3>
                  <div className="space-y-3">
                    {livePorters.slice(0, 5).map((porter) => (
                      <div key={porter.porter_reg_id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                        <div>
                          <p className="font-medium">{porter.full_name}</p>
                          <p className="text-sm text-gray-600">{porter.station_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-600">₹{porter.total_earnings}</p>
                          {getStatusBadge(porter.current_status)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button 
                    variant="outline" 
                    className="w-full mt-4"
                    onClick={() => setActiveTab('live-monitoring')}
                  >
                    View All Porters
                  </Button>
                </Card>
              </div>

              <Card className="p-4 bg-blue-50 border-blue-200">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  <h4 className="font-semibold text-blue-800">Quick Actions</h4>
                </div>
                <div className="flex gap-3 mt-3">
                  <Button 
                    size="sm" 
                    onClick={() => {
                      setActiveTab('applications');
                      loadPendingApplications();
                    }}
                  >
                    Review Applications
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={loadOverviewData}
                  >
                    Refresh Data
                  </Button>
                </div>
              </Card>
            </TabsContent>

            {/* Porter Applications */}
            <TabsContent value="applications" className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Pending Porter Applications</h3>
                <Button onClick={loadPendingApplications} disabled={isLoading}>
                  {isLoading ? 'Loading...' : 'Refresh'}
                </Button>
              </div>

              {pendingApplications.length === 0 ? (
                <Card className="p-8 text-center">
                  <UserCheck className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-600 mb-2">No Pending Applications</h3>
                  <p className="text-gray-500">
                    All porter applications have been reviewed. New applications will appear here.
                  </p>
                </Card>
              ) : (
                <Card>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Porter Details</TableHead>
                        <TableHead>Station</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Documents</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingApplications.map((application) => (
                        <TableRow key={application.porter_reg_id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{application.full_name}</p>
                              <p className="text-sm text-gray-600">{application.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{application.station_name}</p>
                              <p className="text-sm text-gray-600">({application.station_code})</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm">{application.phone_number}</p>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm">{formatDate(application.submitted_at)}</p>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              {application.aadhaar_card_image && (
                                <Badge variant="outline" className="text-xs">Aadhaar</Badge>
                              )}
                              {application.coolie_licence_image && (
                                <Badge variant="outline" className="text-xs">License</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-x-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => setSelectedApplication(application)}
                                  >
                                    <Eye className="h-4 w-4 mr-1" />
                                    Review
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl">
                                  <DialogHeader>
                                    <DialogTitle>Review Porter Application</DialogTitle>
                                  </DialogHeader>
                                  {selectedApplication && (
                                    <div className="space-y-6">
                                      <div className="grid grid-cols-2 gap-4">
                                        <div>
                                          <Label>Full Name</Label>
                                          <Input value={selectedApplication.full_name} disabled />
                                        </div>
                                        <div>
                                          <Label>Email</Label>
                                          <Input value={selectedApplication.email} disabled />
                                        </div>
                                        <div>
                                          <Label>Phone Number</Label>
                                          <Input value={selectedApplication.phone_number} disabled />
                                        </div>
                                        <div>
                                          <Label>Station</Label>
                                          <Input value={`${selectedApplication.station_name} (${selectedApplication.station_code})`} disabled />
                                        </div>
                                      </div>

                                      <div>
                                        <Label>Address</Label>
                                        <Textarea value={selectedApplication.address} disabled rows={2} />
                                      </div>

                                      <div>
                                        <Label>Admin Comments</Label>
                                        <Textarea
                                          value={approvalComments}
                                          onChange={(e) => setApprovalComments(e.target.value)}
                                          placeholder="Enter your comments about this application..."
                                          rows={3}
                                        />
                                      </div>

                                      <div className="flex gap-3">
                                        <Button
                                          onClick={() => handleApprovePorter(selectedApplication.porter_reg_id, approvalComments)}
                                          disabled={isLoading}
                                          className="bg-green-600 hover:bg-green-700"
                                        >
                                          <CheckCircle className="h-4 w-4 mr-2" />
                                          Approve
                                        </Button>
                                        <Button
                                          onClick={() => handleRejectPorter(selectedApplication.porter_reg_id, approvalComments)}
                                          disabled={isLoading}
                                          variant="destructive"
                                        >
                                          <XCircle className="h-4 w-4 mr-2" />
                                          Reject
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </DialogContent>
                              </Dialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </TabsContent>

            {/* Live Monitoring */}
            <TabsContent value="live-monitoring" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Live Orders */}
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Live Orders</h3>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {liveOrders.map((order) => (
                      <div key={order.booking_id} className="p-4 border rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium">{order.user_name}</p>
                          {getStatusBadge(order.booking_status)}
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4" />
                            <span>{order.station_name}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Porter: {order.porter_name}</span>
                            <span className="font-medium">₹{order.total_amount}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            <span>{formatDate(order.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Live Porters */}
                <Card className="p-6">
                  <h3 className="font-semibold mb-4">Live Porter Status</h3>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {livePorters.map((porter) => (
                      <div key={porter.porter_reg_id} className="p-4 border rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium">{porter.full_name}</p>
                          {getStatusBadge(porter.current_status)}
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4" />
                            <span>{porter.station_name}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Total Earnings: ₹{porter.total_earnings}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            <span>Last Active: {formatDate(porter.last_active)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </TabsContent>

            {/* Analytics */}
            <TabsContent value="analytics" className="space-y-6">
              {analytics && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="p-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-blue-600">{analytics.total_bookings}</p>
                      <p className="text-sm text-gray-600">Total Bookings</p>
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{analytics.completed_bookings}</p>
                      <p className="text-sm text-gray-600">Completed</p>
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-purple-600">₹{analytics.total_revenue}</p>
                      <p className="text-sm text-gray-600">Revenue</p>
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-indigo-600">{analytics.active_porters}</p>
                      <p className="text-sm text-gray-600">Active Porters</p>
                    </div>
                  </Card>
                </div>
              )}

              <Card className="p-6">
                <h3 className="font-semibold mb-4">Performance Metrics</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <p className="text-3xl font-bold text-green-600">
                      {analytics ? Math.round((analytics.completed_bookings / analytics.total_bookings) * 100) : 0}%
                    </p>
                    <p className="text-sm text-gray-600">Success Rate</p>
                  </div>
                  <div className="text-center">
                    <p className="text-3xl font-bold text-blue-600">
                      ₹{analytics ? Math.round(analytics.total_revenue / (analytics.completed_bookings || 1)) : 0}
                    </p>
                    <p className="text-sm text-gray-600">Average Order Value</p>
                  </div>
                  <div className="text-center">
                    <p className="text-3xl font-bold text-purple-600">
                      {analytics ? Math.round(analytics.total_revenue / (analytics.active_porters || 1)) : 0}
                    </p>
                    <p className="text-sm text-gray-600">Revenue per Porter</p>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* Settings */}
            <TabsContent value="settings" className="space-y-6">
              <Card className="p-6">
                <h3 className="font-semibold mb-4">System Settings</h3>
                <div className="space-y-4">
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      System settings and configuration options will be available in the full version.
                      Current demo includes basic functionality.
                    </AlertDescription>
                  </Alert>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="p-4 bg-gray-50">
                      <h4 className="font-semibold mb-2">Porter Management</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        <li>• Application approval workflow</li>
                        <li>• Document verification</li>
                        <li>• Porter status monitoring</li>
                        <li>• Performance tracking</li>
                      </ul>
                    </Card>

                    <Card className="p-4 bg-gray-50">
                      <h4 className="font-semibold mb-2">Booking Management</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        <li>• Real-time order tracking</li>
                        <li>• 2-minute response rule</li>
                        <li>• Payment monitoring</li>
                        <li>• Analytics & reporting</li>
                      </ul>
                    </Card>
                  </div>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}