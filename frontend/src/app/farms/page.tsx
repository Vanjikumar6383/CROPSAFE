'use client';

import * as React from 'react';
import { Edit3, Home, MapPin, Plus, Trash2 } from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import { FarmLocationPicker } from '@/components/maps';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
} from '@/components/ui';
import { ApiError, farmsApi } from '@/lib/client-api';
import type { Farm } from '@/types';

function FarmsContent() {
  const { refreshSession } = useAuth();
  const [farms, setFarms] = React.useState<Farm[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingFarm, setEditingFarm] = React.useState<Farm | null>(null);

  const [farmName, setFarmName] = React.useState('');
  const [latitude, setLatitude] = React.useState<number | null>(null);
  const [longitude, setLongitude] = React.useState<number | null>(null);
  const [locationConsent, setLocationConsent] = React.useState(false);
  const [isPrimary, setIsPrimary] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

  const loadFarms = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await farmsApi.list();
      setFarms(res.farms);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load farms.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadFarms();
  }, [loadFarms]);

  const openCreateModal = () => {
    setEditingFarm(null);
    setFarmName('');
    setLatitude(farms[0]?.latitude ?? null);
    setLongitude(farms[0]?.longitude ?? null);
    setLocationConsent(false);
    setIsPrimary(farms.length === 0);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (farm: Farm) => {
    setEditingFarm(farm);
    setFarmName(farm.farm_name);
    setLatitude(farm.latitude);
    setLongitude(farm.longitude);
    setLocationConsent(farm.location_consent);
    setIsPrimary(farm.is_primary);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSuccess(null);

    if (!farmName.trim()) {
      setModalError('Farm name is required.');
      return;
    }
    if (latitude === null || longitude === null) {
      setModalError('Please select farm coordinates on the map.');
      return;
    }
    if (!editingFarm && !locationConsent) {
      setModalError('Location consent is required to register a farm.');
      return;
    }

    setSaving(true);
    try {
      if (editingFarm) {
        await farmsApi.update(editingFarm.id, {
          farm_name: farmName.trim(),
          latitude,
          longitude,
          is_primary: isPrimary,
        });
        setSuccess(`Updated farm "${farmName.trim()}".`);
      } else {
        await farmsApi.create({
          farm_name: farmName.trim(),
          latitude,
          longitude,
          location_consent: locationConsent,
          is_primary: isPrimary,
        });
        setSuccess(`Added farm "${farmName.trim()}".`);
      }
      setModalOpen(false);
      await loadFarms();
      await refreshSession();
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : 'Unable to save farm location.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimary = async (farm: Farm) => {
    setError(null);
    setSuccess(null);
    try {
      await farmsApi.update(farm.id, { is_primary: true });
      setSuccess(`"${farm.farm_name}" is now your primary farm.`);
      await loadFarms();
      await refreshSession();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to set primary farm.'
      );
    }
  };

  const handleDeleteFarm = async (farm: Farm) => {
    setError(null);
    setSuccess(null);
    try {
      await farmsApi.remove(farm.id);
      setSuccess(`Removed farm "${farm.farm_name}".`);
      await loadFarms();
      await refreshSession();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to delete farm.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="danger" message={error} />}
      {success && <AlertBanner variant="success" message={success} />}

      <AlertBanner
        variant="info"
        message="All registered farm locations are monitored for wildlife sightings within 10 km. If an animal is reported near multiple parcels you own, WildGuard alerts you once using your closest farm distance."
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-[#A3A3A3]">
          {farms.length} registered farm parcel{farms.length === 1 ? '' : 's'}
        </p>
        <Button onClick={openCreateModal} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Farm Location
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <Card key={i} padding="md" className="animate-pulse">
              <div className="h-5 w-40 bg-[#111111] rounded mb-2" />
              <div className="h-4 w-56 bg-[#111111] rounded" />
            </Card>
          ))}
        </div>
      ) : farms.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="No farm locations registered"
          description="Add your primary agricultural land coordinates to activate 10 km wildlife proximity alerts."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Register First Farm
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {farms.map((farm) => (
            <Card key={farm.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Home className="h-4 w-4 text-[#FFFFFF]" />
                    {farm.farm_name}
                  </CardTitle>
                  <CardDescription className="font-mono text-xs mt-1">
                    {farm.latitude.toFixed(6)}, {farm.longitude.toFixed(6)}
                  </CardDescription>
                </div>
                {farm.is_primary && <Badge variant="solid">Primary Farm</Badge>}
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#A3A3A3]">
                  Added {new Date(farm.created_at).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  {!farm.is_primary && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleSetPrimary(farm)}
                    >
                      Set Primary
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(farm)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  {farms.length > 1 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleDeleteFarm(farm)}
                      aria-label={`Delete ${farm.farm_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFarm ? 'Edit Farm Location' : 'Add Farm Location'}
        description="Use GPS detection, address search, or click on the map to pin your farm coordinates."
        size="lg"
      >
        <form onSubmit={handleSaveFarm} className="space-y-4">
          {modalError && <AlertBanner variant="danger" message={modalError} />}

          <Input
            label="Farm Name"
            required
            value={farmName}
            onChange={(e) => setFarmName(e.target.value)}
            placeholder="e.g. South Banana Orchard"
          />

          <FarmLocationPicker
            label="Farm Coordinates"
            latitude={latitude}
            longitude={longitude}
            onChange={({ latitude: lat, longitude: lng }) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
            locationConsent={locationConsent}
            onConsentChange={setLocationConsent}
            requireConsent={!editingFarm}
          />

          <label className="flex items-center gap-2 text-sm text-[#FFFFFF] cursor-pointer">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="h-4 w-4 accent-[#FFFFFF] rounded cursor-pointer"
            />
            Set as primary farm reference location
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#262626]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving} className="w-full sm:w-auto">
              {editingFarm ? 'Save Changes' : 'Save Farm Location'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function FarmsPage() {
  return (
    <AppShell
      title="My Farm Locations"
      description="Manage one or more agricultural parcel coordinates used for 10 km wildlife alert calculations."
    >
      <FarmsContent />
    </AppShell>
  );
}
