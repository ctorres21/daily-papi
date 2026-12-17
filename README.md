# The Daily Papi

A daily newspaper and a retro game, made by Cori for Papi.

- **The paper:** `index.html`, which shows whatever is in `edition.json`
- **The game:** `game/index.html` (Papi: Breath of the Aires)
- **Daily update:** `.github/workflows/daily.yml` runs `scripts/build.mjs` every morning at 5:37 a.m. Buenos Aires time. It pulls fresh headlines and podcast episodes from news feeds, rewrites `edition.json` and republishes the site.
- **Trivia, fun facts and backup podcasts:** `data/extras.json`. Add your own whenever you like.

## Setup (about 10 minutes, all in the browser)

1. **Make a GitHub account** at github.com if you don't have one.
2. **Create the repository:** click **+** (top right) → **New repository**. Name it `daily-papi`, choose **Public**, leave everything else alone, and click **Create repository**.
3. **Upload the files:** on the new repository's page, click **uploading an existing file**. Unzip the package on your computer, open the `daily-papi` folder, select everything inside it (`index.html`, `edition.json`, `README.md`, and the `game`, `scripts` and `data` folders) and drag it all onto the page. Click **Commit changes**.
4. **Add the daily-update file.** Your computer may hide the `.github` folder, so create this one by hand. Click **Add file → Create new file**. In the name box type exactly `.github/workflows/daily.yml` (the slashes create the folders). Open `daily.yml` from the package in a text editor, copy everything, paste it into the big box, and click **Commit changes**.
5. **Turn on the website:** go to **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**.
6. **Run it once:** go to the **Actions** tab. If GitHub asks, click to enable workflows. Click **Daily Papi** on the left, then **Run workflow → Run workflow**. After a minute or two you'll see a green check.
7. **Open the site:** `https://YOUR-USERNAME.github.io/daily-papi/`, with the game at `https://YOUR-USERNAME.github.io/daily-papi/game/`. Send Papi the link. He doesn't need an account.

From now on it updates by itself every morning.

## If something goes wrong

- **The run fails at "Save the edition":** go to **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions**, click Save, then run it again.
- **The run fails at "deploy":** make sure step 5 is set to **GitHub Actions**, then run it again.
- **A section is missing on some days:** that news site's feed didn't respond. The section returns the next day. You can swap feed addresses in `scripts/build.mjs` (the `SECTIONS` list at the top).
- **GitHub emails you that the scheduled workflow was disabled:** GitHub pauses schedules on repositories with no activity for 60 days. The daily commits normally count as activity, but if it happens, open the Actions tab and click **Enable workflow**.
