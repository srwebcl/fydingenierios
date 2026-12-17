import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import { GoogleAnalytics } from '@next/third-parties/google';
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

const SITE_URL = 'https://www.fydingenieria.cl';
const SITE_NAME = 'F&D Ingeniería';
const DESCRIPTION = "Ingeniería en mantenimiento predictivo, confiabilidad y gestión de activos en Rancagua y todo Chile. Análisis de vibraciones, RCM, termografía y capacitaciones técnicas certificables.";

// favicon / apple-icon / imagen para compartir: src/app/icon.png, apple-icon.png y opengraph-image.jpg (logo oficial)
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${SITE_NAME} | Mantenimiento Predictivo, Confiabilidad y Capacitación Industrial`,
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    locale: 'es_CL',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Ingeniería en Mantenimiento`,
    description: DESCRIPTION,
  },
};

// Datos estructurados: Google usa WebSite.name como nombre del sitio en los resultados
const schemaJSON = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": SITE_NAME,
    "alternateName": ["FYD Ingeniería", "F&D Ingeniería en Mantenimiento", "Ingeniería en Mantenimiento F&D SpA"],
    "url": `${SITE_URL}/`,
  },
  {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "name": SITE_NAME,
    "alternateName": ["FYD Ingeniería", "F&D Ingeniería en Mantenimiento"],
    "legalName": "Ingeniería en Mantenimiento F&D SpA",
    "url": `${SITE_URL}/`,
    "logo": `${SITE_URL}/logo.jpeg`,
    "image": `${SITE_URL}/logo.jpeg`,
    "telephone": "+56983894138",
    "email": "contacto@fydingenieria.cl",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Rancagua",
      "addressRegion": "Región del Libertador General Bernardo O'Higgins",
      "addressCountry": "CL"
    },
    "areaServed": "CL",
    "sameAs": ["https://www.linkedin.com/company/f-d-ingenier%C3%ADa-en-mantenimiento/"]
  },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" translate="no" suppressHydrationWarning className={`${inter.variable} ${sora.variable} h-full antialiased`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaJSON) }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col font-sans bg-background text-foreground">
        {children}
        <GoogleAnalytics gaId="AW-18371400854" />
      </body>
    </html>
  );
}
