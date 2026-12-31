'use client';

import * as React from 'react';
import Link from 'next/link';
import { Camera, CheckCircle2, MapPin, Upload } from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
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
  StatusBadge,
  Textarea,
} from '@/components/ui';
import { ApiError, reportsApi } from '@/lib/client-api';
import {
  ANIMAL_TYPES,
  type AnimalType,
  type CreateReportResponse,
  type MovementDirection,
} from '@/types';

const MOVEMENT_DIRECTIONS: MovementDirection[] = [
  'Unknown',
  'North',
  'Northeast',
  'East',
  'Southeast',
  'South',
  'Southwest',
  'West',
  'Northwest',
  'Stationary',
];

function getDefaultDateTimeLocal(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function ReportSightingContent() {
  const { user, farms } = useAuth();
  const primaryFarm = React.useMemo(
    () => farms.find((f) => f.is_primary) ?? farms[0] ?? null,
    [farms]
  );

  const [animalType, setAnimalType] = React.useState<AnimalType>('Elephant');
  const [animalCount, setAnimalCount] = React.useState<string>('1');
  const [locationName, setLocationName] = React.useState('');
  const [village, setVillage] = React.useState(user?.village || '');
  const [reportedAt, setReportedAt] = React.useState<string>(
    getDefaultDateTimeLocal
  );
  const [movementDirection, setMovementDirection] =
    React.useState<MovementDirection>('Unknown');
  const [description, setDescription] = React.useState('');

  const [latitude, setLatitude] = React.useState<number | null>(
    primaryFarm?.latitude ?? null
  );
  const [longitude, setLongitude] = React.useState<number | null>(
    primaryFarm?.longitude ?? null
  );
  const [locationConsent, setLocationConsent] = React.useState<boolean>(true);

  const [imageUrl, setImageUrl] = React.useState<string>('');
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submittedResult, setSubmittedResult] =
    React.useState<CreateReportResponse | null>(null);

  React.useEffect(() => {
    if (user?.village && !village) {
      setVillage(user.village);
    }
  }, [user?.village, village]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingImage(true);
    try {
      const res = await reportsApi.uploadImage(file);
      setImageUrl(res.image_url);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to upload image. Ensure it is JPEG/PNG/WebP under 5 MB.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (latitude === null || longitude === null) {
      setError(
        'Please select the sighting location using GPS, map pin, or coordinates.'
      );
      return;
    }

    const parsedCount = Number(animalCount);
    if (!Number.isInteger(parsedCount) || parsedCount < 1) {
      setError('Number of animals must be a whole number of at least 1.');
      return;
    }

    setSubmitting(true);
    try {
      const isoTime = reportedAt
        ? new Date(reportedAt).toISOString()
        : new Date().toISOString();

      const res = await reportsApi.create({
        animal_type: animalType,
        animal_count: parsedCount,
        latitude,
        longitude,
        location_name: locationName.trim() || undefined,
        village: village.trim() || undefined,
        reported_at: isoTime,
        movement_direction: movementDirection,
        description: description.trim() || undefined,
        image_url: imageUrl || undefined,
      });

      setSubmittedResult(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to submit wildlife sighting report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedResult(null);
    setDescription('');
    setImageUrl('');
    setReportedAt(getDefaultDateTimeLocal());
    setError(null);
  };

  if (submittedResult) {
    const { report, alerts_dispatched, push_sent, push_failed } =
      submittedResult;
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#FFFFFF]" />
              <CardTitle>Wildlife Sighting Report Submitted</CardTitle>
            </div>
            <StatusBadge status={report.status} />
          </div>
          <CardDescription>
            Your sighting has been saved and checked against all registered
            farms within 10 km.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AlertBanner
            variant="success"
            title={`${report.animal_type} (${report.animal_count}) recorded`}
            message={`Generated ${alerts_dispatched} alert(s) for nearby farmers within 10 km.${
              push_sent > 0 || push_failed > 0
                ? ` Browser push delivered: ${push_sent}, fallback retained in-app: ${push_failed}.`
                : ''
            } Report status starts as "${report.status}" until confirmed by nearby farmers.`}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg border border-[#262626] bg-[#111111] text-sm">
            <div>
              <p className="text-xs text-[#A3A3A3]">Location</p>
              <p className="font-medium text-[#FFFFFF] mt-0.5">
                {report.location_name || report.village || 'Pinned Location'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A3A3A3]">Coordinates</p>
              <p className="font-mono text-xs text-[#FFFFFF] mt-1">
                {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A3A3A3]">Reported At</p>
              <p className="font-medium text-[#FFFFFF] mt-0.5">
                {new Date(report.reported_at).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href={`/map?report=${encodeURIComponent(report.id)}`}>
              <Button variant="primary">View on Wildlife Map</Button>
            </Link>
            <Link href="/community">
              <Button variant="outline">View Community Reports</Button>
            </Link>
            <Button variant="secondary" onClick={handleResetForm}>
              Submit Another Report
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && <AlertBanner variant="danger" message={error} />}

      <AlertBanner
        variant="info"
        message="New sighting reports are labeled as Unverified until confirmed by nearby farmers. WildGuard alerts farmers within a 10 km radius based on reported coordinates."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Sighting Details</CardTitle>
            <CardDescription>
              Provide accurate species, count, and observation details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Animal Type"
                required
                value={animalType}
                onChange={(e) => setAnimalType(e.target.value as AnimalType)}
                options={ANIMAL_TYPES.map((t) => ({ value: t, label: t }))}
              />
              <Input
                label="Number of Animals"
                required
                type="number"
                min={1}
                max={500}
                value={animalCount}
                onChange={(e) => setAnimalCount(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Date & Time of Sighting"
                required
                type="datetime-local"
                value={reportedAt}
                onChange={(e) => setReportedAt(e.target.value)}
              />
              <Select
                label="Movement Direction (if known)"
                value={movementDirection}
                onChange={(e) =>
                  setMovementDirection(e.target.value as MovementDirection)
                }
                options={MOVEMENT_DIRECTIONS.map((dir) => ({
                  value: dir,
                  label: dir,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Sighting Location / Landmark"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g. Near East Canal Road"
              />
              <Input
                label="Village Name"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="e.g. Masinagudi"
              />
            </div>

            <Textarea
              label="Description / Field Notes"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe herd behavior, crop area affected, or visibility conditions..."
            />

            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#FFFFFF]">
                Animal Photograph (Optional)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#262626] bg-[#111111] hover:bg-[#1A1A1A] text-sm font-medium text-[#FFFFFF] cursor-pointer">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    disabled={uploadingImage}
                    className="sr-only"
                  />
                </label>
                {imageUrl && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#FFFFFF]">
                    <Camera className="h-3.5 w-3.5" />
                    Photo attached
                  </span>
                )}
              </div>
              {imageUrl && (
                <div className="mt-2 relative w-full max-w-[192px] h-32 rounded-md border border-[#262626] overflow-hidden bg-[#111111]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Uploaded wildlife sighting preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sighting Location Selection</CardTitle>
            <CardDescription>
              Detect your current GPS location or place a pin manually on the map.
              Selected coordinates are previewed before submission.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FarmLocationPicker
              label="Pin Sighting Coordinates"
              latitude={latitude}
              longitude={longitude}
              onChange={({ latitude: lat, longitude: lng }) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
              locationConsent={locationConsent}
              onConsentChange={setLocationConsent}
              requireConsent
              consentLabel="I consent to capturing GPS / map coordinates for this wildlife sighting report."
            />

            {latitude !== null && longitude !== null && (
              <div className="p-3 rounded-md border border-[#262626] bg-[#111111] flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[#FFFFFF]">
                  <MapPin className="h-3.5 w-3.5" />
                  Selected Sighting Coordinates
                </span>
                <span className="font-mono text-[#FFFFFF]">
                  {latitude.toFixed(6)}, {longitude.toFixed(6)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
        <Link href="/dashboard" className="w-full sm:w-auto">
          <Button variant="outline" fullWidth className="sm:w-auto">
            Cancel
          </Button>
        </Link>
        <Button type="submit" size="lg" loading={submitting} className="w-full sm:w-auto">
          Submit Report &amp; Alert Nearby Farmers
        </Button>
      </div>
    </form>
  );
}

export default function ReportSightingPage() {
  return (
    <AppShell
      title="Report Animal Sighting"
      description="Submit a wildlife sighting to trigger automatic 10 km proximity alerts."
    >
      <ReportSightingContent />
    </AppShell>
  );
}
