'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthProvider, Navbar, useAuth } from '@/components/layout';
import { FarmLocationPicker } from '@/components/maps';
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui';
import { ApiError, authApi } from '@/lib/client-api';

const LANGUAGE_OPTIONS = [
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'Hindi' },
  { value: 'Tamil', label: 'Tamil' },
  { value: 'Kannada', label: 'Kannada' },
  { value: 'Malayalam', label: 'Malayalam' },
  { value: 'Telugu', label: 'Telugu' },
  { value: 'Marathi', label: 'Marathi' },
];

function RegisterFormContent() {
  const router = useRouter();
  const { setSession } = useAuth();

  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [village, setVillage] = React.useState('');
  const [district, setDistrict] = React.useState('');
  const [stateName, setStateName] = React.useState('');
  const [pincode, setPincode] = React.useState('');
  const [preferredLanguage, setPreferredLanguage] = React.useState('English');

  const [farmName, setFarmName] = React.useState('Primary Farm');
  const [latitude, setLatitude] = React.useState<number | null>(null);
  const [longitude, setLongitude] = React.useState<number | null>(null);
  const [locationConsent, setLocationConsent] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!locationConsent) {
      setError('You must provide explicit location consent to register your primary farm.');
      return;
    }
    if (latitude === null || longitude === null) {
      setError('Please select your primary farm location on the map or enter coordinates.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.register({
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
        village: village.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        preferred_language: preferredLanguage,
        farm: {
          farm_name: farmName.trim() || 'Primary Farm',
          latitude,
          longitude,
          location_consent: locationConsent,
        },
      });
      setSession({ user: res.user, farms: res.farms });
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setError('Registration failed. Please check your details and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getFieldError = (key: string) =>
    fieldErrors[key]?.[0] || fieldErrors[`farm.${key}`]?.[0];

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 py-5 sm:px-4 sm:py-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Farmer Account Registration</CardTitle>
            <CardDescription>
              Register your account and primary farm location to receive automatic
              10 km wildlife intrusion alerts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && <AlertBanner variant="danger" message={error} />}

              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Personal &amp; Contact Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    error={getFieldError('full_name')}
                  />
                  <Input
                    label="Mobile Number"
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +919876543210 or 9876543210"
                    error={getFieldError('phone')}
                  />
                  <Input
                    label="Email Address"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="farmer@example.com"
                    error={getFieldError('email')}
                  />
                  <Select
                    label="Preferred Language"
                    required
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    options={LANGUAGE_OPTIONS}
                    error={getFieldError('preferred_language')}
                  />
                  <Input
                    label="Password"
                    required
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    error={getFieldError('password')}
                  />
                  <Input
                    label="Confirm Password"
                    required
                    type="password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                  />
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-[#262626]">
                <h2 className="text-sm font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Village &amp; Region
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Input
                    label="Village Name"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="e.g. Masinagudi"
                    error={getFieldError('village')}
                  />
                  <Input
                    label="District"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Nilgiris"
                    error={getFieldError('district')}
                  />
                  <Input
                    label="State"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Tamil Nadu"
                    error={getFieldError('state')}
                  />
                  <Input
                    label="Pincode"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="e.g. 643223"
                    error={getFieldError('pincode')}
                  />
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-[#262626]">
                <h2 className="text-sm font-semibold text-[#FFFFFF] uppercase tracking-wider">
                  Primary Farm Location (10 km Alert Reference)
                </h2>
                <Input
                  label="Primary Farm Name"
                  required
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="e.g. North Paddy Plot"
                  error={getFieldError('farm_name')}
                />

                <FarmLocationPicker
                  label="Select Primary Farm Coordinates"
                  latitude={latitude}
                  longitude={longitude}
                  onChange={({ latitude: lat, longitude: lng }) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                  locationConsent={locationConsent}
                  onConsentChange={setLocationConsent}
                  requireConsent
                  error={getFieldError('latitude') || getFieldError('longitude')}
                />
              </div>

              <div className="pt-4 border-t border-[#262626] flex flex-col-reverse sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-[#A3A3A3] text-center sm:text-left">
                  Already registered?{' '}
                  <Link href="/login" className="text-[#FFFFFF] font-medium underline">
                    Sign in to your account
                  </Link>
                </p>
                <Button type="submit" size="lg" loading={submitting} className="w-full sm:w-auto">
                  Create Farmer Account
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <AuthProvider>
      <RegisterFormContent />
    </AuthProvider>
  );
}
