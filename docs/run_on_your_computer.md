# Run your share of the download (about 3-4 hours, computer on and plugged in)

You need: Python 3 (python.org), git, and access to this GitHub repository.

```bash
git clone https://github.com/albert-school-aws-bdd/group-02.git
cd group-02
bash scripts/run_slice.sh <your slice number> 6 <your school e-mail>
```

| Person | Command |
|---|---|
| Susanna | `bash scripts/run_slice.sh 1 6 <e-mail>` |
| Léna | `bash scripts/run_slice.sh 2 6 <e-mail>` |
| Léo-Paul | `bash scripts/run_slice.sh 3 6 <e-mail>` **and**, in a second terminal, `bash scripts/run_slice.sh arxiv 6 <e-mail>` (about 35 h) |
| Victor | `bash scripts/run_slice.sh 4 6 <e-mail>` |
| Cristian | `bash scripts/run_slice.sh 5 6 <e-mail>` |
| Esteban | `bash scripts/run_slice.sh 6 6 <e-mail>` |

- Slices are random mixes of all years, so a late computer never leaves a whole year missing.
- Stop it any time (Ctrl+C) and run the same command again later: it resumes where it stopped.
- At the end it pushes **only** short evidence passages and the provenance log to `data/shared/`. Full texts stay on your computer (challenge rules) and can be deleted after 15 November (`data/raw/`).
- Windows: run it in WSL or Git Bash, or ask Léo-Paul.
