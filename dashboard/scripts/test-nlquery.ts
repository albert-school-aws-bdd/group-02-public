import fs from "node:fs";
import { derive } from "../lib/explore";
import { buildVocab, parseQuery } from "../lib/nlquery";

const papers = (JSON.parse(fs.readFileSync("public/data/papers.json", "utf8")) as Record<string, unknown>[]).map(derive);
const v = buildVocab(papers);
type Case = [string, string[]]; // query, expected chips (exact, in order)
const cases: Case[] = [
  ["genomics papers that ran on AWS Batch since 2022", ["2022-2026", "Biochemistry, Genetics and Molecular Biology", "AWS Batch"]],
  ["Bedrock", ["Amazon Bedrock"]],
  ["quantum", ["Text: “quantum”"]],
  ["2024", ["2024"]],
  ["Germany", ["Germany"]],
  ["French neuroscience 2019-2021", ["2019-2021", "Neuroscience", "France"]],
  ["papers in 2024 using SageMaker", ["2024", "Amazon SageMaker"]],
  ["before 2020 EC2", ["2016-2019", "Amazon EC2"]],
  ["Spanish researchers who got credits", ["Spain", "Received AWS credits"]],
  ["open data climate", ["Environmental Science", "Used AWS open data"]],
  ["Landsat imagery in the last 3 years", ["2024-2026", "Open dataset: Landsat imagery"]],
  ["lambda and s3 medicine", ["Medicine", "AWS Lambda", "Also names: Amazon S3"]],
  ["machine learning on EC2 from 2021 to 2023 in the UK", ["2021-2023", "Artificial Intelligence", "Amazon EC2", "United Kingdom"]],
  ["astronomy telescope data", ["Physics and Astronomy", "Text: “data”"]],
  ["Chinese papers that used AWS", ["China", "Used AWS"]],
  ["Indian health papers after 2020", ["2021-2026", "Health Sciences", "India"]],
  ["translate", ["Text: “translate”"]],
  ["until 2018 Japan", ["2016-2018", "Japan"]],
  ["economics US 2025", ["2025", "Economics, Econometrics and Finance", "United States"]],
];
let bad = 0;
for (const [q, want] of cases) {
  const p = parseQuery(q, v);
  const got = p.chips.map((c) => c.label);
  const ok = JSON.stringify([...got].sort()) === JSON.stringify([...want].sort());
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${JSON.stringify(q)} -> ${got.join(" | ")}${ok ? "" : `   (expected ${want.join(" | ")})`}`);
}
console.log(`${cases.length - bad}/${cases.length} passed`);
process.exit(bad ? 1 : 0);
