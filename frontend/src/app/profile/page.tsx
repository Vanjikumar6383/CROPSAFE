'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bell, MapPin, Shield } from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui';
import { ApiError, profileApi } from '@/lib/client-api';

const LANGUAGE_OPTIONS = [
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'Hindi' },
  { value: 'Tamil', label: 'Tamil' },
  { value: 'Kannada', label: 'Kannada' },
  { value: 'Malayalam', label: 'Malayalam' },
  { value: 'Telugu', label: 'Telugu' },
  { value: 'Marathi', label: 'Marathi' },
];

function ProfileContent() {
  const { user, farms, setSession } = useAuth();

  const [fullName, setFullName] = React.useState(user?.full_name || '');
  const [phone, setPhone] = React.useState(user?.phone || '');
  const [village, setVillage] = React.useState(user?.village || '');
  const [district, setDistrict] = React.useState(user?.district || '');
  const [stateName, setStateName] = React.useState(user?.state || '');
  const [pincode, setPincode] = React.useState(user?.pincode || '');
  const [preferredLanguage, setPreferredLanguage] = React.useState(
    user?.preferred_language || 'English'
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setPhone(user.phone);
    setVillage(user.village);
    setDistrict(user.district);
    setStateName(user.state);
    setPincode(user.pincode);
    setPreferredLanguage(user.preferred_language);
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await profileApi.update({
        full_name: fullName.trim(),
        phone: phone.trim(),
        village: village.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        preferred_language: preferredLanguage,
      });
      setSession({ user: res.user, farms });
      setSuccess('Profile details updated successfully.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Account &amp; Regional Details</CardTitle>
            <CardDescription>
              Keep your contact and village details current. Your mobile number
              and email remain private from other farmers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              {error && <AlertBanner variant="danger" message={error} />}
              {success && <AlertBanner variant="success" message={success} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <Input
                  label="Email Address"
                  value={user.email}
                  disabled
                  helperText="Email cannot be changed directly."
                />
                <Input
                  label="Mobile Number"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Select
                  label="Preferred Language"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  options={LANGUAGE_OPTIONS}
                />
                <Input
                  label="Village Name"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                />
                <Input
                  label="District"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                />
                <Input
                  label="State"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
                <Input
                  label="Pincode"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" loading={saving} className="w-full sm:w-auto">
                  Save Profile Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card padding="md">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="h-4 w-4 text-[#FFFFFF]" />
            <h3 className="text-sm font-semibold text-[#FFFFFF]">
              Account Status
            </h3>
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#A3A3A3]">Role</span>
              <Badge variant={user.role === 'admin' ? 'solid' : 'outline'}>
                {user.role === 'admin' ? 'Administrator' : 'Farmer'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#A3A3A3]">Verification</span>
              <Badge variant={user.is_verified ? 'solid' : 'warning'}>
                {user.is_verified ? 'Verified' : 'Pending Verification'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#A3A3A3]">Registered Farms</span>
              <span className="font-medium text-[#FFFFFF]">{farms.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#A3A3A3]">Browser Push</span>
              <Badge variant={user.push_enabled ? 'solid' : 'muted'}>
                {user.push_enabled ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            Quick Settings
          </h3>
          <Link href="/farms" className="block">
            <Button variant="outline" fullWidth className="justify-start">
              <MapPin className="h-4 w-4" />
              Manage Farm Locations ({farms.length})
            </Button>
          </Link>
          <Link href="/notifications" className="block">
            <Button variant="outline" fullWidth className="justify-start">
              <Bell className="h-4 w-4" />
              Notification &amp; Push Preferences
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell
      title="My Profile"
      description="Manage your farmer contact information, village details, and notification language."
    >
      <ProfileContent />
    </AppShell>
  );
}
