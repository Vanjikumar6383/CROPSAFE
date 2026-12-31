'use client';

import React, { useEffect, useState } from 'react';
import {
  Bell,
  Clock,
  Megaphone,
  Phone,
  Plus,
  Save,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  ANIMAL_TYPES,
  type AdminAnnouncementRequest,
  type AdminSettingsMap,
  type AnimalType,
  type CreateSafetyPrecautionRequest,
  type EmergencyContactItem,
  type PrecautionCategory,
  type RiskLevel,
  type SafetyPrecaution,
  type UpdateAdminSettingsRequest,
  type UpdateSafetyPrecautionRequest,
} from '@/types';

const PRECAUTION_CATEGORIES: readonly PrecautionCategory[] = [
  'General',
  ...ANIMAL_TYPES,
];

interface AdminSettingsManagerProps {
  settings: AdminSettingsMap;
  precautions: SafetyPrecaution[];
  onSaveSettings: (payload: UpdateAdminSettingsRequest) => Promise<void>;
  onCreatePrecaution: (payload: CreateSafetyPrecautionRequest) => Promise<void>;
  onUpdatePrecaution: (
    id: string,
    payload: UpdateSafetyPrecautionRequest
  ) => Promise<void>;
  onDeletePrecaution: (id: string) => Promise<void>;
  onPostAnnouncement: (payload: AdminAnnouncementRequest) => Promise<void>;
}

