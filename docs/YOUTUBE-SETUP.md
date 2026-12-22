# YouTube setup (one time, free)

1. In console.cloud.google.com create a project and enable **YouTube Data API v3**.
2. **Google Auth Platform**: fill in the app name, contact email and policy links. Add only the scope `youtube.upload`. While testing, add your own Gmail as a test user.
3. **Clients > Create > Android**: package `com.gopalstudio.app` and the SHA-1 of the signing key. No key or secret goes into the code. Test APKs are signed with a key kept in the GitHub secret `TEST_KEYSTORE` (base64). The Play Store version needs a second Android client with the SHA-1 from Play Console > App signing.
4. Update `docs/privacy.html` (mention YouTube API Services, the YouTube Terms, the Google Privacy Policy, and removing access at myaccount.google.com/permissions).
5. Set `YOUTUBE_ON = true` in `www/js/config.js`.
6. Ask for the YouTube API audit. **Until it passes, YouTube keeps every upload private**, even after the chosen time. Google also has to verify the app before the public can connect without a warning.
