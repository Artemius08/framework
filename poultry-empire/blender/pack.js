// node pack.js : ui/*.webp -> ../assets/icons.js (іконки, потрібні одразу) і ../assets/faces.js (портрети будівель, вантажаться тлом)
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'ui'), all = fs.readdirSync(dir).filter(f => f.endsWith('.webp')).sort();
for (const [out, test] of [['icons', f => !f.startsWith('b-')], ['faces', f => f.startsWith('b-')]]) {
  const o = Object.fromEntries(all.filter(test).map(f => [f.slice(0, -5), fs.readFileSync(path.join(dir, f)).toString('base64')]));
  fs.writeFileSync(path.join(__dirname, '..', 'assets', out + '.js'), `(window.UI_PICS = window.UI_PICS || []).push(${JSON.stringify(o)});\n`);
}
