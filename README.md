# Faculty toolbox

A website for teachers. It helps write student feedback, class messages, exam study guides, and course reports.
Each person signs in and sees only their own saved work.

This guide uses short steps and plain words. Do the parts in order.

- Part 1: Change the settings (in GitHub)
- Part 2: Put the site on the internet (in Railway)
- Part 3: Add people
- Part 4: Fix common problems
- Part 5: Keep student information safe

---

## Part 1: Change the settings in GitHub

All the settings live in one small file. You change it right on the GitHub website.

1. Open this project on github.com.
2. Click the folder named `config`.
3. Click the file named `app.config.json`.
4. Click the pencil button near the top right. It says "Edit this file" when you point at it.
5. Change only the words on the right side of each line. Keep the quote marks and the commas.
6. Click the green **Commit changes** button. Click **Commit changes** again in the box that pops up.
7. Wait about two minutes. Railway sees the change and restarts the site by itself.

What each line means:

| Setting | What it does | Example |
|---|---|---|
| `appName` | The name at the top of the site | `"PMHNP Faculty Toolbox"` |
| `tagline` | The small line under the name | `"Feedback and messages in your voice."` |
| `aiModel` | Which Claude model writes the text | `"claude-sonnet-5-5"` |
| `aiMaxWords` | The longest answer the AI may write, in words | `3000` |
| `aiRequestsPerUserPerDay` | How many times one person can ask the AI each day | `300` |
| `stayLoggedInDays` | How many days before a person must sign in again | `14` |
| `allowedEmailEndings` | Only let in emails that end this way. Leave `[]` to allow any email | `["@rowan.edu"]` |
| `helpContact` | Who to ask for help | `"Dr. White"` |

Rules that keep the file from breaking:

- Words go inside quote marks: `"like this"`.
- Numbers have no quote marks: `300`.
- Every line ends with a comma, except the last one.
- If the site stops working after a change, open the file again and look for a missing quote mark or comma. If the file is broken, the site still starts and uses its built-in settings.

**Never type a password or a key into GitHub.** Those go in Railway (Part 2).

---

## Part 2: Put the site on the internet with Railway

You need three things first:

- A Railway account (railway.com).
- This project in your GitHub account.
- A Claude API key. Get one at console.anthropic.com. Click **API keys**, then **Create key**. Copy it. It starts with `sk-ant-`. This costs money each time the AI writes. You can set a monthly spending limit on that same website.

### Step A: Make the project

1. Go to railway.com and sign in.
2. Click **New Project**.
3. Click **Deploy from GitHub repo**.
4. Pick this project from the list. If you do not see it, click **Configure GitHub App** and give Railway permission to see it.
5. Railway starts building. The first build will not work fully yet. That is okay.

### Step B: Add a database (this is where saved work is kept)

1. Inside the project, click **Create** (or the **+** button).
2. Click **Database**, then **Add PostgreSQL**.
3. Wait until it shows a green check.

### Step C: Add the secret settings

1. Click the box for your site (not the database box).
2. Click the **Variables** tab.
3. Click **New Variable** and add each one below. Type the name exactly.

| Name | What to type for the value |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (type it just like that; Railway fills in the rest) |
| `ADMIN_EMAIL` | Your email. This will be your sign-in. |
| `ADMIN_PASSWORD` | A password you make up. Use 10 or more characters. |
| `SESSION_SECRET` | Any long mix of letters and numbers, 30 or more. Mash the keyboard. You never need to remember it. |
| `ANTHROPIC_API_KEY` | The key you copied that starts with `sk-ant-` |

4. Click **Deploy** (Railway shows a purple button when variables change).

### Step D: Get your web address

1. Click the box for your site.
2. Click **Settings**, then find **Networking**.
3. Click **Generate Domain**.
4. Railway gives you an address that ends in `.up.railway.app`. That is your site.
5. Open it. Sign in with your `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

---

## Part 3: Add people

Only an admin can add people. You are the first admin.

1. Sign in to the site.
2. Click **People** at the top.
3. Type the person's name and email.
4. Click **Make a password for me**. Write the password down.
5. Pick **regular user**, or **admin** if this person should be able to add people too.
6. Click **Add this person**.
7. Tell the person their email and starter password. Say it by phone or in person. Do not put it in an email.
8. The first time they sign in, the site makes them pick their own new password.

Other things you can do on the **People** page:

- **New password**: the person forgot theirs. The site shows a new starter password one time.
- **Turn off**: the person can no longer sign in. Their saved work stays.
- **Turn on**: lets them back in.
- **Make admin** / **Make regular user**: changes what they can do.
- **Delete**: removes the person and all of their saved work. This cannot be undone.

To change your own password, click **Password** at the top.

---

## Part 4: Fix common problems

| What you see | What to do |
|---|---|
| "That email and password do not match" for the admin | In Railway Variables, add `ADMIN_RESET` with the value `yes`. Wait for the restart. Sign in with `ADMIN_PASSWORD`. Then delete `ADMIN_RESET`. |
| "AI is not set up yet" | Add `ANTHROPIC_API_KEY` in Railway Variables. |
| "The AI key was not accepted" | The key is wrong or was deleted. Make a new one and paste it into `ANTHROPIC_API_KEY`. |
| "The AI model name is not right" | Fix `aiModel` in `config/app.config.json` (Part 1). |
| Everyone gets signed out when the site restarts | Add `SESSION_SECRET` in Railway Variables. |
| Saved work disappears after an update | The database is not hooked up. Check Step B and the `DATABASE_URL` variable. |
| The site will not load | In Railway, click your site, then **Deployments**, then **View logs**. The last red line says what went wrong. |

---

## Part 5: Keep student information safe

- This site can hold student names, scores, and feedback. Those are education records.
- Get approval from your school before real student information goes in. Ask about FERPA and the school's rules for outside services.
- Give accounts only to people who need them. Turn off accounts when people leave.
- Keep this GitHub project private. Never upload rosters, feedback files, or backups to GitHub.
- At the end of a term, each person can use **Setup and Sharing > Remove student data** inside the app.

---

## For a technical helper

- Node 20+, Express, Postgres. Start command: `node server/index.js`. Health check: `/healthz`.
- `public/index.html` is the app. `client/` holds the browser runtime that connects the app to this server; run `./build.sh` after editing it.
- `server/index.js` has sign-in (signed cookie), per-user documents, the admin API, and a streaming pass-through to the Anthropic Messages API. `server/store.js` has the Postgres and file stores.
- Without `DATABASE_URL` the server keeps data in `data/data.json`, which suits a laptop trial only.
- Optional variables: `APP_NAME`, `AI_MODEL`, `AI_MAX_WORDS`, `AI_REQUESTS_PER_USER_PER_DAY` override the config file. `PORT` is set by Railway.
- Tests: `test/e2e.py` (Playwright) with `test/mockai.js` standing in for the AI service.
- `base44/` holds notes for the Base44 copy of the app.
