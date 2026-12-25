// Draws the profile's images and refreshes the live parts of the README. No dependencies.
// Text becomes outlines, because an SVG shown on GitHub cannot load a font.
// Outlines: Archivo, SIL Open Font License (OFL.txt). Icons: Simple Icons, CC0.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const read = (path, type) => readFile(new URL(path, root), type);
const { font, icon } = JSON.parse(await read('.github/scripts/glyphs.json', 'utf8'));
const image = async (path) => `data:image/webp;base64,${await read(path, 'base64')}`;

const user = process.env.GITHUB_USER ?? 'ItzYourHacker';
const c = { plate: '#070707', panel: '#121111', raised: '#1b1a1a', line: '#2b2827', edge: '#7a7370', soft: '#aba4a0', ink: '#f5f0ec', red: '#ff2e1f' };

const escape = (s) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
const round = (n) => Math.round(n * 10) / 10;

const spacing = { bold: -18, text: 0 };
function measure(face, text, size) {
  const { g, kern } = font[face];
  let width = 0;
  [...text].forEach((ch, i) => (width += g[ch][0] + (kern[ch + text[i + 1]] ?? 0) + spacing[face]));
  return (width * size) / 1000;
}

function text(face, value, x, y, size, fill = c.ink) {
  const { g, kern } = font[face];
  const k = size / 1000;
  let at = 0;
  let d = '';
  [...value].forEach((ch, i) => {
    let isX = false;
    d += g[ch][1].replace(/-?\d+/g, (n) => ((isX = !isX), round(isX ? x + (at + +n) * k : y + n * k)));
    at += g[ch][0] + (kern[ch + value[i + 1]] ?? 0) + spacing[face];
  });
  return `<path fill="${fill}" d="${d}"/>`;
}
const lines = (face, rows, x, y, size, leading, fill) =>
  rows.map((row, i) => text(face, row, x, y + i * leading, size, fill)).join('');

function svg(width, height, title, body, style = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escape(title)}">
<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs><clipPath id="card"><rect width="${width}" height="${height}" rx="28"/></clipPath></defs>
<g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="${c.plate}"/>${body}</g>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="27" fill="none" stroke="${c.line}" stroke-width="2"/>
</svg>
`;
}

// The "m" from manas.page as a halftone. A wave of light runs through the dots.
const waves = 12;
const waveStyle = `@keyframes w{0%,60%,100%{opacity:1}30%{opacity:.35}}.w{animation:w 4.8s ease-in-out infinite}${Array.from({ length: waves }, (_, i) => `.w${i}{animation-delay:${round(i * 0.28 - 4.8)}s}`).join('')}`;

function halftone(x0, y0, scale, step, field) {
  const arch = (px, py, left) => {
    const cx = left + 9;
    if (py < 30) return Math.abs(Math.hypot(px - cx, py - 30) - 9);
    const leg = (lx) => Math.hypot(px - lx, Math.max(0, py - 46));
    return Math.min(leg(left), leg(left + 18));
  };
  const groups = Array.from({ length: waves }, () => ({ red: '', ink: '' }));
  let rest = '';
  let row = 0;
  for (let y = field.top; y < field.bottom; y += step * 0.866, row++) {
    for (let x = field.left + (row % 2) * (step / 2); x < field.right; x += step) {
      const px = (x - x0) / scale;
      const py = (y - y0) / scale;
      const a = arch(px, py, 14);
      const b = arch(px, py, 32);
      const near = Math.min(a, b);
      const size = Math.min(1, Math.max(0, (5.6 - near) / 3));
      if (size > 0.12) {
        const wave = Math.floor((((px + py) % 48) / 48) * waves + waves) % waves;
        const dot = `<circle cx="${round(x)}" cy="${round(y)}" r="${round(size * step * 0.46)}"/>`;
        groups[wave][a <= b ? 'red' : 'ink'] += dot;
      } else rest += `<circle cx="${round(x)}" cy="${round(y)}" r="1.4"/>`;
    }
  }
  return (
    `<g fill="${c.line}">${rest}</g>` +
    groups.map((g, i) => `<g class="w w${i}"><g fill="${c.red}">${g.red}</g><g fill="${c.ink}">${g.ink}</g></g>`).join('')
  );
}

function hero(phone) {
  const title = 'Kumar Manas, full-stack developer in India. I build web apps, mobile apps and Discord bots.';
  if (phone)
    return svg(600, 700, title,
      halftone(-88, 262, 12, 17, { left: 8, right: 600, top: 440, bottom: 700 }) +
        lines('bold', ['Kumar', 'Manas'], 36, 136, 132, 118) +
        lines('text', ['I build web apps, mobile apps', 'and Discord bots.'], 40, 324, 34, 44, c.soft), waveStyle);
  return svg(1200, 540, title,
    halftone(560, -62, 11.4, 16, { left: 690, right: 1200, top: 8, bottom: 540 }) +
      lines('bold', ['Kumar', 'Manas'], 60, 196, 176, 156) +
      lines('text', ['I build web apps, mobile apps', 'and Discord bots.'], 66, 430, 32, 42, c.soft), waveStyle);
}

// A crowd of members. One is found and marked; everyone else is left alone.
const foundStyle = `@keyframes p{0%{transform:scale(1);opacity:.9}70%,100%{transform:scale(3.4);opacity:0}}.p{transform-box:fill-box;transform-origin:center;animation:p 2.6s cubic-bezier(.32,.72,0,1) infinite}`;
function crowd(x, y, cols, rows, step, [fx, fy]) {
  let dots = '';
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++)
      if (r !== fy || i !== fx) dots += `<circle cx="${x + i * step}" cy="${y + r * step}" r="${round(step * 0.17)}"/>`;
  const cx = x + fx * step;
  const cy = y + fy * step;
  const ring = (r, extra) => `<circle cx="${cx}" cy="${cy}" r="${round(r)}" ${extra}/>`;
  return `<g fill="${c.edge}" fill-opacity=".55">${dots}</g>` +
    ring(step * 0.62, `fill="${c.plate}"`) + ring(step * 0.32, `fill="none" stroke="${c.red}" stroke-width="3" class="p"`) + ring(step * 0.32, `fill="${c.red}"`);
}

const badge = (href, x, y, size) =>
  `<clipPath id="i"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${round(size * 0.24)}"/></clipPath><image href="${href}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#i)"/>`;

