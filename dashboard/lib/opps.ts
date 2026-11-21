// Shape of dashboard/public/data/opportunities.json (code/opportunities.py).
export type Period = { confirmed: number; works: number; rate: number | null };
export type FieldRow = { field: string; early_confirmed: number; early_works: number; early_coverage: number; early_rate: number | null; recent_confirmed: number; recent_works: number; recent_coverage: number; recent_rate: number; growth: number | null; headroom_per_year: number };
export type CountryRow = { country: string; code: string; early_confirmed: number; early_works: number; early_rate: number | null; recent_confirmed: number; recent_works: number; recent_rate: number; growth: number | null };
export type Opps = {
  generated: string;
  periods: { early: [number, number]; recent: [number, number] };
  openalex_totals_date: string;
  confirmed: number;
  fields: { overall_rate: number; rows: FieldRow[] };
  countries: { rows: CountryRow[]; note: string };
  institutions: {
    top: { name: string; papers: number; country: string; type: string }[];
    rising: { name: string; before: number; after: number; gain: number }[];
    n_institutions: number;
    newcomers_2025_2026: number;
    companies: { name: string; papers: number }[];
    by_type: Record<string, number>;
    amazon_authored: number;
    share_top25: number;
  };
  credits: {
    papers: number;
    by_year: { y: number; credits: number; confirmed: number }[];
    also_use_same_paper: number;
    followed_by_use: { eligible: number; followed: number; share: number | null; median_lag_years: number | null; baseline_share: number | null; credits_only_share: number | null };
    credits_only: number;
    by_field: { field: string; confirmed: number; credits: number; share: number }[];
    by_country: { country: string; credits: number; confirmed: number; share: number }[];
  };
  research_award: { papers: number; with_aws_use: number; share: number | null; by_year: { y: number; papers: number; use: number }[] };
  competitors: { by_year: { y: number; share: number; azure: number; gcp: number; n: number }[]; providers: Record<string, number>; by_field: { field: string; n: number; share: number }[] };
  adoption_median_lag: number | null;
  adoption: { service: string; launch: number; first: number; steady: number | null; lag: number | null; papers: number; first3: number; by_year: { y: number; n: number }[] }[];
  open_data: { papers: number; named_datasets: number; unnamed: number; top: { name: string; papers: number; early: number; recent: number; fields: string[] }[]; by_year: { y: number; n: number }[] };
  genai: { papers: number; by_year: { y: number; n: number }[]; models: Record<string, number>; fields: Record<string, number>; countries: Record<string, number>; sagemaker_by_year: { y: number; n: number }[] };
  prospects: {
    mention_only: number;
    reasons: { future: number; compare: number; list: number; platform: number; award: number; cited: number };
    by_year: { y: number; future: number; compare: number; list: number; platform: number; award: number; cited: number }[];
    future_by_field: Record<string, number>;
    leads_union: number;
    compute_limit: number;
    compute_limit_not_aws: number;
    hpc_not_aws: number;
    unnamed_service: number;
  };
};
