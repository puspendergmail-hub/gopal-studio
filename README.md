# Gopal Studio

Make short videos and schedule them for Instagram, Facebook and YouTube.

## Works now
- Our own login (name, Gmail, password), kept only on the phone
- Add your own video (AI can write its title, caption and hashtags), or make one from a topic
- Script by Gemini, Claude or yourself; voice by ElevenLabs; video by Gemini (paid) or free moving text made on the phone
- Choose the apps yourself, or use Auto
- Schedule, get a reminder, and share with one tap
- YouTube scheduled upload without a server (see [YouTube setup](docs/YOUTUBE-SETUP.md))
- Facebook Page and Instagram posting from the phone at the chosen time (see [Meta setup](docs/META-SETUP.md)); off until the Meta app exists

## Not built yet
- Automatic posting to Instagram and Facebook (needs a small server and approved developer apps)
- Canva, ads, paid plan, signed Play Store build

Before publishing, follow the [Play Store checklist](docs/PLAY-STORE.md).

## Run
`npm start`, then open http://localhost:8080. Tests: `npm test`.
Every push runs the tests and checks that the Android code compiles. To make a test APK: GitHub > Actions > Android > Run workflow.

Fonts: Poppins, SIL Open Font License 1.1.