function krypton(phone, { servers, users }, mark) {
  const title = `Krypton, a Discord security bot on ${servers} servers with ${users} users. It finds who did the damage and undoes it.`;
  const stat = (value, label, x, y, size) => text('bold', value, x, y, size) + text('text', label, x + 2, y + size * 0.44, 26, c.soft);
  if (phone)
    return svg(600, 760, title,
      crowd(404, 48, 5, 6, 38, [2, 3]) + badge(mark, 40, 44, 76) + text('bold', 'Krypton', 38, 214, 80) +
        lines('text', ['A Discord security bot. It finds who', 'did the damage and undoes it.'], 40, 336, 32, 42, c.soft) +
        stat(servers, 'servers', 38, 520, 104) + stat(users, 'users', 38, 676, 104), foundStyle);
  return svg(1200, 470, title,
    crowd(748, 45, 12, 11, 38, [6, 5]) + badge(mark, 60, 54, 64) + text('bold', 'Krypton', 142, 107, 62) +
      lines('text', ['A Discord security bot. It finds who', 'did the damage and undoes it.'], 60, 178, 29, 39, c.soft) +
      stat(servers, 'servers', 57, 366, 112) + stat(users, 'users', 392, 366, 112), foundStyle);
}

function melodius(phone, mark, shot) {
  const title = 'Melodius, a free music app without ads for Windows, Mac, Linux, Android and the web.';
  if (phone)
    return svg(600, 760, title,
      badge(mark, 40, 44, 76) + text('bold', 'Melodius', 38, 214, 80) +
        lines('text', ['Free music without ads. Friends', 'hear the same second together.'], 40, 276, 32, 42, c.soft) +
        `<image href="${shot}" x="20" y="356" width="660" height="398"/>`);
  return svg(1200, 470, title,
    `<image href="${shot}" x="478" y="26" width="706" height="426"/><linearGradient id="f"><stop stop-color="${c.plate}"/><stop offset="1" stop-color="${c.plate}" stop-opacity="0"/></linearGradient><rect x="470" width="90" height="470" fill="url(#f)"/>` +
      badge(mark, 60, 54, 64) + text('bold', 'Melodius', 142, 107, 62) +
      lines('text', ['Free music without ads.', 'Friends hear the same', 'second together.'], 60, 196, 34, 46, c.soft) +
      lines('text', ['Windows, Mac, Linux,', 'Android and the web'], 60, 388, 26, 36, c.ink));
}

