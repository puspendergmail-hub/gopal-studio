# Play Store checklist

`npm run release-check` fails until the app is ready for the public.

1. **Contact email.** Done.
2. **AI reports.** Google Play requires generative AI apps to let people report bad content inside the app. Make a Google Form with one required Paragraph question. Put the form id (`/forms/d/e/THIS/viewform`) and the question's `entry.` number (menu > Get pre-filled link) in `www/js/config.js`. Read the reports regularly.
3. **Policy pages.** Done.
4. **Signed release bundle (AAB).** Not built yet; the current workflow makes a test APK.

## Store text, images and Play Console answers
See `store/listing.md`.

## YouTube in a public release
Until Google verifies the app and the YouTube API audit passes, only test users can connect and uploads stay private. Publish with `YOUTUBE_ON = false`; use `true` only for testing. After approval set `YOUTUBE_APPROVED = true`.

## Update the policy before turning on
- **YouTube**: say the app uses YouTube API Services; link the YouTube Terms and Google Privacy Policy; explain revoking access at myaccount.google.com/permissions; get agreement to the policy first.
- **Instagram / Facebook**: say what is read and posted; add data deletion instructions (Meta asks for a URL).
- **Ads**: the policy already covers AdMob. Before `ADS_ON = true` in a public release: fill in the three AdMob IDs, set `ADS_TEST = false`, and in `store/listing.md` use the answers under "When ads are on".
- **Paid plan**: sell digital features through Google Play Billing.
