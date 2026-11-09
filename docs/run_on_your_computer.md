# Run your share of the download (about 3-4 hours, computer on and plugged in)

Open the **Terminal** (Mac) and paste **your** line. Nothing else to type.

| Person | Command |
|---|---|
| Susanna | `cd ~ && (git clone https://github.com/albert-school-aws-bdd/group-02.git 2>/dev/null \|\| true) && cd group-02 && git pull -q && bash scripts/run_slice.sh 1 6 you@albertschool.com` |
| Léna | `cd ~ && (git clone https://github.com/albert-school-aws-bdd/group-02.git 2>/dev/null \|\| true) && cd group-02 && git pull -q && bash scripts/run_slice.sh 2 6 you@albertschool.com` |
| Léo-Paul | `cd ~ && (git clone https://github.com/albert-school-aws-bdd/group-02.git 2>/dev/null \|\| true) && cd group-02 && git pull -q && bash scripts/run_slice.sh 3 6 you@albertschool.com` |
| Léo-Paul (second Terminal window, arXiv, about 35 h) | `cd ~/group-02 && bash scripts/run_slice.sh arxiv 6 you@albertschool.com` |
| Victor | `cd ~ && (git clone https://github.com/albert-school-aws-bdd/group-02.git 2>/dev/null \|\| true) && cd group-02 && git pull -q && bash scripts/run_slice.sh 4 6 you@albertschool.com` |
| Cristian | `cd ~ && (git clone https://github.com/albert-school-aws-bdd/group-02.git 2>/dev/null \|\| true) && cd group-02 && git pull -q && bash scripts/run_slice.sh 5 6 you@albertschool.com` |
| Esteban | `cd ~ && (git clone https://github.com/albert-school-aws-bdd/group-02.git 2>/dev/null \|\| true) && cd group-02 && git pull -q && bash scripts/run_slice.sh 6 6 you@albertschool.com` |

The e-mail is sent to the sites we download from, as the challenge rules ask (honest identification).

## If something blocks
- **"git" or "python3" not found (Mac):** macOS offers to install the developer tools. Click Install, wait, then paste your line again. Python can also be installed from python.org.
- **GitHub asks for a username and password:** the repository is private. Install **GitHub Desktop**, sign in once, then paste your line again (or use a personal access token instead of the password).
- **Windows:** these lines do not work as is. Tell Léo-Paul, who will send a Windows version.

## Good to know
- Slices are random mixes of all years, so a late computer never leaves a whole year missing.
- Stop it any time (Ctrl+C) and paste the same line again later: it resumes where it stopped.
- At the end it pushes **only** short evidence passages and the provenance log to `data/shared/`. Full texts stay on your computer (challenge rules) and can be deleted after 15 November (folder `data/raw/`).
