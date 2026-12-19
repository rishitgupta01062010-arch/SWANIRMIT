import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

/**
 * Web-only document shell. Sets the SWANIRMIT title and metadata for every
 * statically exported page, links the PWA manifest, and registers the
 * self-updating service worker (network-first navigation, never caches API).
 */
const SERVICE_WORKER_SCRIPT = `if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); }); }`;

export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="en">
      <head>
        {headNodes}
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>SWANIRMIT — Made at Home, Crafted with Purpose!</title>
        <meta name="description" content="SWANIRMIT helps you explore simple, traditional, kitchen-based wellness preparations using ingredients you already have at home — with clear, honest safety guidance." />
        <meta name="application-name" content="SWANIRMIT" />
        <meta name="theme-color" content="#1F4D33" />
        <meta name="apple-mobile-web-app-title" content="SWANIRMIT" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta property="og:site_name" content="SWANIRMIT" />
        <meta property="og:title" content="SWANIRMIT — Made at Home, Crafted with Purpose!" />
        <meta property="og:description" content="Traditional kitchen-based wellness preparations, practical beginner guides and responsible safety information." />
        <meta property="og:type" content="website" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/icon.png" />
        <ScrollViewStyleReset />
        <script dangerouslySetInnerHTML={{ __html: SERVICE_WORKER_SCRIPT }} />
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
