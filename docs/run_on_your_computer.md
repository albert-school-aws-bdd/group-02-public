# Run your share of the download (about 3-4 hours, computer on and plugged in)

## Once, before your first run: connect the Terminal to GitHub
The repository is private: without this step git answers "Repository not found".
1. Install the GitHub CLI from **cli.github.com** (macOS installer).
2. In the Terminal: `gh auth login` and answer GitHub.com, HTTPS, Yes, Login with a web browser (copy the code, paste it on the page that opens).
3. Then: `gh auth setup-git`
4. **Several GitHub accounts on this Mac?** Make the one that has access to `albert-school-aws-bdd` the active one: `gh auth switch --user <that account>`. Do not switch back while the download runs: at the end the script pushes its results with that account.

## Then paste your line
Open the **Terminal** (Mac) and paste **your** line. Nothing else to type.

| Person | Command | What it does |
|---|---|---|
| Susanna | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 1 6 you@albertschool.com` | Downloads the repository (first time) or updates it, installs Python packages, then downloads slice 1 of 6 (about 9,500 works, all years mixed; works with an arXiv copy are left to the arXiv computer). About 3-4 h. At the end, pushes the short passages and the log to GitHub. |
| Léna | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 2 6 you@albertschool.com` | Downloads the repository (first time) or updates it, installs Python packages, then downloads slice 2 of 6 (about 9,500 works, all years mixed; works with an arXiv copy are left to the arXiv computer). About 3-4 h. At the end, pushes the short passages and the log to GitHub. |
| Léo-Paul | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 3 6 you@albertschool.com` | Downloads the repository (first time) or updates it, installs Python packages, then downloads slice 3 of 6 (about 9,500 works, all years mixed; works with an arXiv copy are left to the arXiv computer). About 3-4 h. At the end, pushes the short passages and the log to GitHub. Start this one first. |
| Léo-Paul, **second Terminal window** (Cmd+N) | `cd ~/group-02 && bash scripts/run_slice.sh arxiv 6 you@albertschool.com` | Downloads every work that has an arXiv copy (about 16,000). arXiv allows one connection and 15 s between requests, so this runs on one computer only and takes about 35 h. Start it once the first window shows "works to fetch". |
| Victor | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 4 6 you@albertschool.com` | Downloads the repository (first time) or updates it, installs Python packages, then downloads slice 4 of 6 (about 9,500 works, all years mixed; works with an arXiv copy are left to the arXiv computer). About 3-4 h. At the end, pushes the short passages and the log to GitHub. |
| Cristian | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 5 6 you@albertschool.com` | Downloads the repository (first time) or updates it, installs Python packages, then downloads slice 5 of 6 (about 9,500 works, all years mixed; works with an arXiv copy are left to the arXiv computer). About 3-4 h. At the end, pushes the short passages and the log to GitHub. |
| Esteban (Windows) | See the **Windows (PowerShell) — Cristian and Esteban** section below: PowerShell line with `run_slice.ps1 6 6 you@albertschool.com` | Same as the others: downloads slice 6 of 6 (about 9,500 works), about 3-4 h, then pushes the short passages and the log to GitHub. Mac command if needed: `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 6 6 you@albertschool.com` |

The e-mail is sent to the sites we download from, as the challenge rules ask (honest identification).

## If something blocks
- **"git" or "python3" not found (Mac):** macOS offers to install the developer tools. Click Install, wait, then paste your line again. Python can also be installed from python.org.
- **"Repository not found" or GitHub asks for a password:** the Terminal is not connected to your GitHub account. Do the "Once, before your first run" step above, then paste your line again.
- **Windows:** use the "Windows" section below instead.

## Windows (PowerShell) — Cristian and Esteban, step by step
0. **Check Git.** In PowerShell type `git --version`. If it is not recognised, install Git from **git-scm.com** (Download for Windows, keep every default option), then close PowerShell and open it again. (Cristian: already done.)

1. **Check Python.** Open **PowerShell** (Start menu, type "PowerShell", press Enter) and type `py --version`.
   - If it shows `Python 3.x`, go to step 2.
   - If it says the command is not recognised, install Python 3 from **python.org** (Downloads > Windows). On the first installer screen, tick **"Add python.exe to PATH"**, then click Install Now. Close PowerShell and open it again.
2. **Keep the computer awake.** Plug in the charger. In Settings > System > Power, set "When plugged in, put my device to sleep after" to **Never** while it runs. The script also asks Windows to stay awake, but this setting is the safe way.
3. **Paste your line in PowerShell** and press Enter:

   Cristian (slice 5, done on 9 Nov):
   ```
   cd ~; if (-not (Test-Path group-02)) { git clone https://github.com/albert-school-aws-bdd/group-02.git }; cd group-02; git pull -q; powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 5 6 you@albertschool.com
   ```
   Esteban (slice 6):
   ```
   cd ~; if (-not (Test-Path group-02)) { git clone https://github.com/albert-school-aws-bdd/group-02.git }; cd group-02; git pull -q; powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 6 6 you@albertschool.com
   ```
4. **If a browser window opens and asks you to sign in to GitHub**, sign in with the account that has access to `albert-school-aws-bdd`. If it says "Repository not found" instead, that git is signed in with another GitHub account: tell Léo-Paul.
5. **Wait about 3-4 hours.** You will see a pip notice (ignore it), one or two silent minutes, then `9,xxx works to fetch` and a progress line every 100 works. You can use the computer meanwhile; do not close PowerShell, do not shut down.
6. **At the end** you see `Done: slice5of6 shared on GitHub.` (Esteban: `slice6of6`). Send Léo-Paul a message. That is all.

If it stops for any reason (crash, restart, closed window), open PowerShell and paste the same line again: it resumes where it stopped. If something goes wrong, send a screenshot of the PowerShell window to Léo-Paul.

What the line does: downloads or updates the repository, installs the Python packages in a private folder (`.venv`), downloads your slice (about 9,500 works), then pushes only the short passages and the provenance log to GitHub. `-ExecutionPolicy Bypass` applies to this one script only; it changes no setting on your computer. Anyone else on Windows: same steps with your own slice number and e-mail.

## What you should see
1. `Cloning into 'group-02'...` (first time only), then a pip notice you can ignore.
2. One to two silent minutes (looking up PubMed Central ids in batches).
3. `PMCID map: ...` then `9,xxx works to fetch`.
4. Every 100 works: `100/9,xxx main sources done`.
5. At the end: `Done: slice... shared on GitHub.`

## Good to know
- Slices are random mixes of all years, so a late computer never leaves a whole year missing.
- Stop it any time (Ctrl+C) and paste the same line again later: it resumes where it stopped.
- At the end it pushes **only** short evidence passages and the provenance log to `data/shared/`. Full texts stay on your computer (challenge rules) and can be deleted after 15 November (folder `data/raw/`).

## Mechanical Turk pass (21-22 Nov 2026)

AWS ruled on 15 Nov that Amazon Mechanical Turk counts as AWS use. OpenAlex lists 59,040 works mentioning Mechanical Turk in 2016-2026; 58,202 are not yet in our candidates (`data/candidates/candidates_mturk.parquet`). Same six slices, about 9,700 works each. No separate arXiv computer this time: each computer falls back on arXiv itself, one request every 15 s. Expect 5-8 h; the computer must stay on and connected (the script keeps it awake). Safe to stop and restart.

| Who | Command |
|---|---|
| Susanna (Mac) | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && INPUT=data/candidates/candidates_mturk.parquet bash scripts/run_slice.sh 1 6 you@albertschool.com` |
| Léna (Mac) | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && INPUT=data/candidates/candidates_mturk.parquet bash scripts/run_slice.sh 2 6 you@albertschool.com` |
| Léo-Paul (Mac) | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && INPUT=data/candidates/candidates_mturk.parquet bash scripts/run_slice.sh 3 6 you@albertschool.com` |
| Victor (Mac) | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && INPUT=data/candidates/candidates_mturk.parquet bash scripts/run_slice.sh 4 6 you@albertschool.com` |
| Cristian (Windows, PowerShell) | `cd ~; if (-not (Test-Path group-02)) { git clone https://github.com/albert-school-aws-bdd/group-02.git }; cd group-02; git pull -q; powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 5 6 you@albertschool.com -InputFile data/candidates/candidates_mturk.parquet` |
| Esteban (Windows, PowerShell) | `cd ~; if (-not (Test-Path group-02)) { git clone https://github.com/albert-school-aws-bdd/group-02.git }; cd group-02; git pull -q; powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 6 6 you@albertschool.com -InputFile data/candidates/candidates_mturk.parquet` |

At the end the script prints `Done: mturk_slice<k>of6 shared on GitHub.` and has pushed only the short passages and the provenance log.
