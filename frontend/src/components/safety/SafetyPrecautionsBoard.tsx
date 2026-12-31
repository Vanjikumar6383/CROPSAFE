'use client';

import React, { useState } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import { ANIMAL_TYPES, type AnimalType, type SafetyPrecaution } from '@/types';

interface SafetyPrecautionsBoardProps {
  precautions: SafetyPrecaution[];
  generalPrecautions: SafetyPrecaution[];
  initialSpecies?: AnimalType | 'All';
}

export function SafetyPrecautionsBoard({
  precautions,
  generalPrecautions,
  initialSpecies = 'All',
}: SafetyPrecautionsBoardProps) {
  const [selectedSpecies, setSelectedSpecies] = useState<AnimalType | 'All'>(
    initialSpecies
  );

  const activeSpeciesList =
    selectedSpecies === 'All'
      ? precautions.filter((p) => p.animal_type !== 'General' && p.is_active)
      : precautions.filter((p) => p.animal_type === selectedSpecies && p.is_active);

  const groupedBySpecies = ANIMAL_TYPES.map((species) => ({
    species,
    items: activeSpeciesList
      .filter((item) => item.animal_type === species)
      .sort((a, b) => a.display_order - b.display_order),
  })).filter((group) => group.items.length > 0);

  const activeGeneral = generalPrecautions
    .filter((item) => item.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  return (
    <div className="space-y-6">
      {/* General Wildlife Safety (Always Displayed per Section 9) */}
      <section className="rounded-lg border border-[#FFFFFF] bg-[#0A0A0A] p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#FFFFFF] text-[#000000]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#FFFFFF]">
              General Wildlife Safety Guidelines
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Essential rules applicable to every wildlife sighting report
            </p>
          </div>
        </div>

        {activeGeneral.length === 0 ? (
          <p className="text-sm text-[#A3A3A3]">
            No general safety precautions are currently configured.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {activeGeneral.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-md border border-[#262626] bg-[#111111] p-4"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FFFFFF] text-[11px] font-semibold text-[#000000]">
                    {idx + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">
                    {item.precaution_title}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-[#A3A3A3]">
                  {item.precaution_description}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Species-Specific Safety Precautions */}
      <section className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-4 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <Shield className="h-5 w-5 shrink-0 text-[#FFFFFF]" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#FFFFFF]">
                Species-Specific Safety Precautions
              </h2>
              <p className="text-xs text-[#A3A3A3]">
                Select an animal species to focus on specific safety procedures
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSelectedSpecies('All')}
              className={`min-h-[36px] rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedSpecies === 'All'
                  ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                  : 'border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
              }`}
            >
              All Species
            </button>
            {ANIMAL_TYPES.map((species) => (
              <button
                key={species}
                type="button"
                onClick={() => setSelectedSpecies(species)}
                className={`min-h-[36px] rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedSpecies === species
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                    : 'border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
                }`}
              >
                {species}
              </button>
            ))}
          </div>
        </div>

        {groupedBySpecies.length === 0 ? (
          <div className="rounded-md border border-[#262626] bg-[#111111] p-6 text-center text-sm text-[#A3A3A3]">
            No species-specific precautions configured for{' '}
            {selectedSpecies === 'All' ? 'any species' : selectedSpecies}. Follow the
            General Wildlife Safety Guidelines above.
          </div>
        ) : (
          <div className="space-y-6">
            {groupedBySpecies.map((group) => (
              <div key={group.species} className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#262626] pb-2">
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">
                    {group.species} Safety Precautions
                  </h3>
                  <span className="text-xs text-[#A3A3A3]">
                    {group.items.length}{' '}
                    {group.items.length === 1 ? 'guideline' : 'guidelines'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {group.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-[#262626] bg-[#111111] p-4"
                    >
                      <div className="mb-1 flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#262626] bg-[#000000] text-[11px] font-semibold text-[#FFFFFF]">
                          {idx + 1}
                        </span>
                        <h4 className="text-sm font-semibold text-[#FFFFFF]">
                          {item.precaution_title}
                        </h4>
                      </div>
                      <p className="text-xs leading-relaxed text-[#A3A3A3]">
                        {item.precaution_description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
