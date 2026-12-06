import './globals.css';

const SITE_URL = 'https://acadpk.com';

export const viewport = {
  themeColor: '#00321f',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'AcadPK — Academy, Tuition, Quran & IELTS Management Software in Pakistan',
    template: '%s | AcadPK',
  },
  description:
    'Academy management software built for Pakistan. Streamline attendance, fee challans, student records, WhatsApp fee reminders, and Quran & IELTS batch tracking for schools, tuition centers, and coaching institutes.',
  applicationName: 'AcadPK',
  keywords: [
    'AcadPK',
    'Academy Management System Pakistan',
    'Tuition Center Management Software Pakistan',
    'School Management Software Pakistan',
    'Fee Challan & Voucher Generator',
    'Quran Academy Management Software',
    'IELTS Coaching Management Software',
    'WhatsApp Fee Reminder Pakistan',
    'Codist Solutions',
  ],
  authors: [{ name: 'Codist Solutions', url: 'https://codistsolutions.com' }],
  creator: 'Codist Solutions',
  publisher: 'Codist Solutions',
  category: 'Education & Academy Management Software',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    title: 'AcadPK — Academy, Tuition, Quran & IELTS Management in Pakistan',
    description:
      'Empowering institutes across Pakistan with fast attendance, fee vouchers, WhatsApp follow-ups, and Quran & IELTS tracking. Built by Codist Solutions.',
    url: SITE_URL,
    siteName: 'AcadPK',
    locale: 'en_PK',
    type: 'website',
    images: [
      {
        url: '/images/academy-life.jpg',
        alt: 'AcadPK classroom and institute management in Pakistan',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AcadPK — Academy Management Software in Pakistan',
    description:
      'Attendance, fees, WhatsApp follow-ups, and Quran & IELTS tracking built for academies in Pakistan by Codist Solutions.',
    creator: '@acadpk',
    images: ['/images/academy-life.jpg'],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'AcadPK',
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
      email: 'support@acadpk.com',
      parentOrganization: {
        '@type': 'Organization',
        name: 'Codist Solutions',
        url: 'https://codistsolutions.com',
      },
      areaServed: {
        '@type': 'Country',
        name: 'Pakistan',
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#software`,
      name: 'AcadPK',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      url: SITE_URL,
      description:
        'Institutional management software for Pakistani schools, tuition academies, Quran teaching centers, and IELTS institutes, covering attendance, fee vouchers, and parent WhatsApp updates.',
      creator: {
        '@id': `${SITE_URL}/#organization`,
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'PKR',
        price: '999',
        description: 'Includes a 30-day free trial with plans starting at PKR 999/month.',
      },
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        {/* Preconnect to external font providers */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />

        {/* Google Fonts: Inter & Plus Jakarta Sans */}
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&display=swap"
          rel="stylesheet"
        />

        {/* Google Material Symbols Outlined Icon Font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />

        {/* Structured Data for Search & AI Engines */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-background text-on-background font-sans antialiased min-h-screen flex flex-col selection:bg-secondary-container selection:text-on-secondary-container">
        {children}
      </body>
    </html>
  );
}