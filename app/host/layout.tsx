import { Metadata } from 'next';
import HostHeader from './host-header';

export const metadata: Metadata = {
  title: 'Panel de Anfitrión | EcoBooking',
  description: 'Gestiona tus alojamientos y visualiza tus ganancias en EcoBooking Santa Marta.',
};

export default function HostLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-900 flex flex-col text-slate-800 dark:text-slate-100 antialiased">
      <HostHeader />

      {/* Contenido Principal */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-300">
        {children}
      </main>
    </div>
  );
}
