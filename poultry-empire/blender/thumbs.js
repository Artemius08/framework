// node thumbs.js [назва…] : портрети будівель для меню -> ui/b-<назва>-<рівень>.webp, далі node pack.js (потрібен Playwright)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
  await p.goto('file://' + root + '/blender/thumbs.html');
  const names = ['house', 'store', 'kill', 'elev', 'mill', 'parent', 'pump', 'hatch', 'vet', 'fuel', 'lab', 'proc', 'shop', 'cafe'].filter(n => process.argv.length < 3 || process.argv.includes(n));
  await p.evaluate(() => document.fonts.load('900 40px "Exo 2"', 'Чубатка').catch(() => {}));
  for (const n of names) for (let l = 1; l <= 5; l++) {
    const d = await p.evaluate(([n, l]) => window.shot(n, l), [n, l]); fs.writeFileSync(`${__dirname}/ui/b-${n}-${l}.webp`, Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close();
})();
