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

export const GEMINI_TEXT_MODEL = 'gemini-flash-latest';
export const GEMINI_VIDEO_MODEL = 'gemini-omni-1.1-flash';
export const GEMINI_VIDEO_USD_PER_SEC = 0.10; // 720p; check ai.google.dev/pricing before release
export const CLAUDE_MODEL = 'claude-haiku-5-5';
export const ELEVEN_MODEL = 'eleven_multilingual_v2';
