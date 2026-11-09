import { analyse, findDoi } from "../lib/awsrules";
const body = "Methods\nAll analyses were run on Amazon Web Services (AWS) EC2 instances. We used c5.18xlarge machines and stored the data in an S3 bucket.\n".repeat(1);
const filler = "Lorem ipsum dolor sit amet. ".repeat(400);
const refs = "\nReferences\n[1] Smith J. et al. (2019) Cloud things. doi:10.1000/xyz. AWS Lambda paper, vol. 3, pp. 4.\n[2] Doe A. et al. (2020) Another work on Amazon EC2. doi.org/10.1000/abc\n";
const a = analyse(filler + body + filler + refs);
console.log(JSON.stringify({ n: a.passages.length, sections: a.passages.map((p) => p.section), verdict: a.verdict, marks: a.passages[0]?.marks.map(([s, e]) => a.passages[0].text.slice(s, e)) }, null, 1));
console.log(findDoi("see https://doi.org/10.1109/MCOM.2016.7378432)."));
console.log(analyse("The weather station AWS A5 was welding. nothing else.").verdict);
console.log(analyse("no cloud here").verdict.state);
