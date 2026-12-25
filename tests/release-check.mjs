import { readFileSync } from 'node:fs';
import * as c from '../www/js/config.js';
const bad = [];
for (const f of ['privacy', 'terms']) if (readFileSync(`docs/${f}.html`, 'utf8').includes('[CONTACT EMAIL]')) bad.push(`docs/${f}.html needs a contact email`);
if (!c.REPORT_FORM_ID || !c.REPORT_FIELD) bad.push('REPORT_FORM_ID and REPORT_FIELD are empty in www/js/config.js');
if (c.YOUTUBE_ON && !readFileSync('docs/privacy.html', 'utf8').includes('YouTube API Services')) bad.push('docs/privacy.html must describe YouTube before YOUTUBE_ON');
if (c.YOUTUBE_ON && !c.YOUTUBE_APPROVED) bad.push('YouTube is on but Google has not approved it: set YOUTUBE_ON = false for a public release');
if (c.META_ON) {
  if (!c.META_APP_ID || !c.META_SERVER) bad.push('META_APP_ID and META_SERVER are empty in www/js/config.js');
  else if (!readFileSync('www/index.html', 'utf8').includes(c.META_SERVER)) bad.push('www/index.html must allow META_SERVER in connect-src');
  if (!c.META_APPROVED) bad.push('Facebook and Instagram are on but Meta has not approved the app: set META_ON = false for a public release');
}
if (bad.length) { console.error('Not ready for Play Store:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('Release check passed');