const stack = [
  ['Web', [['TypeScript', 'Typescript'], ['Next.js', 'Nextdotjs'], ['React', 'React'], ['Tailwind CSS', 'Tailwindcss']]],
  ['Apps', [['React Native', 'React'], ['Expo', 'Expo'], ['Tauri', 'Tauri'], ['Rust', 'Rust'], ['Android', 'Android']]],
  ['Backend', [['Python', 'Python'], ['discord.py', 'Discord'], ['Node.js', 'Nodedotjs'], ['PostgreSQL', 'Postgresql'], ['Redis', 'Redis']]],
  ['Servers', [['Linux', 'Linux'], ['Docker', 'Docker'], ['Cloudflare', 'Cloudflare'], ['GitHub Actions', 'Githubactions']]],
];
export const stackNames = stack.map(([, tools]) => tools.map(([name]) => name).join(', ')).join(', ');

function tools(phone) {
  const width = phone ? 600 : 1200;
  const pad = phone ? 40 : 60;
  const size = phone ? 28 : 26;
  const mark = 26;
  let y = phone ? 72 : 78;
  let body = '';
  stack.forEach(([group, entries], i) => {
    if (i) body += `<rect x="${pad}" y="${y - (phone ? 58 : 52)}" width="${width - pad * 2}" height="2" fill="${c.line}"/>`;
    body += text('bold', group, pad, y, phone ? 32 : 28);
    let x = phone ? pad : 316;
    if (phone) y += 56;
    for (const [name, key] of entries) {
      const w = mark + 12 + measure('text', name, size);
      if (x + w > width - pad) {
        x = phone ? pad : 316;
        y += 50;
      }
      body += `<path fill="${c.red}" transform="translate(${round(x)} ${y - 22}) scale(${round((mark / 24) * 100) / 100})" d="${icon[key]}"/>` + text('text', name, x + mark + 12, y, size);
      x += w + (phone ? 30 : 27);
    }
    y += phone ? 104 : 90;
  });
  return svg(width, y - (phone ? 58 : 48), `Tools I use: ${stackNames}`, body);
}

function year(phone, days) {
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const busiest = Math.max(...days.map((d) => d.count));
  let streak = 0;
  let run = 0;
  for (const d of days) streak = Math.max(streak, (run = d.count ? run + 1 : 0));
  const offset = new Date(`${days[0].date}T00:00Z`).getUTCDay();
  const weeks = Math.ceil((days.length + offset) / 7);
  const width = phone ? 600 : 1200;
  const pad = phone ? 40 : 60;
  const shown = phone ? 26 : weeks;
  const step = (width - pad * 2) / shown;
  const top = phone ? 336 : 206;
  const level = [c.raised, '#5c1710', '#99200f', '#d62a1b', c.red];
  const cells = days
    .map((d, i) => {
      const week = Math.floor((i + offset) / 7) - (weeks - shown);
      if (week < 0) return '';
      const shade = d.count ? Math.min(4, Math.ceil((d.count / busiest) * 8)) : 0;
      return `<circle cx="${round(pad + (week + 0.5) * step)}" cy="${round(top + ((i + offset) % 7) * step)}" r="${round(step * 0.4)}" fill="${level[shade]}"/>`;
    })
    .join('');
  const facts = [[total.toLocaleString('en-US'), 'contributions in a year'], [`${streak} ${streak === 1 ? 'day' : 'days'}`, 'longest streak'], [String(busiest), 'on the busiest day']];
  const head = phone
    ? text('bold', facts[0][0], 38, 116, 92) + text('text', facts[0][1], 40, 158, 28, c.soft) +
      facts.slice(1).map(([v, l], i) => text('bold', v, 38 + i * 270, 244, 50) + text('text', l, 40 + i * 270, 282, 26, c.soft)).join('')
    : facts.map(([v, l], i) => text('bold', v, 58 + i * 400, 106, 68) + text('text', l, 60 + i * 400, 146, 25, c.soft)).join('');
  return svg(width, Math.round(top + step * 6.5 + (phone ? 36 : 48)), `My year on GitHub: ${facts.map((f) => f.join(' ')).join(', ')}`, head + cells);
}

