import fs from 'fs'; const d = new URL('.', import.meta.url), l = p => fs.readFileSync(new URL(p, d), 'utf8');
fs.writeFileSync(new URL('worker.js', d), l('base.js') + '\n' + l('../pontinho/motor.js') + '\n' + l('../pontinho/cartas.js'));
