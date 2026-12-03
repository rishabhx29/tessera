import {
  DOWNLOAD,
  FAQ,
  LAST_UPDATED,
  REPO,
  SITE_NAME,
  SITE_URL,
  SOFTWARE_VERSION,
} from '../data/site';

const DESCRIPTION =
  'Tessera is a free, offline desktop search app for Windows. It finds photos by description and reads the text inside screenshots, PDFs and Word documents on your own machine.';

/**
 * JSON-LD for the single-page site. Kept next to the FAQ data so the visible
 * answers and the FAQPage markup can never drift apart.
 */
export function structuredData(): string {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        description: DESCRIPTION,
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}/#organization` },
        dateModified: LAST_UPDATED,
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Tessera contributors',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/favicon.svg`,
        sameAs: [REPO],
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}/#app`,
        name: SITE_NAME,
        applicationCategory: 'UtilitiesApplication',
        applicationSubCategory: 'Desktop search',
        operatingSystem: 'Windows 10, Windows 11',
        softwareVersion: SOFTWARE_VERSION,
        url: `${SITE_URL}/`,
        downloadUrl: DOWNLOAD,
        license: 'https://opensource.org/license/mit',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        description: DESCRIPTION,
        featureList: [
          'Search photos by description',
          'Read text inside screenshots with OCR',
          'Search text-layer PDFs and Word documents',
          'One query across pictures, words and documents',
          'Works offline at query time',
          'Summon from any app with Ctrl+Alt+T',
        ],
        screenshot: `${SITE_URL}/media/app-results.webp`,
        publisher: { '@id': `${SITE_URL}/#organization` },
        dateModified: LAST_UPDATED,
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: FAQ.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  // A literal closing script tag inside the payload would end the block early.
  return JSON.stringify(graph).replace(/</g, '\\u003c');
}
