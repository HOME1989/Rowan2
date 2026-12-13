# Decisions

Design choices made while turning the app into a hosted site, with the reasoning.

1. **One codebase, a small runtime per host.** The app page is unchanged. A runtime file gives it saved work, AI writing, and downloads on each host. Verdict: adopt. It avoids maintaining two copies of 4,500 lines.
2. **Sign-in by email and password, accounts added by an admin.** No open sign-up, because the site holds student records. Verdict: adopt. Single sign-on through the school is the better long-term choice and needs the school's IT office.
3. **The AI key stays on the server.** The browser never sees it. Each person has a daily request limit. Verdict: adopt.
4. **Postgres on Railway for live data, not Google Drive.** A server cannot write to a personal Drive without Google credentials and a consent setup, and Drive is not built for many small saves a minute. Verdict: Postgres for live data. Drive stays the place for exported backups.
5. **Settings in one JSON file in GitHub; secrets only in Railway.** Verdict: adopt. A broken settings file falls back to built-in defaults so the site still starts.
6. **Each person sees only their own work.** No shared class data in this version. Verdict: adopt for now; sharing between faculty is a later feature that needs its own access rules.
7. **Claude or ChatGPT, chosen in the app.** Each person can add their own key; an admin can add one for everyone. Keys are tested before saving and encrypted at rest. Verdict: adopt. It lets a school use whichever AI company it has approved.
8. **Charts as pictures in Word and PDF; data and in-cell bars in Excel.** The spreadsheet library cannot write native Excel charts. Verdict: adopt, and say so in the guide.
