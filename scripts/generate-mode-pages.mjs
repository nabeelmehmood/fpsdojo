// Writes a static page per mode to public/modes/<id>/index.html and one per game (its
// sensitivity converter) to public/<slug>/index.html, and rebuilds public/sitemap.xml.
// Search engines index pages, not menu options, so each mode gets its own URL with real content.
// Runs before every build (npm "prebuild"); run it by hand with `npm run pages`.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';

// The game modules use Vite-style imports without file extensions; let Node retry them with '.js'.
register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function resolve(specifier, context, next) {
      try {
        return await next(specifier, context);
      } catch (error) {
        if (error.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('.') || specifier.endsWith('.js')) throw error;
        return next(specifier + '.js', context);
      }
    }`)
);
const { MODE_IDS, MODES } = await import('../src/game/modes.js');
const { SITE_DOMAIN, UMAMI_SCRIPT, UMAMI_WEBSITE_ID } = await import('../src/umami.js');
const { DIVISIONS, RANK_STEPS, TIERS } = await import('../src/game/ranks.js');
const { GAME_DURATION, MAX_STREAK_BONUS, POINTS, STREAK_STEP } = await import('../src/game/scoring.js');
const { cmPer360, degreesPerCount, DPI_LIMITS, gameById, GAMES, SENS_LIMITS } = await import('../src/game/sensitivity.js');
const { THEME_IDS } = await import('../src/themes.js');

const SITE = 'https://nabeelmehmood.github.io/fpsdojo/';
const BASE = '/fpsdojo/';
const OUT = new URL('../public/modes/', import.meta.url);
const today = new Date().toISOString().slice(0, 10);

// Per-mode copy: what the mode trains and how to get better at it.
const CONTENT = {
  gridshot: {
    keyword: 'target switching aim trainer',
    trains: 'Target switching and flick speed: clearing several targets quickly and accurately, the core skill in any fast FPS fight.',
    tips: [
      'Look for the next target while you shoot the current one, so your flick starts the moment you click.',
      `Accuracy pays: a miss costs ${-POINTS.MISS} points and resets your streak bonus, so a steady pace beats spraying.`,
      'Keep your arm relaxed and let your wrist do the short hops between neighbouring targets.'
    ]
  },
  strafe: {
    keyword: 'tracking aim trainer',
    trains: 'Tracking a moving target and clicking at the right moment, like an enemy strafing side to side.',
    tips: [
      "Match the target's speed first, then click once your crosshair is moving with it.",
      'Move smoothly from the arm instead of making small jerky corrections.',
      'Watch for the turn at the end of each sweep: that is where the target slows down.'
    ]
  },
  popin: {
    keyword: 'reaction time aim trainer',
    trains: 'Reaction time and precision under pressure: targets flash up, shrink and disappear in about a second.',
    tips: [
      'React first and fine-tune second: a quick, slightly rough flick beats a perfect late one.',
      `Letting a target expire costs ${-POINTS.EXPIRED} points, so take every shot you can reach.`,
      'Keep your crosshair near the middle of the board between targets to shorten every flick.'
    ]
  },
  skeet: {
    keyword: 'moving target aim trainer',
    trains: 'Leading targets on a curved path: clay discs fly across in an arc and speed up as they fall.',
    tips: [
      'Track the disc for a moment before clicking instead of snapping to where it was.',
      'The top of the arc is where a disc moves slowest. Many players time their shots for it.',
      'Two discs can be in the air at once: take the one that will escape first.'
    ]
  },
  spidershot: {
    keyword: 'flick aim trainer',
    trains: 'Flick accuracy and resetting to centre: centre, somewhere random, then centre again.',
    tips: [
      'Treat the return to centre as a shot of its own and stay as precise as on the flick out.',
      'If you keep overshooting the far targets, slow the end of your flick, not the start.',
      'Long flicks come from the arm, short corrections from the wrist.'
    ]
  },
  microshot: {
    keyword: 'precision aim trainer',
    trains: 'Micro-adjustments: tiny targets right next to the crosshair, for precise small corrections.',
    tips: [
      'Use small, controlled wrist and finger movements; big arm movements overshoot here.',
      'Slow down until you stop missing, then speed up again.',
      'A lower sensitivity often helps for this mode.'
    ]
  },
  bounce: {
    keyword: 'reactive tracking aim trainer',
    trains: 'Reactive tracking: three balls bounce around the board and change direction without warning.',
    tips: [
      'Pick a ball and follow it rather than jumping between all three.',
      'Balls are slowest at the top of a bounce: that is the easiest moment to click.',
      'Keep your eyes on the ball, not your crosshair.'
    ]
  },
  survival: {
    keyword: 'aim endurance trainer',
    trains: 'Consistency and focus: there is no clock, targets shrink away faster and faster, and three expired targets end the run.',
    tips: [
      'Hit the oldest target first. It is the one closest to expiring.',
      'Stay calm when more targets appear; rushing causes misses, and misses reset your streak.',
      'Your score keeps climbing as long as you survive, so consistency beats speed.'
    ]
  }
};

const escape = text =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function scoringItems(mode) {
  const items = [`Hit: <strong>+${POINTS.HIT}</strong>`, `Miss: <strong>${POINTS.MISS}</strong>`];
  if (mode.expiredLabel) items.push(`${mode.expiredLabel} target: <strong>${POINTS.EXPIRED}</strong>`);
  items.push(
    `Streak bonus: every ${STREAK_STEP} hits in a row add +1 to each hit, up to +${MAX_STREAK_BONUS} (×${(
      1 +
      MAX_STREAK_BONUS / 10
    ).toFixed(1)})`
  );
  items.push(mode.untimed ? `No clock: the run ends when ${mode.lives} targets expire` : `Each run lasts ${GAME_DURATION} seconds`);
  return items;
}

// The page around `body`: head, search and preview tags, styles, breadcrumb and footer.
function layout({ url, crumb, title, description, body }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta name="theme-color" content="#0d1017" />
    <meta name="color-scheme" content="dark" />
    <link rel="canonical" href="${url}" />
    <script defer src="${UMAMI_SCRIPT}" data-website-id="${UMAMI_WEBSITE_ID}" data-domains="${SITE_DOMAIN}"></script>
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="FPS Dojo" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta property="og:image" content="${SITE}og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="${BASE}favicon.ico" sizes="48x48" />
    <link rel="apple-touch-icon" sizes="180x180" href="${BASE}apple-touch-icon.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&display=swap" rel="stylesheet" />
    <script type="application/ld+json">
      ${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        url,
        description,
        isPartOf: { '@type': 'WebSite', name: 'FPS Dojo', url: SITE },
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'FPS Dojo', item: SITE },
            { '@type': 'ListItem', position: 2, name: crumb, item: url }
          ]
        }
      })}
    </script>
    <style>
      :root { --bg: #0d1017; --panel: #151a24; --line: rgba(255, 255, 255, 0.08); --text: #e8ecf3; --muted: #8b94a7; --accent: #ffcf33; --accent-text: #1a1400; color-scheme: dark; }
      * { box-sizing: border-box; }
      body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.6 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
      main { max-width: 760px; margin: 0 auto; padding: 32px max(16px, env(safe-area-inset-left)) 64px; display: flex; flex-direction: column; gap: 28px; }
      h1, h2 { font-family: Rajdhani, 'Arial Narrow', sans-serif; line-height: 1.1; margin: 0; text-wrap: balance; }
      h1 { font-size: clamp(36px, 7vw, 56px); letter-spacing: 0.02em; }
      h2 { font-size: 24px; letter-spacing: 0.03em; }
      p { margin: 0; }
      a { color: var(--accent); }
      .crumb { font-size: 14px; color: var(--muted); }
      .crumb a { color: var(--muted); }
      .lead { font-size: 18px; color: var(--muted); max-width: 62ch; }
      .play { align-self: flex-start; display: inline-block; padding: 14px 28px; border-radius: 12px; background: var(--accent); color: var(--accent-text); font-family: Rajdhani, sans-serif; font-size: 22px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; text-decoration: none; }
      .play:hover { filter: brightness(1.08); }
      .play[hidden] { display: none; }
      .note { font-size: 13px; color: var(--muted); }
      section { display: flex; flex-direction: column; gap: 10px; }
      ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
      table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
      th, td { padding: 8px 10px; text-align: left; border-bottom: 1px solid var(--line); }
      th { font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
      .tier { font-family: Rajdhani, sans-serif; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
      .modes { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; padding: 0; list-style: none; }
      .modes a { display: block; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); color: var(--text); text-decoration: none; }
      .modes a:hover { border-color: var(--accent); }
      form { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; padding: 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
      label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--muted); }
      input, select { width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 8px; background: var(--bg); color: var(--text); font: inherit; }
      input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
      input[aria-invalid='true'] { border-color: #ff7a7a; }
      .scroll { overflow-x: auto; }
      .result { font-size: 18px; }
      .result strong { color: var(--accent); }
      footer { font-size: 13px; color: var(--muted); }
    </style>
  </head>
  <body>
    <main>
      <nav class="crumb" aria-label="Breadcrumb"><a href="${BASE}">FPS Dojo</a> / ${escape(crumb)}</nav>
${body}

      <footer>FPS Dojo is a free browser aim trainer with ${MODE_IDS.length} modes, ${THEME_IDS.length} themes and leaderboards. <a href="${BASE}">Play now</a>.</footer>
    </main>
  </body>
</html>
`;
}

