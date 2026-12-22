# Play Store checklist

`npm run release-check` fails until steps 1 and 2 are done.

1. **Contact email.** Replace `[CONTACT EMAIL]` in `privacy.html` and `terms.html`. It will be public.
2. **AI reports.** Google Play requires generative AI apps to let people report bad content inside the app. Make a Google Form with one required Paragraph question. Put the form id (`/forms/d/e/THIS/viewform`) and the question's `entry.` number (menu > Get pre-filled link) in `www/js/config.js`. Read the reports regularly.
3. **Policy pages.** Settings > Pages > Deploy from a branch > `/docs`.
4. **Signed release bundle (AAB).** Not built yet; the current workflow makes a test APK.

## Play Console answers for this version
- Privacy policy: `https://puspendergmail-hub.github.io/gopal-studio/privacy.html`
- Ads: No. Accounts: No. Target age: 18 and over.
- Data safety: the topic and script leave the phone for the AI service the person chose (user-generated content, optional, app functionality). Report text comes to us. Encrypted in transit: yes. Check each question against the final build before submitting.
- App access: reviewers can use every free part without a login. Explain that AI needs the person's own key.
- Store listing: do not say the app posts automatically until it does, and do not use Instagram, YouTube or other logos in the icon or screenshots.

## Update the policy before turning on
- **YouTube**: say the app uses YouTube API Services; link the YouTube Terms and Google Privacy Policy; explain revoking access at myaccount.google.com/permissions; get agreement to the policy first.
- **Instagram / Facebook**: say what is read and posted; add data deletion instructions (Meta asks for a URL).
- **Login**: list name and email; add a web page for account deletion; change the Play answer on accounts.
- **Ads**: name AdMob and the advertising ID; change the Ads and Data safety answers.
- **Paid plan**: sell digital features through Google Play Billing.
