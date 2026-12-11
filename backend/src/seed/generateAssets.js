const fs = require('fs');
const path = require('path');

const empDir = path.resolve(__dirname, '../../../frontend/public/images/employees');
const compDir = path.resolve(__dirname, '../../../frontend/public/images/companies');

fs.mkdirSync(empDir, { recursive: true });
fs.mkdirSync(compDir, { recursive: true });

const bgs = ['#FCE7DC', '#E5EBFA', '#FEF3C7', '#EFE5DC', '#E3F2E8', '#FDE2E4', '#E0F2FE', '#F3E8FF'];
const skins = ['#C68642', '#8D5524', '#E0AC69', '#A5693D', '#D49B6A'];
const shirts = ['#C85A32', '#37498A', '#2E6F40', '#7A4E2D', '#D99B16', '#9B2C2C', '#0F766E', '#5B21B6'];
const hairs = ['#1F1B18', '#2D2420', '#141414', '#3B2F2F'];

for (let i = 1; i <= 40; i += 1) {
  const bg = bgs[i % bgs.length];
  const skin = skins[i % skins.length];
  const shirt = shirts[(i * 3) % shirts.length];
  const hair = hairs[i % hairs.length];
  const isFemale = i % 2 === 1;
  const hasGlasses = i % 5 === 0;
  const hairSvg = isFemale
    ? `<circle cx="60" cy="42" r="24" fill="${hair}"/><circle cx="60" cy="22" r="8" fill="${hair}"/>`
    : `<path d="M38 42 C38 22, 82 22, 82 42 Z" fill="${hair}"/>`;
  const bindi = isFemale ? '<circle cx="60" cy="43" r="2.2" fill="#B91C1C"/>' : '';
  const mustache =
    !isFemale && i % 4 === 0
      ? `<path d="M52 57 Q60 54 68 57" stroke="${hair}" stroke-width="2.2" fill="none"/>`
      : '';
  const glasses = hasGlasses
    ? '<circle cx="52" cy="48" r="5" stroke="#1C1917" stroke-width="1.6" fill="none"/><circle cx="68" cy="48" r="5" stroke="#1C1917" stroke-width="1.6" fill="none"/><line x1="57" y1="48" x2="63" y2="48" stroke="#1C1917" stroke-width="1.6"/>'
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <rect width="120" height="120" rx="24" fill="${bg}"/>
  <path d="M22 120 C22 86, 98 86, 98 120 Z" fill="${shirt}"/>
  ${hairSvg}
  <circle cx="60" cy="50" r="20" fill="${skin}"/>
  <circle cx="52" cy="48" r="2.2" fill="#1C1917"/>
  <circle cx="68" cy="48" r="2.2" fill="#1C1917"/>
  ${glasses}${bindi}${mustache}
  <path d="M53 61 Q60 66 67 61" stroke="#5C2B18" stroke-width="2" fill="none" stroke-linecap="round"/>
</svg>`;
  fs.writeFileSync(path.join(empDir, `emp-${String(i).padStart(2, '0')}.svg`), svg);
}

const logos = [
  { file: 'comp-1.svg', bg: '#C85A32', txt: 'KE' },
  { file: 'comp-2.svg', bg: '#37498A', txt: 'ML' },
  { file: 'comp-3.svg', bg: '#7A4E2D', txt: 'CT' },
];
for (const l of logos) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="${l.bg}"/>
  <text x="50" y="60" font-family="Arial,sans-serif" font-size="34" font-weight="bold" fill="#FFF" text-anchor="middle">${l.txt}</text>
</svg>`;
  fs.writeFileSync(path.join(compDir, l.file), svg);
}

console.log('Generated 40 employee SVGs and 3 company logos');
