import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'react-hot-toast'
import Providers from '@/components/Providers'

export const metadata: Metadata = {
  title: 'Hulkaroy',
  description: 'Guruhlar va ballar boshqaruvi tizimi',
  icons: {
    icon: "./img/h.png",
    shortcut: "./img/h.png",
    apple: "./img/h.png",
  },
  manifest: "/manifest.json",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="noise grid-bg min-h-screen">
        <Providers>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: '#12121f',
                color: '#e2e2f0',
                border: '1px solid #1e1e35',
                borderRadius: '16px',
                fontFamily: 'DM Sans, sans-serif',
                fontSize: '14px',
                fontWeight: '500',
              },
              success: { iconTheme: { primary: '#00b894', secondary: '#12121f' } },
              error: { iconTheme: { primary: '#e17055', secondary: '#12121f' } },
            }}
          />
        </Providers>
      </body>
    </html>
  )
}
