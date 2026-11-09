# AWS research dashboard

Next.js (App Router) + TypeScript site for the Albert School x AWS datathon, Group 2.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

- Data comes from `python code/export_dashboard.py`, which writes `public/data/papers.json`, `funnel.json` and `meta.json`. The site never calls Python; a new push is a new build.
- Deploy on Vercel with the root directory set to `dashboard`.
- `SPEC.md` is the single source of truth for every build pass.

## Deploy (live site: https://aws-research-footprint.vercel.app)
The GitHub repository is private and owned by an organisation, which Vercel's free plan cannot auto-deploy. Deploy from a computer instead (Vercel project `aws-albert-school/aws-research-footprint`):

```
cd group-02 && git pull && cd dashboard && npx vercel --prod
```
