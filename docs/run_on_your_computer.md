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
| Esteban | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 6 6 you@albertschool.com` | Downloads the repository (first time) or updates it, installs Python packages, then downloads slice 6 of 6 (about 9,500 works, all years mixed; works with an arXiv copy are left to the arXiv computer). About 3-4 h. At the end, pushes the short passages and the log to GitHub. |

The e-mail is sent to the sites we download from, as the challenge rules ask (honest identification).

## If something blocks
- **"git" or "python3" not found (Mac):** macOS offers to install the developer tools. Click Install, wait, then paste your line again. Python can also be installed from python.org.
- **"Repository not found" or GitHub asks for a password:** the Terminal is not connected to your GitHub account. Do the "Once, before your first run" step above, then paste your line again.
- **Windows:** use the "Windows" section below instead.

## Windows (PowerShell)
**Once, before your first run:**
1. Install **Git for Windows** from **git-scm.com** (keep the default options). The first time git talks to GitHub, a browser window opens: sign in with the GitHub account that has access to `albert-school-aws-bdd`.
2. Install **Python 3** from **python.org**. On the first installer screen, tick **"Add python.exe to PATH"**.
3. Plug in the charger. In Settings > System > Power, set "When plugged in, put my device to sleep after" to **Never** for the duration of the run (the script also asks Windows to stay awake).

**Then:** open **PowerShell** (Start menu, type "PowerShell") and paste your line:

| Person | Command | What it does |
|---|---|---|
| Cristian | `cd ~; if (-not (Test-Path group-02)) { git clone https://github.com/albert-school-aws-bdd/group-02.git }; cd group-02; git pull -q; powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 5 6 you@albertschool.com` | Same as the Mac line: downloads or updates the repository, installs the Python packages, downloads slice 5 of 6 (about 9,500 works, 3-4 h), then pushes the short passages and the log to GitHub. |

Anyone else on Windows: same line with your own slice number and e-mail. `-ExecutionPolicy Bypass` only applies to this one script; it changes no setting on your computer. If something blocks, send a screenshot of the PowerShell window to Léo-Paul.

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
