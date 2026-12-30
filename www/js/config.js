// Public policy pages (GitHub Pages, docs/ folder).
export const POLICY_URL = 'https://puspendergmail-hub.github.io/gopal-studio/';
// Reports of bad AI content go to a Google Form you own (docs/PLAY-STORE.md, step 2).
export const REPORT_FORM_ID = '1FAIpQLScCvfxx5nAwp7BFT5LGTkdDB2ARYEJ4U_RpU7jHqUt872nHXw';
export const REPORT_FIELD = 'entry.959430747'; // like entry.123456789

// Turn on only after docs/YOUTUBE-SETUP.md is finished.
export const YOUTUBE_ON = false;
// true only after Google verifies the app AND the YouTube API audit passes. Until then only test users can connect,
// so a public release must have YOUTUBE_ON = false.
export const YOUTUBE_APPROVED = false;

// Facebook and Instagram posting. Turn on only after docs/META-SETUP.md is finished. These three are public values.
// The App Secret is never written here: it lives only in Cloudflare.
export const META_ON = false;
export const META_APP_ID = '1643954193625669';
export const META_CONFIG_ID = '1193867566440143'; // the "Gopal Studio Login" configuration: it holds the five permissions
export const META_SERVER = 'https://gopal-studio.gujjarpushu92.workers.dev'; // also in connect-src in index.html
// true only after Meta approves the app (App Review). Until then only people with a role in the Meta app can connect.
export const META_APPROVED = false;

// Ads (Google AdMob). The IDs are public values from admob.google.com > Apps > Gopal Studio.
export const ADS_ON = false;
export const ADS_TEST = true; // true shows Google's demo ads. Set to false only for the Play Store build
export const ADMOB_APP_ID = ''; // like ca-app-pub-123~456
export const ADMOB_BANNER = ''; // like ca-app-pub-123/789
export const ADMOB_FULL = '';

export const GEMINI_TEXT_MODEL = 'gemini-flash-latest';
export const GEMINI_SPARE_MODEL = 'gemini-3.5-flash-lite'; // when the main one is busy
export const GEMINI_VIDEO_MODEL = 'gemini-omni-1.1-flash';
export const GEMINI_VIDEO_USD_PER_SEC = 0.10; // 720p; check ai.google.dev/pricing before release
export const CLAUDE_MODEL = 'claude-haiku-5-5';
export const ELEVEN_MODEL = 'eleven_multilingual_v2';