function page(id) {
  const mode = MODES[id];
  const content = CONTENT[id];
  const ranks = TIERS.map(tier => ({ ...tier, steps: RANK_STEPS[id].filter(step => step.id === tier.id) }));
  const others = MODE_IDS.filter(other => other !== id);

  return layout({
    url: `${SITE}modes/${id}/`,
    crumb: mode.name,
    title: `${mode.name} – free ${content.keyword} in your browser | FPS Dojo`,
    description: `Play ${mode.name} free in your browser. ${mode.description} No download, no sign-up.`,
    body: `      <header>
        <h1>${escape(mode.name)}: ${escape(content.keyword)}</h1>
      </header>
      <p class="lead">${escape(mode.description)} Free in your browser, no download or sign-up.</p>
      <a class="play" href="${BASE}?mode=${id}">Play ${escape(mode.name)}</a>
      <p class="note">Needs a computer with a mouse. Your score can go on the global and weekly leaderboards.</p>

      <section>
        <h2>What it trains</h2>
        <p>${escape(content.trains)}</p>
      </section>

      <section>
        <h2>How scoring works</h2>
        <ul>
          ${scoringItems(mode).map(item => `<li>${item}</li>`).join('\n          ')}
        </ul>
      </section>

      <section>
        <h2>What's a good score?</h2>
        <table>
          <thead><tr><th>Score from</th>${DIVISIONS.map(division => `<th>${division}</th>`).join('')}</tr></thead>
          <tbody>
            ${ranks.map(rank => `<tr><td class="tier" style="color: ${rank.color}">${rank.name}</td>${rank.steps.map(step => `<td>${step.from}</td>`).join('')}</tr>`).join('\n            ')}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Tips</h2>
        <ul>
          ${content.tips.map(tip => `<li>${escape(tip)}</li>`).join('\n          ')}
        </ul>
      </section>

      <section>
        <h2>More modes</h2>
        <ul class="modes">
          ${others.map(other => `<li><a href="${BASE}modes/${other}/">${escape(MODES[other].name)}</a></li>`).join('\n          ')}
        </ul>
      </section>

      <section>
        <h2>Train with your game's sensitivity</h2>
        <ul class="modes">
          ${gameLinks(GAMES)}
        </ul>
      </section>`
  });
}

