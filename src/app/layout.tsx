import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { AnimatedMeshBackground } from '@/components/AnimatedMeshBackground';
import { getSessionUser } from '@/lib/auth';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Lost & Found Detective — AI-Assisted Community Recovery',
  description:
    'Intelligently match lost and found items with transparent factor breakdowns, privacy-first ownership verification, human review, and safe public handovers.',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#111111] text-slate-100 relative">
        <AnimatedMeshBackground />
        <div className="relative z-10 min-h-screen flex flex-col">
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>
          <Navbar initialUser={user} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <footer className="border-t border-white/10 bg-[#111111]/75 backdrop-blur-md mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-300">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">
                  Lost &amp; Found Detective
                </span>
                <span aria-hidden="true">·</span>
                <span>Privacy-first, human-verified community recovery</span>
              </div>
              <nav aria-label="Footer navigation" className="flex flex-wrap gap-5">
                <Link href="/browse" className="hover:text-cyan-300 underline-offset-4 hover:underline">
                  Browse Items
                </Link>
                <Link href="/report/new" className="hover:text-cyan-300 underline-offset-4 hover:underline">
                  Report Item
                </Link>
                <Link href="/dashboard" className="hover:text-cyan-300 underline-offset-4 hover:underline">
                  Dashboard
                </Link>
                <Link href="/settings" className="hover:text-cyan-300 underline-offset-4 hover:underline">
                  Settings &amp; Engine Status
                </Link>
              </nav>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
