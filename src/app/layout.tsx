import type { Metadata } from 'next';
import './globals.css';
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: 'QoreLiving', description: 'Smart Residential & Community Operating System', manifest: '/manifest.json' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="es" className={cn("font-sans")}><body>{children}</body></html>; }
