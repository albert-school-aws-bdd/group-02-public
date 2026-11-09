# Read papers with Kiro (AI-reading step)

Each paper with an AWS passage in its body is read by an AI that follows one fixed instruction file, the skill `aws-paper-reader`. Results are checked by a script, so every confirmed paper keeps a verbatim evidence sentence. This page explains how each of us runs that reading in **Kiro** with our own Kiro credits.

**Status:** batches `0000-0135` (slice 3 + CORE, 5,429 papers) are already read (Claude Opus for `0000-0011`, Claude Sonnet for the rest). New batches are created when the other slices arrive. **Wait for the go from Léo-Paul before reading**: the method may be adjusted after the gold set (Wednesday).

## 1. Once: set up Kiro (5 minutes)

1. Install Kiro from **kiro.dev** and sign in.
2. Get the repository (Terminal):
   `cd ~ && ([ -d group-02 ] || git clone https://github.com/albert-school-aws-bdd/group-02.git) && cd group-02 && git pull`
   (Windows PowerShell: `cd ~; if (-not (Test-Path group-02)) { git clone https://github.com/albert-school-aws-bdd/group-02.git }; cd group-02; git pull`)
3. In Kiro: **File > Open Folder** and open `group-02`.
4. The skill is already there: Kiro loads every skill in `.kiro/skills/` of the opened folder. Check it in the Kiro panel, section **Agent Steering & Skills**: you should see `aws-paper-reader` and the steering file `project`.
   - If it is not listed: click **+ > Import a skill** and paste `https://github.com/albert-school-aws-bdd/group-02/tree/main/.kiro/skills/aws-paper-reader`.
5. Python must work in the Kiro terminal (`python3 --version`). If you already ran your download slice, it does.
6. In the chat, choose the model **Claude Sonnet 5.5** (model menu under the chat box). Use the same model for every batch: our results so far use Sonnet, and the method note reports one model.

## 2. For each batch you are assigned

1. `git pull` (so you have the latest batches and nobody else's batch is redone).
2. In the Kiro chat, paste (replace `0137` by your batch number and `Victor` by your first name):

   ```
   /aws-paper-reader Read data/reading/batches/all/batch_0137.jsonl and write
   data/reading/results/all/batch_0137.jsonl and batch_0137.meta.json exactly as the skill says
   (reader: Victor, model: Claude Sonnet 5.5 (Kiro)). Read every window of every paper.
   Do not modify any other file. When done, run
   python code/reading_batches.py check --stem all --batch 137
   and fix every PROBLEM it reports.
   ```
3. When the check prints `OK`, note the **credits used** (Kiro shows them after the task) in the team sheet, then share the result:

   ```
   git add data/reading/results/all/batch_0137.*
   git commit -m "AI reading batch 0137 (Kiro, Sonnet 5.5)"
   git pull --rebase && git push
   ```
4. Start a **new chat** for the next batch (a long chat makes every request bigger and more expensive).

## 3. Who reads which batches

Once the new batches exist, batch numbers are split by the last digit of the number, so nobody overlaps:

| Person | Batches ending in |
|---|---|
| Susanna | 0, 6 |
| Léna | 1, 7 |
| Léo-Paul | 2, 8 |
| Victor | 3, 9 |
| Cristian | 4 |
| Esteban | 5 |

If you run out of credits, say so in the group chat: someone else takes your remaining numbers.

## 4. Cost estimate (to be confirmed by the first test batch)

Sources: Kiro pricing page (credits per plan, $0.04 per extra credit) and published measurements of Kiro's per-model rates (Sonnet 5.5 = 1.3× the Auto rate; Haiku 5.5 = 0.06× up to 100K tokens per request, 0.3× above). Kiro does not publish credits per token, so these are orders of magnitude.

| | Value |
|---|---|
| One batch | 40 papers, about 110 KB of passages (~30K tokens) + skill (~3K tokens); the agent reads, writes and checks in several turns |
| Papers still to read once all slices are in | about 30,000 (≈ 750 batches of 40) |
| Estimated credits per batch, Claude Sonnet 5.5 | about 3 to 8 |
| Estimated total, Sonnet 5.5 | about 2,300 to 6,000 credits (team: about 2,000 credits per person) |
| Fallback, Claude Haiku 5.5 with batches of 20 papers (stays under 100K tokens) | well under 1 credit per batch, a few hundred credits in total; agreed with Opus on 78/80 papers in our model test vs 79/80 for Sonnet (`data/reading/results/model_test/README.md`) |

**First step:** one person reads one batch, writes down the credits used, and we recompute the total before splitting the work.

## Why the results stay comparable

- Same instruction file for every reader (Claude, Kiro or API): `skills/aws-paper-reader/SKILL.md` (method `g02-0.4`), copied in `.kiro/skills/`.
- The check script refuses results whose evidence sentence is not verbatim or whose passage is not the paper's own.
- `batch_NNNN.meta.json` records the model, date and reader of each batch; the inventory keeps them per paper.
- The human gold set measures the precision and recall of the AI reading, whichever tool ran it.
