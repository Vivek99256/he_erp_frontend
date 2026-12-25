import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { tokensCss } from '@/lib/tokens-css';
import { Providers } from '@/components/providers';

const inter = localFont({ src: '../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', variable: '--font-inter', display: 'swap', weight: '100 900' });
const jakarta = localFont({ src: '../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2', variable: '--font-jakarta', display: 'swap', weight: '200 800' });

export const metadata: Metadata = { title: { default: 'Scholar Clone College ERP', template: '%s | Scholar Clone ERP' }, description: 'Premium College ERP design system' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2563EB' };

/** Sets the chosen theme before the first paint, so a dark page does not flash white. */
const themeScript = "try{if(JSON.parse(localStorage.getItem('erp-ui')).state.theme==='dark')document.documentElement.dataset.theme='dark'}catch(e){}";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head><style dangerouslySetInnerHTML={{ __html: tokensCss }} /><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
