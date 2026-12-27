// Optional authoring tool. Requires Node, Playwright with Chromium, and ffmpeg.
// From the repository root, run node tools/render-score.cjs [--original] [track names].
// Web Audio uses randomized timbre and dynamics. Rebuild only edited tracks.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { readFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');

async function render() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  try {
    const page = await browser.newPage();
    // A local, intercepted origin gives ES modules a normal browser context.
    await page.route('**/*', route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file) return route.fulfill({ contentType: 'text/html', body: '<button>Start</button>' });
      if (!/^[a-z-]+\.js$/.test(file)) return route.abort();
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(path.join(__dirname, '..', file)) });
    });
    await page.goto('http://localhost/');
    const original = process.argv.includes('--original');
    const names = await page.evaluate(async original => {
      const audio = await import('./audio.js');
      document.querySelector('button').onclick = audio.unlock;
      return original ? Object.keys((await import('./tunes.js')).originalTracks) : audio.trackNames;
    }, original);
    await page.click('button');
    const requested = process.argv.slice(2).filter(arg => arg !== '--original');
    const dir = path.join(__dirname, '..', 'score');
    mkdirSync(dir, { recursive: true });
    for (const name of requested.length ? requested : names) {
      if (!names.includes(name)) throw Error('Unknown track ' + name);
      const pcm = await page.evaluate(async ([key, original]) => {
        const { renderScore } = await import('./audio.js');
        const b = await renderScore(key, undefined, original);
        const pcm = new Float32Array(b.length * 2);
        for (let c = 0; c < 2; c++) {
          const wave = b.getChannelData(c);
          for (let i = 0; i < b.length; i++) pcm[2 * i + c] = wave[i];
        }
        const bytes = new Uint8Array(pcm.buffer);
        let data = '';
        for (let i = 0; i < bytes.length; i += 16384) data += String.fromCharCode(...bytes.subarray(i, i + 16384));
        return btoa(data);
      }, [name, original]);
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '32000', '-ac', '2',
        '-i', 'pipe:0', '-af', 'volume=0.25', '-c:a', 'libopus', '-b:a', '128k',
        path.join(dir, (original ? 'original' : '') + name + '.ogg')], { input: Buffer.from(pcm, 'base64') });
      console.log('Rendered', name);
    }
  } finally {
    await browser.close();
  }
}
render().catch(error => { console.error(error); process.exitCode = 1; });
