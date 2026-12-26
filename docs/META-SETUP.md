# Facebook and Instagram setup (one time, free)

How it works: the person signs in on Facebook's page, `server/worker.js` swaps the sign-in code for access to their Page, and **the phone** posts at the chosen time. No video and no account data is stored on a server.

1. **developers.facebook.com** > My Apps > Create app, type Business. Add Facebook Login. Note the **App ID** (public).
2. **Cloudflare** (free plan) > Workers > Create > import the GitHub repository. Cloudflare builds the `main` branch, no build command, deploy command `npx wrangler deploy`, preview builds off. So a change to `server/worker.js` or `wrangler.toml` must also be copied to `main`. `APP_ID` comes from `wrangler.toml`. Then in Settings > Variables and Secrets add `APP_SECRET` as a **Secret**. The App Secret goes nowhere else: not in chat, not in GitHub, not in the app.
3. In the Meta app, Facebook Login > Settings, add the redirect address `https://<worker address>/callback`. In Settings > Basic add the privacy page and `delete-account.html` as the data deletion instructions.
4. Put `META_APP_ID` and `META_SERVER` in `www/js/config.js`, and add the worker address to `connect-src` in `www/index.html`. If the Meta app asks for a login configuration, also fill `META_CONFIG_ID`.
5. Test: run the Android workflow with `meta` ticked. Before approval only people with a role in the Meta app can connect.
6. For everyone else Meta needs **App Review** and **Business Verification**. Permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`. When approved set `META_APPROVED` and `META_ON` to `true`.

Check on a real phone, not yet done: opening Facebook sign-in and coming back, video conversion, posting with the app closed, posting after a phone restart, both apps accepting the video. Phones that stop background apps to save battery can post late.
