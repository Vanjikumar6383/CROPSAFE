'use client';

import React from 'react';
import { AlertCircle, Phone, ShieldAlert } from 'lucide-react';
import type { EmergencyContactsSetting } from '@/types';

interface EmergencyContactsPanelProps {
  emergencyContacts: EmergencyContactsSetting;
}

export function EmergencyContactsPanel({
  emergencyContacts,
}: EmergencyContactsPanelProps) {
  const hasContacts =
    emergencyContacts.is_configured && emergencyContacts.contacts.length > 0;

  return (
    <section className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-4 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#FFFFFF] text-[#000000]">
            <Phone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#FFFFFF]">
              Emergency &amp; Forest Department Contacts
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Administrator-configured helpline numbers for your local area
            </p>
          </div>
        </div>
      </div>

      {!hasContacts ? (
        <div className="flex items-start gap-3 rounded-md border border-[#D97706] bg-[#111111] p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
          <div className="text-sm text-[#FFFFFF]">
            <p className="font-medium">Emergency Contacts Not Yet Configured</p>
            <p className="mt-1 text-xs text-[#A3A3A3]">
              {emergencyContacts.notice ||
                'No local Forest Department or emergency phone numbers have been configured yet. Please contact your system administrator to add verified local numbers.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {emergencyContacts.contacts.map((contact) => (
            <div
              key={contact.id}
              className="flex min-w-0 flex-col justify-between rounded-md border border-[#262626] bg-[#111111] p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="break-words text-sm font-semibold text-[#FFFFFF]">
                    {contact.label}
                  </h3>
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#A3A3A3]" />
                </div>
                <p className="mt-1 break-words text-xs text-[#A3A3A3]">
                  {contact.department}
                  {contact.region ? ` • ${contact.region}` : ''}
                </p>
                {contact.notes && (
                  <p className="mt-2 break-words text-xs text-[#FFFFFF]">{contact.notes}</p>
                )}
              </div>
              <div className="mt-3 border-t border-[#262626] pt-2.5">
                <a
                  href={`tel:${contact.phone}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 break-all font-mono text-sm font-semibold text-[#FFFFFF] hover:underline"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  {contact.phone}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
