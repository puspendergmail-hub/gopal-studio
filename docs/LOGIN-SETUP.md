# Login setup (one time)

Sign-up works like this: name, Gmail, password, then a code by email. It needs a free Supabase project and a mailbox that sends the codes.

1. Create a project at supabase.com.
2. **Authentication > Emails > SMTP Settings**: turn on custom SMTP. Without it Supabase sends only a couple of emails an hour, for testing. Use a mail service such as Brevo, or a separate Gmail with an app password.
3. **Authentication > Emails > Templates**: in *Confirm sign up* and *Reset password*, replace the link with `Your Gopal Studio code is {{ .Token }}`.
4. **Edge Functions**: deploy `supabase/functions/delete-account` (Google Play requires apps with accounts to offer deletion).
5. **Project Settings > API**: copy the project URL and the publishable (anon) key into `www/js/config.js`.

Never put the `service_role` key or the mail password in this repository or the app.
