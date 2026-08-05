import localFont from 'next/font/local';

// UI / body face.
export const inter = localFont({
  src: './fonts/InterVariable.woff2',
  variable: '--font-sans',
  weight: '100 900',
  display: 'swap',
});

// Display face — warm serif, used with restraint for headings and money.
export const fraunces = localFont({
  src: './fonts/Fraunces.ttf',
  variable: '--font-display',
  weight: '300 900',
  display: 'swap',
});
