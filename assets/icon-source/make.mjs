import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const BG = '#1F4E79';

const mountain = (mono) => `
  <polygon points="137,905 512,307 887,905" fill="${mono ? '#fff' : '#8FB8DE'}"/>
  ${mono ? '' : '<polygon points="512,307 410,469 478,444 529,503 609,462" fill="#FFFFFF"/>'}
  <polyline points="239,905 393,717 495,785 683,546" fill="none" stroke="${mono ? '#000' : '#F2C14E'}" stroke-width="51" stroke-linecap="round" stroke-linejoin="round"/>
  <polygon points="746,466 730,583 636,509" fill="${mono ? '#000' : '#F2C14E'}" stroke="${mono ? '#000' : '#F2C14E'}" stroke-width="10" stroke-linejoin="round"/>`;

const centred = (scale, inner) => `<g transform="translate(512 512) scale(${scale}) translate(-512 -606)">${inner}</g>`;

const files = {
  icon: `<rect width="1024" height="1024" fill="${BG}"/>${centred(1, mountain(false))}`,
  tile: `<rect width="1024" height="1024" rx="230" fill="${BG}"/>${centred(1, mountain(false))}`,
  foreground: centred(0.62, mountain(false)),
  background: `<rect width="1024" height="1024" fill="${BG}"/>`,
  monochrome: `<defs><mask id="m"><rect width="1024" height="1024" fill="#000"/>${centred(0.62, mountain(true))}</mask></defs><rect width="1024" height="1024" fill="#fff" mask="url(#m)"/>`,
};

for (const [name, body] of Object.entries(files)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${body}</svg>`;
  writeFileSync(join(dir, `${name}.svg`), svg);
  writeFileSync(join(dir, `${name}.html`), `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`);
}
