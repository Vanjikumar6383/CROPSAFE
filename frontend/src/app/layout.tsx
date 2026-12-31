import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WildGuard – Smart Wildlife Intrusion Alert & Crop Protection',
  description:
    'Community-based wildlife sighting alerts, 10 km geospatial proximity detection, and crop protection coordination for rural farming communities.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-hidden bg-[#000000] text-[#FFFFFF] antialiased selection:bg-[#FFFFFF] selection:text-[#000000]">
        {children}
      </body>
    </html>
  );
}
