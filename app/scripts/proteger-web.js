// Después de "expo export": le agrega a la página qué puede cargar y con qué servidor puede hablar.
// Si alguien lograra meter código en la app, el navegador no lo deja correr ni mandar datos a otro lado.
// Se hace al compilar porque la dirección de la API cambia: sale de EXPO_PUBLIC_API_URL.
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

require('@expo/env').load(join(__dirname, '..'), { silent: true });

if (process.env.VERCEL && !process.env.EXPO_PUBLIC_API_URL) throw new Error('Falta EXPO_PUBLIC_API_URL en las variables de Vercel.');
const api = new URL(process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3011').origin;

const politica = [
  "default-src 'none'",
  "script-src 'self'",
  // React Native arma sus estilos en la página
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src 'self' ${api}`,
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const archivo = join(__dirname, '..', 'dist', 'index.html');
const html = readFileSync(archivo, 'utf8');
if (!html.includes('<meta charset="utf-8" />')) throw new Error('No se encontró dónde poner la protección en dist/index.html.');
writeFileSync(archivo, html.replace('<meta charset="utf-8" />', `$&\n    <meta http-equiv="Content-Security-Policy" content="${politica}" />`));
console.log(`Página protegida. API: ${api}`);