export function AdminSettingsManager({
  settings,
  precautions,
  onSaveSettings,
  onCreatePrecaution,
  onUpdatePrecaution,
  onDeletePrecaution,
  onPostAnnouncement,
}: AdminSettingsManagerProps) {
  const [activeTab, setActiveTab] = useState<
    'precautions' | 'contacts' | 'risk' | 'notifications' | 'announcements'
  >('precautions');

  // Risk & Expiration & Notification local state
  const [riskForm, setRiskForm] = useState(settings.risk_thresholds);
  const [expirationForm, setExpirationForm] = useState(settings.report_expiration);
  const [notifForm, setNotifForm] = useState(settings.notification_settings);
  const [contactsForm, setContactsForm] = useState(settings.emergency_contacts);

  useEffect(() => {
    setRiskForm(settings.risk_thresholds);
    setExpirationForm(settings.report_expiration);
    setNotifForm(settings.notification_settings);
    setContactsForm(settings.emergency_contacts);
  }, [settings]);

  // Precautions local state
  const [selectedCategory, setSelectedCategory] =
    useState<PrecautionCategory | 'All'>('All');
  const [newPrecaution, setNewPrecaution] = useState<CreateSafetyPrecautionRequest>({
    animal_type: 'Elephant',
    precaution_title: '',
    precaution_description: '',
    display_order: 1,
    is_active: true,
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<UpdateSafetyPrecautionRequest>({});

  // New emergency contact draft
  const [newContact, setNewContact] = useState<Omit<EmergencyContactItem, 'id'>>({
    label: '',
    department: '',
    phone: '',
    region: '',
    notes: '',
  });

  // Broadcast announcement draft
  const [announcement, setAnnouncement] = useState<AdminAnnouncementRequest>({
    title: '',
    message: '',
    risk_level: 'MEDIUM',
    village: '',
  });

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const runAction = async (
    key: string,
    successText: string,
    fn: () => Promise<void>
  ) => {
    setFeedback(null);
    setBusyAction(key);
    try {
      await fn();
      setFeedback({ type: 'success', text: successText });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Operation failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const toggleHighRiskSpecies = (species: AnimalType) => {
    const exists = riskForm.high_risk_species.includes(species);
    setRiskForm({
      ...riskForm,
      high_risk_species: exists
        ? riskForm.high_risk_species.filter((s) => s !== species)
        : [...riskForm.high_risk_species, species],
    });
  };

  const addEmergencyContact = () => {
    if (!newContact.label.trim() || !newContact.phone.trim()) {
      setFeedback({
        type: 'error',
        text: 'Contact label and phone number are required.',
      });
      return;
    }
    const id = `contact-${Date.now()}`;
    const updatedContacts = [
      ...contactsForm.contacts,
      {
        id,
        label: newContact.label.trim(),
        department: newContact.department.trim() || 'Forest Department',
        phone: newContact.phone.trim(),
        region: newContact.region.trim() || 'Local Area',
        notes: newContact.notes?.trim() || undefined,
      },
    ];
    setContactsForm({
      ...contactsForm,
      is_configured: true,
      contacts: updatedContacts,
    });
    setNewContact({ label: '', department: '', phone: '', region: '', notes: '' });
  };

  const removeEmergencyContact = (id: string) => {
    const remaining = contactsForm.contacts.filter((c) => c.id !== id);
    setContactsForm({
      ...contactsForm,
      is_configured: remaining.length > 0,
      contacts: remaining,
    });
  };

  const filteredPrecautions =
    selectedCategory === 'All'
      ? precautions
      : precautions.filter((p) => p.animal_type === selectedCategory);

  const tabs = [
    { id: 'precautions', label: 'Safety Precautions', Icon: Shield },
    { id: 'contacts', label: 'Emergency Contacts', Icon: Phone },
    { id: 'risk', label: 'Risk & Expiration Rules', Icon: Sliders },
    { id: 'notifications', label: 'Notification Settings', Icon: Bell },
    { id: 'announcements', label: 'Broadcast Alert', Icon: Megaphone },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveTab(id);
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === id
                ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                : 'border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-[#FFFFFF] bg-[#111111] text-[#FFFFFF]'
              : 'border-[#DC2626] bg-[#0A0A0A] text-[#DC2626]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Safety Precautions CRUD */}
      {activeTab === 'precautions' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction('create-precaution', 'Safety precaution added.', async () => {
                await onCreatePrecaution(newPrecaution);
                setNewPrecaution({
                  ...newPrecaution,
                  precaution_title: '',
                  precaution_description: '',
                });
              });
            }}
            className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-5"
          >
            <h2 className="mb-3 text-sm font-semibold text-[#FFFFFF]">
              Add Safety Precaution
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                  Category / Species
                </label>
                <select
                  value={newPrecaution.animal_type}
                  onChange={(e) =>
                    setNewPrecaution({
                      ...newPrecaution,
                      animal_type: e.target.value as PrecautionCategory,
                    })
                  }
                  className="w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
                >
                  {PRECAUTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={newPrecaution.precaution_title}
                  onChange={(e) =>
                    setNewPrecaution({
                      ...newPrecaution,
                      precaution_title: e.target.value,
                    })
                  }
                  placeholder="e.g., Maintain safe distance"
                  className="w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:border-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                  Display Order
                </label>
                <input
                  type="number"
                  min={1}
                  value={newPrecaution.display_order ?? 1}
                  onChange={(e) =>
                    setNewPrecaution({
                      ...newPrecaution,
                      display_order: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Instruction Description
              </label>
              <textarea
                required
                rows={2}
                value={newPrecaution.precaution_description}
                onChange={(e) =>
                  setNewPrecaution({
                    ...newPrecaution,
                    precaution_description: e.target.value,
                  })
                }
                placeholder="Clear actionable guidance for farmers..."
                className="w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:border-[#FFFFFF] focus:outline-none"
              />
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={busyAction === 'create-precaution'}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {busyAction === 'create-precaution'
                  ? 'Adding...'
                  : 'Add Precaution'}
              </button>
            </div>
          </form>

          {/* Existing Precautions List */}
          <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#FFFFFF]">
                Configured Safety Precautions ({filteredPrecautions.length})
              </h2>
              <select
                aria-label="Filter precautions by species"
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(
                    e.target.value as PrecautionCategory | 'All'
                  )
                }
                className="rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
              >
                <option value="All">All Categories</option>
                {PRECAUTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              {filteredPrecautions.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-md border border-[#262626] bg-[#111111] p-4"
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <input
                            type="text"
                            value={editDraft.precaution_title ?? item.precaution_title}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                precaution_title: e.target.value,
                              })
                            }
                            className="rounded border border-[#262626] bg-[#0A0A0A] px-2.5 py-1.5 text-xs text-[#FFFFFF] sm:col-span-2"
                          />
                          <label className="inline-flex items-center gap-2 text-xs text-[#FFFFFF]">
                            <input
                              type="checkbox"
                              checked={editDraft.is_active ?? item.is_active}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  is_active: e.target.checked,
                                })
                              }
                              className="h-3.5 w-3.5 accent-[#FFFFFF]"
                            />
                            Active
                          </label>
                        </div>
                        <textarea
                          rows={2}
                          value={
                            editDraft.precaution_description ??
                            item.precaution_description
                          }
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              precaution_description: e.target.value,
                            })
                          }
                          className="w-full rounded border border-[#262626] bg-[#0A0A0A] px-2.5 py-1.5 text-xs text-[#FFFFFF]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditDraft({});
                            }}
                            className="rounded border border-[#262626] bg-[#0A0A0A] px-3 py-1 text-xs text-[#FFFFFF] hover:border-[#FFFFFF]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === `update-${item.id}`}
                            onClick={() =>
                              runAction(
                                `update-${item.id}`,
                                'Precaution updated.',
                                async () => {
                                  await onUpdatePrecaution(item.id, editDraft);
                                  setEditingId(null);
                                  setEditDraft({});
                                }
                              )
                            }
                            className="rounded bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5]"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded border border-[#262626] bg-[#0A0A0A] px-2 py-0.5 text-[11px] font-semibold text-[#FFFFFF]">
                              {item.animal_type}
                            </span>
                            <span className="text-xs font-semibold text-[#FFFFFF]">
                              {item.precaution_title}
                            </span>
                            {!item.is_active && (
                              <span className="rounded border border-[#262626] px-1.5 py-0.5 text-[10px] text-[#A3A3A3]">
                                Inactive
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#A3A3A3]">
                            {item.precaution_description}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditDraft({
                                precaution_title: item.precaution_title,
                                precaution_description: item.precaution_description,
                                is_active: item.is_active,
                                display_order: item.display_order,
                              });
                            }}
                            className="rounded border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === `delete-${item.id}`}
                            onClick={() =>
                              runAction(
                                `delete-${item.id}`,
                                'Precaution removed.',
                                () => onDeletePrecaution(item.id)
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#DC2626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#111111]"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. Emergency Contacts Configuration */}
      {activeTab === 'contacts' && (
        <div className="space-y-5 rounded-lg border border-[#262626] bg-[#0A0A0A] p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              Emergency &amp; Forest Department Contacts
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Configure real, verified emergency phone numbers for farmers. Leave empty
              if not yet verified rather than entering placeholder numbers.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
              Public Notice (shown when contacts are unconfigured or alongside list)
            </label>
            <input
              type="text"
              value={contactsForm.notice}
              onChange={(e) =>
                setContactsForm({ ...contactsForm, notice: e.target.value })
              }
              className="w-full rounded-md border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] focus:border-[#FFFFFF] focus:outline-none"
            />
          </div>

          {/* Add contact */}
          <div className="rounded-md border border-[#262626] bg-[#111111] p-4">
            <h3 className="mb-3 text-xs font-semibold text-[#FFFFFF]">
              Add Contact Entry
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                placeholder="Label (e.g., Range Forest Office)"
                value={newContact.label}
                onChange={(e) =>
                  setNewContact({ ...newContact, label: e.target.value })
                }
                className="rounded border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
              />
              <input
                type="text"
                placeholder="Department"
                value={newContact.department}
                onChange={(e) =>
                  setNewContact({ ...newContact, department: e.target.value })
                }
                className="rounded border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
              />
              <input
                type="text"
                placeholder="Phone Number"
                value={newContact.phone}
                onChange={(e) =>
                  setNewContact({ ...newContact, phone: e.target.value })
                }
                className="rounded border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
              />
              <input
                type="text"
                placeholder="Region / District"
                value={newContact.region}
                onChange={(e) =>
                  setNewContact({ ...newContact, region: e.target.value })
                }
                className="rounded border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
              />
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                placeholder="Optional notes (hours, instructions)"
                value={newContact.notes ?? ''}
                onChange={(e) =>
                  setNewContact({ ...newContact, notes: e.target.value })
                }
                className="min-h-[38px] w-full sm:flex-1 rounded border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
              />
              <button
                type="button"
                onClick={addEmergencyContact}
                className="inline-flex min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-md border border-[#FFFFFF] bg-[#0A0A0A] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#111111]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add to List
              </button>
            </div>
          </div>

          {/* Current List */}
          {contactsForm.contacts.length === 0 ? (
            <p className="text-xs text-[#A3A3A3]">
              No emergency numbers added yet.
            </p>
          ) : (
            <div className="space-y-2">
              {contactsForm.contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#262626] bg-[#111111] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#FFFFFF]">
                      {c.label} — <span className="font-mono">{c.phone}</span>
                    </p>
                    <p className="text-[#A3A3A3]">
                      {c.department} • {c.region}
                      {c.notes ? ` • ${c.notes}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEmergencyContact(c.id)}
                    className="rounded border border-[#DC2626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#111111]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end border-t border-[#262626] pt-4">
            <button
              type="button"
              disabled={busyAction === 'save-contacts'}
              onClick={() =>
                runAction('save-contacts', 'Emergency contacts saved.', () =>
                  onSaveSettings({ emergency_contacts: contactsForm })
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {busyAction === 'save-contacts'
                ? 'Saving...'
                : 'Save Emergency Contacts'}
            </button>
          </div>
        </div>
      )}

      {/* 3. Risk Assessment & Expiration Rules */}
      {activeTab === 'risk' && (
        <div className="space-y-6 rounded-lg border border-[#262626] bg-[#0A0A0A] p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              Risk Assessment Thresholds &amp; Report Expiration
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Configure distance thresholds (km), high-risk species escalation,
              recurrence rules, and automatic report expiration.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                High Risk Max Distance (km)
              </label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                value={riskForm.high_max_km}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    high_max_km: Number(e.target.value) || 2,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Medium Risk Max Distance (km)
              </label>
              <input
                type="number"
                step="0.5"
                min={1}
                value={riskForm.medium_max_km}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    medium_max_km: Number(e.target.value) || 5,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Low Risk Max Distance (km)
              </label>
              <input
                type="number"
                step="0.5"
                min={1}
                value={riskForm.low_max_km}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    low_max_km: Number(e.target.value) || 10,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Alert Dispatch Radius (km)
              </label>
              <input
                type="number"
                step="0.5"
                min={1}
                value={riskForm.alert_radius_km}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    alert_radius_km: Number(e.target.value) || 10,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Recurring Window (hours)
              </label>
              <input
                type="number"
                min={1}
                value={riskForm.recurring_window_hours}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    recurring_window_hours: Number(e.target.value) || 24,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Recurring Sightings Count
              </label>
              <input
                type="number"
                min={1}
                value={riskForm.recurring_min_count}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    recurring_min_count: Number(e.target.value) || 2,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Herd/Pack Escalation Count
              </label>
              <input
                type="number"
                min={1}
                value={riskForm.high_count_escalation_threshold}
                onChange={(e) =>
                  setRiskForm({
                    ...riskForm,
                    high_count_escalation_threshold: Number(e.target.value) || 3,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-[#A3A3A3]">
              High-Risk Escalation Species
            </p>
            <div className="flex flex-wrap gap-2">
              {ANIMAL_TYPES.map((species) => {
                const selected = riskForm.high_risk_species.includes(species);
                return (
                  <button
                    key={species}
                    type="button"
                    onClick={() => toggleHighRiskSpecies(species)}
                    className={`rounded border px-3 py-1.5 text-xs font-medium ${
                      selected
                        ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#000000]'
                        : 'border-[#262626] bg-[#111111] text-[#FFFFFF] hover:border-[#FFFFFF]'
                    }`}
                  >
                    {species}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expiration */}
          <div className="border-t border-[#262626] pt-5">
            <div className="mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#FFFFFF]" />
              <h3 className="text-xs font-semibold text-[#FFFFFF]">
                Report Expiration Rules
              </h3>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                  Default Expiration (hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={expirationForm.default_expiration_hours}
                  onChange={(e) =>
                    setExpirationForm({
                      ...expirationForm,
                      default_expiration_hours: Number(e.target.value) || 24,
                    })
                  }
                  className="min-h-[38px] w-full sm:w-40 rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
                />
              </div>
              <label className="inline-flex min-h-[38px] items-center gap-2 text-xs font-medium text-[#FFFFFF] sm:mt-4">
                <input
                  type="checkbox"
                  checked={expirationForm.auto_expire_enabled}
                  onChange={(e) =>
                    setExpirationForm({
                      ...expirationForm,
                      auto_expire_enabled: e.target.checked,
                    })
                  }
                  className="h-4 w-4 shrink-0 accent-[#FFFFFF]"
                />
                Automatically mark reports as Expired after duration
              </label>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#262626] pt-4">
            <button
              type="button"
              disabled={busyAction === 'save-risk'}
              onClick={() =>
                runAction('save-risk', 'Risk and expiration rules saved.', () =>
                  onSaveSettings({
                    risk_thresholds: riskForm,
                    report_expiration: expirationForm,
                  })
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {busyAction === 'save-risk' ? 'Saving...' : 'Save Rules'}
            </button>
          </div>
        </div>
      )}

      {/* 4. Notification Settings */}
      {activeTab === 'notifications' && (
        <div className="space-y-4 rounded-lg border border-[#262626] bg-[#0A0A0A] p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              Alert Delivery &amp; Notification Settings
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Control real-time in-app alerts, browser Web Push notifications,
              duplicate prevention, and optional SMS integration.
            </p>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: 'in_app_enabled',
                  label: 'In-App Real-Time Alerts (SSE + Notification Centre)',
                  desc: 'Always store and stream alerts to farmers within 10 km.',
                },
                {
                  key: 'push_enabled',
                  label: 'Browser Web Push Notifications',
                  desc: 'Send Web Push notifications to subscribed browsers (falls back safely to in-app if delivery fails).',
                },
                {
                  key: 'prevent_duplicate_alerts',
                  label: 'Prevent Duplicate Alerts Per User & Report',
                  desc: 'Ensure farmers with multiple nearby farms receive only one alert using their closest farm.',
                },
                {
                  key: 'sms_enabled',
                  label: 'Optional SMS Gateway Integration',
                  desc: 'Enable optional SMS dispatch when SMS provider credentials are configured.',
                },
              ] as const
            ).map(({ key, label, desc }) => (
              <label
                key={key}
                className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-[#262626] bg-[#111111] p-4 hover:border-[#FFFFFF]"
              >
                <div>
                  <p className="text-xs font-semibold text-[#FFFFFF]">{label}</p>
                  <p className="mt-0.5 text-xs text-[#A3A3A3]">{desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={notifForm[key]}
                  onChange={(e) =>
                    setNotifForm({ ...notifForm, [key]: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#FFFFFF]"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end border-t border-[#262626] pt-4">
            <button
              type="button"
              disabled={busyAction === 'save-notif'}
              onClick={() =>
                runAction('save-notif', 'Notification settings saved.', () =>
                  onSaveSettings({ notification_settings: notifForm })
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {busyAction === 'save-notif'
                ? 'Saving...'
                : 'Save Notification Settings'}
            </button>
          </div>
        </div>
      )}

      {/* 5. Broadcast Safety Announcement */}
      {activeTab === 'announcements' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(
              'post-announcement',
              'Safety announcement broadcast to farmers.',
              async () => {
                await onPostAnnouncement({
                  ...announcement,
                  village: announcement.village?.trim() || undefined,
                });
                setAnnouncement({
                  title: '',
                  message: '',
                  risk_level: 'MEDIUM',
                  village: '',
                });
              }
            );
          }}
          className="space-y-4 rounded-lg border border-[#262626] bg-[#0A0A0A] p-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              Broadcast Official Safety Announcement
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Send an immediate in-app and real-time safety notice to all active
              farmers or target a specific village.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Announcement Title
              </label>
              <input
                type="text"
                required
                value={announcement.title}
                onChange={(e) =>
                  setAnnouncement({ ...announcement, title: e.target.value })
                }
                placeholder="e.g., Forest Department Night Patrol Advisory"
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
                Priority / Risk Level
              </label>
              <select
                value={announcement.risk_level}
                onChange={(e) =>
                  setAnnouncement({
                    ...announcement,
                    risk_level: e.target.value as RiskLevel,
                  })
                }
                className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF]"
              >
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
              Target Village (leave blank for all active farmers)
            </label>
            <input
              type="text"
              value={announcement.village ?? ''}
              onChange={(e) =>
                setAnnouncement({ ...announcement, village: e.target.value })
              }
              placeholder="Optional village name..."
              className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A3A3A3]">
              Announcement Message
            </label>
            <textarea
              required
              rows={3}
              value={announcement.message}
              onChange={(e) =>
                setAnnouncement({ ...announcement, message: e.target.value })
              }
              placeholder="Write verified safety instructions..."
              className="w-full rounded border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#A3A3A3]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busyAction === 'post-announcement'}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#000000] hover:bg-[#E5E5E5] disabled:opacity-50"
            >
              <Megaphone className="h-3.5 w-3.5" />
              {busyAction === 'post-announcement'
                ? 'Broadcasting...'
                : 'Send Announcement'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
