'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Lock,
  Map as MapIcon,
  Radar,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { AuthProvider, Navbar } from '@/components/layout';
import { Badge, Button, Card, CardContent } from '@/components/ui';

export default function LandingPage() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col">
        <Navbar />

        <main className="flex-1">
          {/* Hero Section */}
          <section className="border-b border-[#262626] bg-[#000000]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-24">
              <div className="max-w-3xl space-y-5 sm:space-y-6">
                <Badge variant="outline" className="text-xs px-3 py-1">
                  10 km Geospatial Wildlife Intrusion Alert Platform
                </Badge>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#FFFFFF] leading-tight">
                  Protect Your Crops. Stay Ahead of Wildlife.
                </h1>
                <p className="text-base sm:text-lg text-[#A3A3A3] leading-relaxed">
                  WildGuard connects farming communities near forest boundaries
                  through real-time wildlife sighting reports, accurate 10 km
                  PostGIS proximity alerts, and species-specific safety
                  precautions—protecting both livelihoods and human safety.
                </p>
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
                  <Link href="/register" className="w-full sm:w-auto">
                    <Button variant="primary" size="lg" fullWidth className="sm:w-auto">
                      Get Started
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link href="/login" className="w-full sm:w-auto">
                    <Button variant="outline" size="lg" fullWidth className="sm:w-auto">
                      Farmer / Admin Login
                    </Button>
                  </Link>
                </div>
                <p className="text-xs text-[#A3A3A3]">
                  Privacy-first coordination: registered farm coordinates,
                  phone numbers, and email addresses are never shared publicly.
                </p>
              </div>
            </div>
          </section>

          {/* How It Works */}
          <section
            id="how-it-works"
            className="border-b border-[#262626] bg-[#0A0A0A]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="max-w-2xl mb-10">
                <h2 className="text-2xl font-semibold text-[#FFFFFF] tracking-tight">
                  How It Works
                </h2>
                <p className="text-sm text-[#A3A3A3] mt-1">
                  From sighting submission to localized farm alerts in seconds.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card padding="lg" className="bg-[#111111]">
                  <div className="h-9 w-9 rounded-md bg-[#FFFFFF] text-[#000000] flex items-center justify-center text-sm font-semibold mb-4">
                    1
                  </div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">
                    Farmer reports wildlife sighting
                  </h3>
                  <p className="text-sm text-[#A3A3A3] mt-2 leading-relaxed">
                    Submit species, animal count, GPS or map-selected location,
                    and optional details. New reports are clearly marked as
                    unverified until confirmed by nearby farmers.
                  </p>
                </Card>

                <Card padding="lg" className="bg-[#111111]">
                  <div className="h-9 w-9 rounded-md bg-[#FFFFFF] text-[#000000] flex items-center justify-center text-sm font-semibold mb-4">
                    2
                  </div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">
                    System identifies farmers within 10 km
                  </h3>
                  <p className="text-sm text-[#A3A3A3] mt-2 leading-relaxed">
                    Server-side PostGIS geography calculations measure exact
                    distances between the reported sighting and registered farms
                    within a 10,000-meter radius.
                  </p>
                </Card>

                <Card padding="lg" className="bg-[#111111]">
                  <div className="h-9 w-9 rounded-md bg-[#FFFFFF] text-[#000000] flex items-center justify-center text-sm font-semibold mb-4">
                    3
                  </div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">
                    Nearby farmers receive instant alerts
                  </h3>
                  <p className="text-sm text-[#A3A3A3] mt-2 leading-relaxed">
                    Eligible farmers receive real-time in-app and optional
                    browser push alerts with exact farm distance, calculated
                    proximity risk level, and safety instructions.
                  </p>
                </Card>
              </div>
            </div>
          </section>

          {/* Core Features */}
          <section id="features" className="border-b border-[#262626] bg-[#000000]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="max-w-2xl mb-10">
                <h2 className="text-2xl font-semibold text-[#FFFFFF] tracking-tight">
                  Core Features
                </h2>
                <p className="text-sm text-[#A3A3A3] mt-1">
                  Built for agricultural communities operating near forest corridors.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  {
                    icon: Radar,
                    title: 'Accurate 10 km Geospatial Alerts',
                    desc: 'Server-side PostGIS ST_DWithin distance calculations across single or multiple registered farm parcels without duplicate alerts.',
                  },
                  {
                    icon: Bell,
                    title: 'Real-Time & Push Notifications',
                    desc: 'Live Server-Sent Events stream alerts straight to the notifications centre, backed by Web Push and resilient in-app retention.',
                  },
                  {
                    icon: MapIcon,
                    title: 'Interactive Wildlife Activity Map',
                    desc: 'Inspect species markers, 10 km sighting radius rings, calculated risk zones, and your own farm pin in one dark-mode map view.',
                  },
                  {
                    icon: AlertTriangle,
                    title: 'Transparent Proximity Risk',
                    desc: 'Rule-based HIGH (0–2 km), MEDIUM (2–5 km), and LOW (5–10 km) risk scoring factoring species, count, recurrence, and confirmation.',
                  },
                  {
                    icon: CheckCircle2,
                    title: 'Community Confirmation',
                    desc: 'Nearby farmers confirm whether an animal is still present or no longer seen, or flag duplicate and incorrect submissions.',
                  },
                  {
                    icon: Shield,
                    title: 'Administrator Oversight',
                    desc: 'Dedicated admin console for report verification, village statistics, farmer verification, configurable risk rules, and emergency contacts.',
                  },
                ].map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <Card key={feature.title} padding="md">
                      <CardContent className="p-0 space-y-2.5">
                        <div className="h-9 w-9 rounded-md border border-[#262626] bg-[#111111] flex items-center justify-center">
                          <Icon className="h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
                        </div>
                        <h3 className="text-sm font-semibold text-[#FFFFFF]">
                          {feature.title}
                        </h3>
                        <p className="text-sm text-[#A3A3A3] leading-relaxed">
                          {feature.desc}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Wildlife Safety & Community Protection */}
          <section className="border-b border-[#262626] bg-[#0A0A0A]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card padding="lg" className="bg-[#111111]">
                <div className="flex items-center gap-2.5 mb-3">
                  <ShieldAlert className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#FFFFFF]">
                    Wildlife Safety First
                  </h2>
                </div>
                <p className="text-sm text-[#A3A3A3] leading-relaxed mb-4">
                  Every alert pairs proximity data with clear, admin-maintained
                  safety precautions tailored to Elephants, Wild Boars, Leopards,
                  and general wildlife encounters. WildGuard distinguishes
                  reported sightings from confirmed presence and calculated
                  proximity risk—never claiming predictive tracking.
                </p>
                <ul className="space-y-2 text-sm text-[#FFFFFF]">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#FFFFFF] shrink-0" />
                    Never approach, surround, provoke, or block wildlife escape routes.
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#FFFFFF] shrink-0" />
                    Move children and livestock to protected indoor spaces immediately.
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#FFFFFF] shrink-0" />
                    Follow emergency contact instructions configured by your local administrator.
                  </li>
                </ul>
              </Card>

              <Card padding="lg" className="bg-[#111111]">
                <div className="flex items-center gap-2.5 mb-3">
                  <Users className="h-5 w-5 text-[#FFFFFF]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#FFFFFF]">
                    Community Protection &amp; Data Privacy
                  </h2>
                </div>
                <p className="text-sm text-[#A3A3A3] leading-relaxed mb-4">
                  Coordinated crop protection works best when farmers trust the
                  platform. WildGuard enforces strict privacy controls at both the
                  API and database layers.
                </p>
                <ul className="space-y-2 text-sm text-[#FFFFFF]">
                  <li className="flex items-start gap-2">
                    <Lock className="h-4 w-4 text-[#A3A3A3] mt-0.5 shrink-0" />
                    Explicit consent is required before capturing GPS or saving farm locations.
                  </li>
                  <li className="flex items-start gap-2">
                    <Lock className="h-4 w-4 text-[#A3A3A3] mt-0.5 shrink-0" />
                    Private farm coordinates, phone numbers, and emails are hidden from other farmers.
                  </li>
                  <li className="flex items-start gap-2">
                    <Lock className="h-4 w-4 text-[#A3A3A3] mt-0.5 shrink-0" />
                    Role-based access ensures only verified administrators manage rules and records.
                  </li>
                </ul>
              </Card>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="bg-[#000000] border-t border-[#262626]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A3A3A3]">
            <div className="flex items-center gap-2 text-[#FFFFFF] font-medium">
              <Shield className="h-4 w-4" aria-hidden="true" />
              <span>WildGuard – Smart Wildlife Intrusion Alert &amp; Crop Protection</span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link href="/register" className="hover:text-[#FFFFFF]">
                Farmer Registration
              </Link>
              <Link href="/login" className="hover:text-[#FFFFFF]">
                Login
              </Link>
              <Link href="/safety" className="hover:text-[#FFFFFF]">
                Safety Precautions
              </Link>
              <Link href="/community" className="hover:text-[#FFFFFF]">
                Community Reports
              </Link>
              <Link href="/map" className="hover:text-[#FFFFFF]">
                Wildlife Map
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
}
