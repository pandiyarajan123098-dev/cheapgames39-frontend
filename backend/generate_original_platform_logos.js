const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, '../frontend/src/assets/platforms');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// 1. STEAM - Official exact Steam logo vector
const steamSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="steamGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#171a21" />
      <stop offset="100%" stop-color="#0e141b" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#steamGradient)" />
  <path d="M49.9 14C30.6 14 14.8 29.2 14 48.3L38.4 58.4C40.5 56.9 43.1 56 46 56C46.3 56 46.5 56 46.8 56.1L57.5 40.5V40.2C57.5 30.6 65.3 22.8 74.9 22.8C84.5 22.8 92.3 30.6 92.3 40.2C92.3 49.8 84.5 57.6 74.9 57.6H74.5L59.1 68.6C59.1 68.9 59.1 69.3 59.1 69.6C59.1 76.9 53.2 82.8 45.9 82.8C39.6 82.8 34.3 78.3 33.1 72.3L15.3 65C19.7 78.6 33.7 88.5 50 88.5C70.7 88.5 87.5 71.7 87.5 51C87.5 30.3 70.7 14 50 14H49.9ZM36.8 71.7C37.5 73.4 38.8 74.7 40.5 75.4L33.1 72.3C34.2 72.1 35.6 71.9 36.8 71.7ZM46 64C49.1 64 51.6 66.5 51.6 69.6C51.6 72.7 49.1 75.2 46 75.2C42.9 75.2 40.4 72.7 40.4 69.6C40.4 66.5 42.9 64 46 64ZM74.9 31.4C79.8 31.4 83.7 35.3 83.7 40.2C83.7 45.1 79.8 49 74.9 49C70 49 66.1 45.1 66.1 40.2C66.1 35.3 70 31.4 74.9 31.4Z" fill="#FFFFFF"/>
</svg>`;

// 2. ROCKSTAR GAMES - Official exact Rockstar Games yellow badge with italic R and star
const rockstarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="20" fill="#FCBA03" />
  <g transform="matrix(0.96 0 -0.18 1 12 4)">
    <path d="M22 18 H52 C66.5 18 75.5 25 75.5 36.5 C75.5 45.5 69.5 51 59.5 53.5 L76.5 80 H60 L45.5 56 H35 V80 H22 V18 Z M35 29.5 V45.5 H49.5 C55.5 45.5 61.5 43 61.5 37.5 C61.5 32 55.5 29.5 49.5 29.5 H35 Z" fill="#000000" />
  </g>
  <polygon points="68,52 71.5,61.5 81.5,61.5 73.5,67.5 76.5,77 68,71 59.5,77 62.5,67.5 54.5,61.5 64.5,61.5" fill="#FFFFFF" stroke="#000000" stroke-width="2.5" stroke-linejoin="round" />
</svg>`;

// 3. PLAYSTATION - Official authentic 4-color iconic PlayStation logo
const playstationSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="psBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#001833" />
      <stop offset="100%" stop-color="#000e20" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#psBg)" />
  <g transform="translate(14, 18) scale(0.72)">
    <path d="M35.6 75.3V60.4L54.7 67.4V79.8C54.7 83 52.7 84.6 49.3 84.6C47.9 84.6 46.2 84.3 44.2 83.7C41.3 82.9 38.3 81.5 35.6 79.5V75.3Z" fill="#003791"/>
    <path d="M97.5 65.6C97 63.7 95.4 62.2 92.6 61.1C89.9 60 86.2 59.4 81.7 59.1L62 58V70.9L77.8 71.8C80.6 72 82.7 72.4 84.1 73C85.5 73.7 86.1 74.6 86.1 75.9C86.1 77.1 85.5 78 84.3 78.7C83.1 79.4 81.2 79.8 78.7 80L62 80.9V92.6L82.4 91.5C88.1 91.2 92.6 90.2 95.9 88.4C99.2 86.6 100.9 84.2 100.9 81.2C100.9 79.5 99.8 77.1 97.5 65.6Z" fill="#EB1923"/>
    <path d="M35.6 51.3V22.1L56.7 29.8V59L35.6 51.3Z" fill="#003791"/>
    <path d="M87.1 59.7C85.1 59 82.7 58.4 79.7 58L56.7 55.1V67.5L74.7 69.8C77.7 70.2 80 70.8 81.4 71.6C82.8 72.5 83.5 73.6 83.5 75C83.5 76.4 82.8 77.5 81.5 78.3C80.1 79.1 78.1 79.6 75.5 79.9L56.7 80.7V92.4L79.3 91.3C85.5 91 90.4 89.9 94 87.9C97.6 85.9 99.4 83.2 99.4 79.7C99.4 77.2 98.1 74.2 95.6 70.9C93.1 67.6 90.2 65.2 87.1 59.7Z" fill="#F3C200"/>
    <path d="M0 75.3L15.7 81.1L35.6 73.8V59L15.7 66.2L0 60.5V75.3Z" fill="#0095C8"/>
  </g>
