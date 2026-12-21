import '@/app/ui/global.css';
import { inter } from '@/app/ui/fonts';
import { Metadata } from 'next';
import LayoutWrapper from '@/app/ui/panel/layout-wrapper';
import WelcomeBanner from '@/app/ui/welcome-banner';
import { getSiteUrl } from '@/app/lib/site-url';

const SITE_URL = getSiteUrl();
const DEFAULT_TITLE = 'Alquiler Vacacional en Santa Marta y Colombia | EcoBooking';
const DEFAULT_DESCRIPTION =
  'Reserva directa sin comisiones en apartamentos frente al mar, cabañas en Tayrona y Minca, casas y fincas vacacionales en Santa Marta y Cartagena.';
const DEFAULT_OG_IMAGE = '/og-ecobooking.jpg';

export const metadata: Metadata = {
  title: {
    template: '%s | EcoBooking',
    default: DEFAULT_TITLE,
  },
  description: DEFAULT_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    url: SITE_URL,
    siteName: 'EcoBooking',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'EcoBooking Santa Marta — Apartamentos, Cabañas y Casas Vacacionales',
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: { children: React.ReactNode }) {
  return (
    <html className={`${inter.className} antialiased`} lang="es" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                if (localStorage.getItem('theme') === 'dark') {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 relative transition-colors duration-200">
        <div className="fixed top-0 left-0 right-0 z-[100] pointer-events-none">
          <div className="pointer-events-auto">
            <WelcomeBanner />
          </div>
        </div>
        <LayoutWrapper>{children}</LayoutWrapper>
      </body>
    </html>
  );
}
