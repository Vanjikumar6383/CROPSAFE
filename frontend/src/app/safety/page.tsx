'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import { EmergencyContactsPanel } from '@/components/safety/EmergencyContactsPanel';
import { SafetyPrecautionsBoard } from '@/components/safety/SafetyPrecautionsBoard';
import { safetyApi } from '@/lib/client-api';
import { ANIMAL_TYPES, type AnimalType, type SafetyPrecautionsResponse } from '@/types';

function SafetyPageInner() {
  const searchParams = useSearchParams();
  const speciesParam = searchParams.get('species');
  const initialSpecies: AnimalType | 'All' =
    speciesParam && (ANIMAL_TYPES as readonly string[]).includes(speciesParam)
      ? (speciesParam as AnimalType)
      : 'All';

  const [data, setData] = useState<SafetyPrecautionsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadSafety = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await safetyApi.list();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load safety precautions.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSafety();
  }, [loadSafety]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-lg border border-[#262626] bg-[#111111]" />
        <div className="h-64 animate-pulse rounded-lg border border-[#262626] bg-[#111111]" />
      </div>
    );
  }

  if (error) {
    return (
      <AlertBanner
        variant="danger"
        title="Unable to load safety guidance"
        message={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadSafety()}>
            Retry
          </Button>
        }
      />
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#A3A3A3]">
          Safety precautions are maintained by system administrators. Follow local
          Forest Department instructions during active wildlife incidents.
        </p>
        <div className="shrink-0">
          <Button variant="outline" size="sm" onClick={() => void loadSafety()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Guidance
          </Button>
        </div>
      </div>

      <EmergencyContactsPanel emergencyContacts={data.emergency_contacts} />

      <SafetyPrecautionsBoard
        precautions={data.precautions}
        generalPrecautions={data.general_precautions}
        initialSpecies={initialSpecies}
      />
    </div>
  );
}

export default function SafetyPage() {
  return (
    <AppShell
      title="Wildlife Safety Precautions"
      description="Species-specific safety guidelines, general wildlife precautions, and verified emergency contact numbers."
    >
      <Suspense
        fallback={
          <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-8 text-center text-sm text-[#A3A3A3]">
            Loading safety precautions...
          </div>
        }
      >
        <SafetyPageInner />
      </Suspense>
    </AppShell>
  );
}