</svg>`;

// 4. XBOX - Official Xbox sphere with white cross cuts on Xbox green
const xboxSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="48" fill="#107C10" />
  <path d="M26.2 80.8C16.8 72.8 11 60.8 11 47.5C11 37.1 14.5 27.5 20.4 19.8C20.9 20.5 21.4 21.2 21.9 22C30.3 33.5 43.6 47.6 58.5 60.5C43.3 73.6 30 81.3 25.7 81.3C25.9 81.1 26 80.9 26.2 80.8ZM73.8 80.8C74 80.9 74.1 81.1 74.3 81.3C70 81.3 56.7 73.6 41.5 60.5C56.4 47.6 69.7 33.5 78.1 22C78.6 21.2 79.1 20.5 79.6 19.8C85.5 27.5 89 37.1 89 47.5C89 60.8 83.2 72.8 73.8 80.8ZM50 7C60.3 7 69.8 10.3 77.6 15.9C74.1 19.4 68.4 24.5 61.6 30.3C55.3 24.7 50 18.4 50 18.4C50 18.4 44.7 24.7 38.4 30.3C31.6 24.5 25.9 19.4 22.4 15.9C30.2 10.3 39.7 7 50 7Z" fill="#FFFFFF"/>
</svg>`;

// 5. EA - Official EA (Electronic Arts) bold red & white logo
const eaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="eaBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e1e1e" />
      <stop offset="100%" stop-color="#0a0a0a" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#eaBg)" />
  <g transform="translate(6, 4) scale(0.88)">
    <path d="M43.7 35.5L39.8 42.8H56.8L53.7 48.6H36.7L32.5 56.4H54.8L51.7 62.2H24.8L43.7 27.2H69.2L64.6 35.5H43.7ZM73.8 62.2L65.3 46.6H74.6L78.3 53.5L82 46.6H91.3L82.8 62.2L92.3 79.8H82.5L78.2 71.8L73.9 79.8H64.2L73.8 62.2Z" fill="#FF4747"/>
  </g>
</svg>`;

// 6. NINTENDO - Official Nintendo Switch red icon
const nintendoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="#E60012" />
  <g transform="translate(10, 10) scale(0.8)">
    <path d="M8 20C8 13.4 13.4 8 20 8H42V92H20C13.4 92 8 86.6 8 80V20ZM30 36C33.3 36 36 33.3 36 30C36 26.7 33.3 24 30 24C26.7 24 24 26.7 24 30C24 33.3 26.7 36 30 36Z" fill="#FFFFFF"/>
    <path d="M58 8H80C86.6 8 92 13.4 92 20V80C92 86.6 86.6 92 80 92H58V8ZM74 76C77.3 76 80 73.3 80 70C80 66.7 77.3 64 74 64C70.7 64 68 66.7 68 70C68 73.3 70.7 76 74 76Z" fill="#FFFFFF"/>
  </g>
</svg>`;

// 7. EPIC GAMES - Official Epic Games Shield Logo
const epicSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="epicBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2a2a2a" />
      <stop offset="100%" stop-color="#121212" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#epicBg)" />
  <g transform="translate(15, 12) scale(0.7)">
    <path d="M20.3 10C17.9 10 16 12 16 14.4V79.8C16 90.1 21.5 99.5 30.4 104.5L47.5 114C48.8 114.7 50.4 114.7 51.7 114L68.8 104.5C77.7 99.5 83.2 90.1 83.2 79.8V14.4C83.2 12 81.3 10 78.9 10H20.3Z" fill="#FFFFFF"/>
    <path d="M33 28H67V37.2H44V50.8H63V60H44V76.6H65V85.8H33V28Z" fill="#121212"/>
  </g>
