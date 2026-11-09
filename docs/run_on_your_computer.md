# Run your share of the download (about 3-4 hours, computer on and plugged in)

## Once, before your first run: connect the Terminal to GitHub
The repository is private: without this step git answers "Repository not found".
1. Install the GitHub CLI from **cli.github.com** (macOS installer).
2. In the Terminal: `gh auth login` and answer GitHub.com, HTTPS, Yes, Login with a web browser (copy the code, paste it on the page that opens).
3. Then: `gh auth setup-git`

## Then paste your line
Open the **Terminal** (Mac) and paste **your** line. Nothing else to type.

| Person | Command |
|---|---|
| Susanna | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 1 6 you@albertschool.com` |
| Léna | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 2 6 you@albertschool.com` |
| Léo-Paul | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 3 6 you@albertschool.com` |
| Léo-Paul (second Terminal window, arXiv, about 35 h) | `cd ~/group-02 && bash scripts/run_slice.sh arxiv 6 you@albertschool.com` |
| Victor | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 4 6 you@albertschool.com` |
| Cristian | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 5 6 you@albertschool.com` |
| Esteban | `cd ~ && ([ -d group-02 ] \|\| git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull -q && bash scripts/run_slice.sh 6 6 you@albertschool.com` |

The e-mail is sent to the sites we download from, as the challenge rules ask (honest identification).

## If something blocks
- **"git" or "python3" not found (Mac):** macOS offers to install the developer tools. Click Install, wait, then paste your line again. Python can also be installed from python.org.
- **"Repository not found" or GitHub asks for a password:** the Terminal is not connected to your GitHub account. Do the "Once, before your first run" step above, then paste your line again.
- **Windows:** these lines do not work as is. Tell Léo-Paul, who will send a Windows version.

## Good to know
- Slices are random mixes of all years, so a late computer never leaves a whole year missing.
- Stop it any time (Ctrl+C) and paste the same line again later: it resumes where it stopped.
- At the end it pushes **only** short evidence passages and the provenance log to `data/shared/`. Full texts stay on your computer (challenge rules) and can be deleted after 15 November (folder `data/raw/`).
