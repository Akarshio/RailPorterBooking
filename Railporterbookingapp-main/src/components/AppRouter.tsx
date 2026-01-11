import React, { useState } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Train, Users, Shield, UserCheck } from 'lucide-react';
import { CustomerApp } from './CustomerApp';
import { PorterApp } from './PorterApp';
import { AdminDashboard } from './AdminDashboard';

export type AppType = 'selector' | 'customer' | 'porter' | 'admin';

export function AppRouter() {
  const [currentApp, setCurrentApp] = useState<AppType>('selector');

  if (currentApp === 'customer') {
    return <CustomerApp onBack={() => setCurrentApp('selector')} />;
  }

  if (currentApp === 'porter') {
    return <PorterApp onBack={() => setCurrentApp('selector')} />;
  }

  if (currentApp === 'admin') {
    return <AdminDashboard onBack={() => setCurrentApp('selector')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <Card className="p-8 text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-6">
            <Train className="h-12 w-12 text-blue-600" />
            <h1 className="text-4xl font-bold text-gray-800">RailPorter</h1>
          </div>
          
          <p className="text-lg text-gray-600 mb-2">
            Smart Railway Porter Booking System
          </p>
          <p className="text-sm text-gray-500">
            Choose your application to get started
          </p>
        </Card>

        {/* App Selection */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Customer App */}
          <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-blue-200"
                onClick={() => setCurrentApp('customer')}>
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="font-bold text-lg mb-2 text-blue-600">Customer App</h3>
              <p className="text-sm text-gray-600 mb-4">
                Book porters for your railway journey. Quick booking or advance booking with PNR.
              </p>
              <Button className="w-full bg-blue-600 hover:bg-blue-700">
                Enter Customer App
              </Button>
            </div>
          </Card>

          {/* Porter App */}
          <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-purple-200"
                onClick={() => setCurrentApp('porter')}>
            <div className="text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <UserCheck className="h-8 w-8 text-purple-600" />
              </div>
              <h3 className="font-bold text-lg mb-2 text-purple-600">Porter App</h3>
              <p className="text-sm text-gray-600 mb-4">
                Manage your porter profile, accept bookings, and track earnings.
              </p>
              <Button className="w-full bg-purple-600 hover:bg-purple-700">
                Enter Porter App
              </Button>
            </div>
          </Card>

          {/* Admin Dashboard */}
          <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-red-200"
                onClick={() => setCurrentApp('admin')}>
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="h-8 w-8 text-red-600" />
              </div>
              <h3 className="font-bold text-lg mb-2 text-red-600">Admin Dashboard</h3>
              <p className="text-sm text-gray-600 mb-4">
                Manage porter applications, monitor bookings, and view analytics.
              </p>
              <Button className="w-full bg-red-600 hover:bg-red-700">
                Enter Admin Dashboard
              </Button>
            </div>
          </Card>
        </div>

        {/* Features Overview */}
        <Card className="p-6">
          <h3 className="font-bold text-lg mb-4 text-center">System Features</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div>
              <h4 className="font-semibold text-blue-600 mb-2">Customer Features</h4>
              <ul className="space-y-1 text-gray-600">
                <li>• Quick booking without PNR</li>
                <li>• Advance booking with PNR</li>
                <li>• Choose porter by rating & language</li>
                <li>• Real-time booking tracking</li>
                <li>• UPI payment integration</li>
                <li>• Booking history & ratings</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-purple-600 mb-2">Porter Features</h4>
              <ul className="space-y-1 text-gray-600">
                <li>• Registration with document upload</li>
                <li>• Dashboard with earnings tracking</li>
                <li>• Accept/decline bookings (2-min rule)</li>
                <li>• Status management</li>
                <li>• Order history & ratings</li>
                <li>• Profile management</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-red-600 mb-2">Admin Features</h4>
              <ul className="space-y-1 text-gray-600">
                <li>• Porter application approval</li>
                <li>• Real-time monitoring</li>
                <li>• Analytics & reporting</li>
                <li>• Station management</li>
                <li>• Dispute resolution</li>
                <li>• System configuration</li>
              </ul>
            </div>
          </div>
        </Card>

        {/* Technical Info */}
        <Card className="p-4 mt-6 bg-green-50 border-green-200">
          <div className="text-center">
            <h4 className="font-semibold text-green-800 mb-2">
              🚀 Complete Integration Ready
            </h4>
            <p className="text-sm text-green-700">
              All APIs implemented with PostgreSQL workflow. Station-specific porter assignment, 
              2-minute timeout rule, and real-time status tracking.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}