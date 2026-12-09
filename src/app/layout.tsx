import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/api";
import Script from "next/script";
import JsonLd from "@/components/JsonLd";
import { Suspense } from "react";
import MetaPixelRouteTracker from "@/components/MetaPixelRouteTracker";
import AnalyticsTrackerProvider from "@/components/AnalyticsTrackerProvider";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const siteTitle = "Medvarn | Buy Scrub Suits, Solitaire Scrubs & Medical Uniforms Online India";
const siteDescription =
  "Buy premium scrub suits, Solitaire scrubs, cotton t-shirts, full sleeve compression underscrubs, surgical caps, surgical gowns, and bulk medical apparel online at Medvarn. Superior comfort, 4-way stretch performance fabrics, designed for doctors and healthcare professionals in India.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: siteTitle,
    template: "%s | Medvarn Medical Scrubs",
  },
  description: siteDescription,
  keywords: [
    "scrub suit",
    "scrub suits online",
    "scrub suit for men",
    "scrub suit for women",
    "solitaire scrub suit",
    "medical scrubs India",
    "doctor scrubs",
    "nurse uniform",
    "cotton t shirt doctors",
    "full sleeve compression underscrub",
    "surgical cap",
    "surgical gown",
    "bulk order scrubs",
    "Medvarn",
  ],
  authors: [{ name: "Medvarn" }],
  creator: "Medvarn",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "Medvarn",
    title: siteTitle,
    description: siteDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
  alternates: {
    canonical: SITE_URL,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION || "",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#008080",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Medvarn",
    "url": SITE_URL,
    "logo": `${SITE_URL}/logo.png`,
    "sameAs": [
      "https://www.instagram.com/medvarn/",
      "https://www.facebook.com/medvarn/",
      "https://www.linkedin.com/company/medvarn/"
    ],
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+91-8976488911",
      "contactType": "customer service",
      "areaServed": "IN",
      "availableLanguage": "en"
    }
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "Medvarn",
    "url": SITE_URL,
    "potentialAction": {
      "@type": "SearchAction",
      "target": `${SITE_URL}/products?search={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  };

  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${inter.variable}`}>
      <head>
        {/* Preconnect to CloudFront CDN for instant image preloading */}
        <link rel="preconnect" href="https://d2tnzshqdaedbc.cloudfront.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://d2tnzshqdaedbc.cloudfront.net" />

        {/* Preload Mobile LCP Hero Image for 90+ Lighthouse Score */}
        <link
          rel="preload"
          as="image"
          href="https://d2tnzshqdaedbc.cloudfront.net/home-hero-1-mob.jpg"
          media="(max-width: 768px)"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="https://d2tnzshqdaedbc.cloudfront.net/home-hero-1.jpg"
          media="(min-width: 769px)"
          fetchPriority="high"
        />
      </head>
      <body>
        <Suspense fallback={null}>
          <MetaPixelRouteTracker />
        </Suspense>
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-PSB9CR4W"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <JsonLd data={organizationSchema as unknown as Record<string, unknown>} />
        <JsonLd data={websiteSchema as unknown as Record<string, unknown>} />
        <Suspense fallback={null}>
          <AnalyticsTrackerProvider>
            {children}
          </AnalyticsTrackerProvider>
        </Suspense>

        {/* High performance async script loading */}
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','GTM-PSB9CR4W');
            `,
          }}
        />
        <Script
          id="meta-pixel"
          strategy="lazyOnload"
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '1039186435194125');
              fbq('track', 'PageView');
            `,
          }}
        />
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            height={1}
            width={1}
            style={{ display: "none" }}
            src="https://www.facebook.com/tr?id=1039186435194125&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>
      </body>
    </html>
  );
}