function button(label, red) {
  const w = Math.round(measure('text', label, 17) + 40);
  const [fill, ink, edge] = red ? [c.red, '#000000', '#b81f14'] : [c.raised, c.ink, '#000000'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 44" width="${w}" height="44" role="img" aria-label="${escape(label)}"><rect width="${w}" height="44" rx="10" fill="${edge}"/><rect width="${w}" height="41" rx="10" fill="${fill}"/><rect x=".5" y=".5" width="${w - 1}" height="43" rx="9.5" fill="none" stroke="${red ? c.red : c.line}"/>${text('text', label, 20, 27, 17, ink)}</svg>\n`;
}
const buttons = {
  portfolio: ['manas.page', true], email: ['Email me', false], discord: ['Discord', false],
  'krypton-add': ['Add to Discord', true], 'krypton-site': ['Website', false], 'krypton-status': ['Live status', false], 'case-study': ['How I built it', false],
  'melodius-open': ['Open Melodius', true], 'google-play': ['Google Play', false], 'microsoft-store': ['Microsoft Store', false],
};

// Live data. If a source fails, the last good version stays.
const keep = async (what, run) => {
  try {
    await run();
  } catch (e) {
    console.warn(`Kept the old ${what}: ${e.message}`);
  }
};
const get = async (url, init) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), ...init });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res;
};
const save = (path, data) => writeFile(new URL(path, root), data);
const both = async (name, draw) => {
  await save(`assets/${name}.svg`, draw(false));
  await save(`assets/${name}-phone.svg`, draw(true));
};
const floor = (n) => (n >= 1e6 ? `${Math.floor(n / 1e6)}M+` : `${Math.floor(n / 1e3)}K+`);

let readme = await read('README.md', 'utf8');
const section = (name, value) => {
  const pattern = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`, 'g');
  if (!pattern.test(readme)) throw new Error(`README has no ${name} section`);
  readme = readme.replace(pattern, (_, open, close) => open + value + close);
};

await both('hero', hero);
await both('stack', tools);
for (const [name, [label, red]] of Object.entries(buttons)) await save(`assets/buttons/${name}.svg`, button(label, red));
const [melodiusMark, melodiusShot, kryptonMark] = await Promise.all(['melodius-icon', 'melodius', 'krypton-icon'].map((n) => image(`assets/src/${n}.webp`)));
await both('melodius', (phone) => melodius(phone, melodiusMark, melodiusShot));

await keep('Krypton numbers', async () => {
  const { ok, total_guilds: servers, total_users: users } = await (await get('https://www.kryptonbot.in/api/status')).json();
  // A restarting bot reports only part of its servers.
  if (ok !== true || !(servers >= 45_000) || !(users >= 10_000_000)) throw new Error('numbers look incomplete');
  const live = { servers: floor(servers), users: floor(users) };
  await both('krypton', (phone) => krypton(phone, live, kryptonMark));
  section('krypton:servers', live.servers);
  section('krypton:users', live.users);
});

await keep('contribution year', async () => {
  const query = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}';
  const res = await get('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'profile' },
    body: JSON.stringify({ query, variables: { login: user } }),
  });
  const { data, errors } = await res.json();
  if (errors) throw new Error(errors[0].message);
  const days = data.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
  await both('year', (phone) => year(phone, days));
});

await keep('posts', async () => {
  const feed = await (await get('https://manas.page/feed.xml')).text();
  const posts = [...feed.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5).map(([, item]) => {
    const title = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)[1].replace(/[[\]<>]/g, '');
    const link = item.match(/<link>(https:\/\/manas\.page\/blog\/[\w-]+)<\/link>/)[1];
    return `- [${title}](${link})`;
  });
  if (!posts.length) throw new Error('the feed is empty');
  section('posts', `\n${posts.join('\n')}\n`);
});

await save('README.md', readme);