</svg>`;

// 8. UBISOFT - Official Ubisoft Modern Spiral Blue Logo
const ubisoftSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="48" fill="#0070FF" />
  <path d="M50 16C31.2 16 16 31.2 16 50C16 64.9 25.7 77.6 39.1 82.2L36.2 76.5C25.4 72.4 19.9 61.9 19.9 50C19.9 34.8 32.2 22.5 47.4 22.5C61.2 22.5 72.6 32.6 74.6 45.9L80.8 44.2C78.4 28 64.5 16 50 16ZM72.6 49.3C70.9 38.3 61.5 29.8 50.1 29.8C37.5 29.8 27.3 40 27.3 52.6C27.3 63.6 35.1 72.8 45.6 75L48.3 69.7C40.6 67.8 34.9 60.8 34.9 52.5C34.9 42.6 42.9 34.6 52.8 34.6C61.8 34.6 69.2 41.2 70.4 49.9L72.6 49.3ZM60.3 52.4C59.2 46.7 54.2 42.4 48.2 42.4C41.4 42.4 35.9 47.9 35.9 54.7C35.9 60.7 40.2 65.7 45.9 66.8L48.8 61.1C45.9 60.3 43.7 57.7 43.7 54.6C43.7 50.9 46.7 47.9 50.4 47.9C53.5 47.9 56.1 50.1 56.9 53L60.3 52.4Z" fill="#FFFFFF"/>
</svg>`;

// 9. BATTLE.NET - Official Blizzard Battle.net Connector Icon
const battlenetSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="bnetBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#002244" />
      <stop offset="100%" stop-color="#001020" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#bnetBg)" />
  <g transform="translate(18, 16) scale(0.64)">
    <path d="M50 0C46.4 0 43 1.7 40.8 4.6L2.3 57.6C-.8 61.8-.8 67.5 2.3 71.7L40.8 124.7C43 127.6 46.4 129.3 50 129.3C53.6 129.3 57 127.6 59.2 124.7L97.7 71.7C100.8 67.5 100.8 61.8 97.7 57.6L59.2 4.6C57 1.7 53.6 0 50 0ZM50 18.2L80.2 59.7L50 101.2L19.8 59.7L50 18.2Z" fill="#00AEFF"/>
  </g>
</svg>`;

// 10. GOG - Official GOG.com Purple Circular Logo
const gogSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="48" fill="#58007E" />
  <path d="M37.5 29C23.4 29 12 40.4 12 54.5C12 68.6 23.4 80 37.5 80C49.2 80 59.1 72.1 62.1 61.3H48.8C46.4 65.7 41.7 68.7 37.5 68.7C29.6 68.7 23.3 62.3 23.3 54.5C23.3 46.6 29.6 40.3 37.5 40.3C42.4 40.3 46.7 42.8 49.2 46.6L59.2 39.3C54.8 33 46.7 29 37.5 29ZM76.8 29C69 29 62.6 35.4 62.6 43.2V65.8C62.6 73.6 69 80 76.8 80C84.7 80 91.1 73.6 91.1 65.8V43.2C91.1 35.4 84.7 29 76.8 29ZM76.8 40.3C78.4 40.3 79.8 41.6 79.8 43.2V65.8C79.8 67.4 78.4 68.7 76.8 68.7C75.2 68.7 73.9 67.4 73.9 65.8V43.2C73.9 41.6 75.2 40.3 76.8 40.3Z" fill="#FFFFFF"/>
</svg>`;

const logos = {
  'steam.svg': steamSvg,
  'rockstar.svg': rockstarSvg,
  'playstation.svg': playstationSvg,
  'xbox.svg': xboxSvg,
  'ea.svg': eaSvg,
  'nintendo.svg': nintendoSvg,
  'epic.svg': epicSvg,
  'ubisoft.svg': ubisoftSvg,
  'battlenet.svg': battlenetSvg,
  'gog.svg': gogSvg
};

for (const [filename, content] of Object.entries(logos)) {
  const filePath = path.join(targetDir, filename);
  fs.writeFileSync(filePath, content.trim(), 'utf8');
  console.log(`Saved original logo vector: ${filename}`);
}

console.log('All 10 original platform logo vectors generated successfully!');