// Per-game copy. `routine` is [mode, why it helps in this game]; `scale` is what to know about its numbers.
const GAME_CONTENT = {
  valorant: {
    common: [0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.8],
    owner: 'Riot Games',
    legal: 'Valorant is a trademark of Riot Games, Inc.',
    scale: 'Valorant turns further per point of sensitivity than the other games here, so its numbers look much lower for the same mouse movement.',
    routine: [
      ['microshot', 'Small corrections onto a head that is already near your crosshair.'],
      ['gridshot', 'Quick, clean flicks between several targets.'],
      ['popin', 'Reacting to someone who shows for a moment, like a jiggle peek.'],
      ['strafe', 'Clicking on a target that keeps moving sideways.']
    ]
  },
  cs2: {
    common: [0.6, 0.8, 1, 1.2, 1.5, 1.8, 2, 2.5],
    owner: 'Valve',
    legal: 'Counter-Strike is a trademark of Valve Corporation.',
    scale: 'This uses the default m_yaw of 0.022. Apex Legends has the same scale, so your number carries over unchanged.',
    routine: [
      ['microshot', 'Fine-tuning onto a head when your crosshair placement is nearly right.'],
      ['spidershot', 'Snapping to someone off your angle, then back to where you were holding.'],
      ['popin', 'Taking the shot when someone peeks for a split second.'],
      ['gridshot', 'Moving cleanly between several opponents on a site.']
    ]
  },
  apex: {
    common: [0.8, 1, 1.2, 1.5, 1.8, 2, 2.5, 3],
    owner: 'Electronic Arts or Respawn Entertainment',
    legal: 'Apex Legends is a trademark of Electronic Arts Inc.',
    scale: 'Apex Legends has the same scale as Counter-Strike 2, so your number carries over unchanged.',
    routine: [
      ['strafe', 'Staying on someone who strafes left and right through a whole fight.'],
      ['bounce', 'Following players who jump and change direction.'],
      ['gridshot', 'Switching targets quickly when a full squad pushes you.'],
      ['survival', 'Keeping your accuracy up in long fights.']
    ]
  },
  overwatch: {
    common: [2, 2.5, 3, 4, 5, 6, 8, 10],
    owner: 'Blizzard Entertainment',
    legal: 'Overwatch is a trademark of Blizzard Entertainment, Inc.',
    scale: 'Overwatch 2 has the same scale as Call of Duty, so your number carries over unchanged.',
    routine: [
      ['bounce', 'Tracking heroes who jump, dash and change direction.'],
      ['skeet', 'Hitting targets that are flying or have been launched into the air.'],
      ['strafe', 'Staying on a target that strafes at close range.'],
      ['microshot', 'Precise corrections for headshots on hitscan heroes.']
    ]
  },
  cod: {
    common: [2, 3, 4, 5, 6, 7, 8, 10],
    owner: 'Activision',
    legal: 'Call of Duty is a trademark of Activision Publishing, Inc.',
    scale: 'Call of Duty has the same scale as Overwatch 2, so your number carries over unchanged.',
    routine: [
      ['popin', 'Reacting first when someone appears in a doorway or window.'],
      ['gridshot', 'Clearing several targets in a row without slowing down.'],
      ['strafe', 'Hitting players who slide or strafe across your view.'],
      ['survival', 'Staying accurate as the pace keeps rising.']
    ]
  },
  fortnite: {
    common: [4, 5, 6, 7, 8, 9, 10, 12],
    owner: 'Epic Games',
    legal: 'Fortnite is a trademark of Epic Games, Inc.',
    scale: 'Fortnite shows sensitivity as a percentage. Enter the number without the % sign, so 7 for 7%. Its slider moves in steps of 0.1%, so round a converted value to one decimal.',
    routine: [
      ['popin', 'Taking the shot in the moment an edit opens.'],
      ['skeet', 'Hitting players who are falling or jumping between builds.'],
      ['gridshot', 'Quick flicks between targets at close range.'],
      ['strafe', 'Staying on a player who keeps moving sideways.']
    ]
  }
};

const gameLinks = games =>
  games.map(game => `<li><a href="${BASE}${game.slug}/">${escape(game.short)}</a></li>`).join('\n          ');

// A sensitivity in `to` that turns as far per mouse count as `value` does in `from`.
const convert = (value, from, to) => (value * gameById(from).yaw) / gameById(to).yaw;

function gamePage({ id, slug, short, example }) {
  const { common, owner, legal, scale, routine } = GAME_CONTENT[id];
  const others = GAMES.filter(game => game.id !== id);
  const cm = value => cmPer360(degreesPerCount({ game: id, value }), 800).toFixed(1);
  return layout({
    url: `${SITE}${slug}/`,
    crumb: short,
    title: `${short} Aim Trainer – Free, With Your Exact Sensitivity | FPS Dojo`,
    description: `Free browser aim trainer that matches your ${short} sensitivity. Convert your sens to cm/360 and ${others.slice(0, 3).map(game => game.short).join(', ')}, then warm up. Unofficial, no download.`,
    body: `      <header>
        <h1>${short} aim trainer with your exact sensitivity</h1>
      </header>
      <p class="lead">Enter your ${short} sensitivity and warm up with the same mouse movement you use in game. Free in your browser, no download or sign-up.</p>
      <p class="note">Unofficial: FPS Dojo is not affiliated with ${owner}.</p>

      <section>
        <h2>Match your sensitivity</h2>
        <form id="converter">
          <label>Your game
            <select name="game">
              ${GAMES.map(game => `<option value="${game.id}"${game.id === id ? ' selected' : ''}>${escape(game.name)}</option>`).join('\n              ')}
            </select>
          </label>
          <label>In-game sensitivity
            <input name="sens" type="number" inputmode="decimal" step="any" min="${SENS_LIMITS.min}" max="${SENS_LIMITS.max}" value="${example}" />
          </label>
          <label>Mouse DPI
            <input name="dpi" type="number" inputmode="numeric" step="1" min="${DPI_LIMITS.min}" max="${DPI_LIMITS.max}" value="800" />
          </label>
        </form>
        <p class="result" id="summary" role="status"><strong>${cm(example)} cm</strong> of mouse movement for a full turn</p>
        <div class="scroll">
          <table>
            <thead><tr><th>Game</th><th>Same sensitivity</th></tr></thead>
            <tbody id="matches">
              ${others.map(game => `<tr><td>${escape(game.name)}</td><td>${convert(example, id, game.id).toFixed(3)}</td></tr>`).join('\n              ')}
            </tbody>
          </table>
        </div>
        <a class="play" id="play" href="${BASE}?game=${id}&amp;sens=${example}&amp;dpi=800">Play with this sensitivity</a>
        <p class="note">Needs a computer with a mouse. Opens the game with raw mouse input on, so your system's pointer speed doesn't change the match.</p>
      </section>

      <section>
        <h2>A short warmup before you queue</h2>
        <p>Each run takes one minute. Play each of these once or twice, and slow down whenever you start missing.</p>
        <ul>
          ${routine.map(([mode, why]) => `<li><a href="${BASE}modes/${mode}/">${escape(MODES[mode].name)}</a>: ${escape(why)}</li>`).join('\n          ')}
        </ul>
      </section>

      <section>
        <h2>Common ${short} sensitivities</h2>
        <p>At 800 DPI. cm/360 is how far you move the mouse to turn all the way around.</p>
        <div class="scroll">
          <table>
            <thead><tr><th>${short}</th><th>cm/360</th>${others.map(game => `<th>${escape(game.short)}</th>`).join('')}</tr></thead>
            <tbody>
              ${common.map(value => `<tr><td>${value}</td><td>${cm(value)}</td>${others.map(game => `<td>${convert(value, id, game.id).toFixed(2)}</td>`).join('')}</tr>`).join('\n              ')}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>How the match works</h2>
        <p>Every game turns your view by a fixed angle for each step your mouse reports, multiplied by your sensitivity. FPS Dojo uses ${short}'s angle, so the same hand movement turns you the same amount here. It covers normal aiming, not scoped or aim-down-sights sensitivity. Your DPI is only needed for the cm/360 figure.</p>
        <p>${escape(scale)}</p>
      </section>

      <section>
        <h2>Other games</h2>
        <ul class="modes">
          ${gameLinks(others)}
        </ul>
      </section>

      <p class="note">FPS Dojo is an independent project. It isn't made by, endorsed by, sponsored by or affiliated with ${owner}. ${legal} All other game names and trademarks belong to their owners and are only used here to say which sensitivity is being converted.</p>

      <script>
        const YAW = ${JSON.stringify(Object.fromEntries(GAMES.map(game => [game.id, game.yaw])))};
        const NAMES = ${JSON.stringify(Object.fromEntries(GAMES.map(game => [game.id, game.name])))};
        const form = document.getElementById('converter');
        const summary = document.getElementById('summary');
        const matches = document.getElementById('matches');
        const play = document.getElementById('play');
        const valid = input => input.value !== '' && input.checkValidity();

        function update() {
          const { game, sens, dpi } = form.elements;
          const ok = [sens, dpi].map(input => {
            input.setAttribute('aria-invalid', String(!valid(input)));
            return valid(input);
          });
          if (ok.includes(false)) {
            summary.textContent = ok[0] ? 'Enter your mouse DPI as a whole number from ${DPI_LIMITS.min} to ${DPI_LIMITS.max}.' : 'Enter your in-game sensitivity.';
            matches.replaceChildren();
            play.hidden = true;
            return;
          }
          const degrees = YAW[game.value] * Number(sens.value);
          const distance = document.createElement('strong');
          distance.textContent = ((360 / degrees / Number(dpi.value)) * 2.54).toFixed(1) + ' cm';
          summary.replaceChildren(distance, ' of mouse movement for a full turn');
          matches.replaceChildren(
            ...Object.keys(YAW)
              .filter(id => id !== game.value)
              .map(id => {
                const row = document.createElement('tr');
                row.insertCell().textContent = NAMES[id];
                row.insertCell().textContent = (degrees / YAW[id]).toFixed(3);
                return row;
              })
          );
          play.hidden = false;
          play.href = '${BASE}?' + new URLSearchParams({ game: game.value, sens: sens.value, dpi: dpi.value });
        }
        form.addEventListener('input', update);
        form.addEventListener('submit', event => event.preventDefault());
        play.addEventListener('click', () => window.umami?.track('game_page_play', { page: '${id}', game: form.elements.game.value }));
        update();
      </script>`
  });
}

function sitemap() {
  const urls = [
    { loc: SITE, priority: '1.0' },
    ...GAMES.map(game => ({ loc: `${SITE}${game.slug}/`, priority: '0.8' })),
    ...MODE_IDS.map(id => ({ loc: `${SITE}modes/${id}/`, priority: '0.8' }))
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ({ loc, priority }) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
}

const missing = MODE_IDS.filter(id => !CONTENT[id]);
if (missing.length) throw new Error(`Add page copy for: ${missing.join(', ')}`);

rmSync(OUT, { recursive: true, force: true });
for (const id of MODE_IDS) {
  const dir = new URL(`${id}/`, OUT);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), page(id));
}
for (const game of GAMES) {
  if (!GAME_CONTENT[game.id]) throw new Error(`Add page copy for the game: ${game.id}`);
  const dir = new URL(`../public/${game.slug}/`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), gamePage(game));
}
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), sitemap());
console.log(`Wrote ${MODE_IDS.length} mode pages, ${GAMES.length} game pages and the sitemap.`);
