"use client";

import Link from "next/link";
import { useRef } from "react";
import type { Opps } from "@/lib/opps";
import { fmt } from "@/lib/explore";
import { useLang, useT } from "@/lib/i18n/react";
import { frenchTypo, localeOf, type Lang } from "@/lib/i18n";
import { DownloadControl } from "../explore/ui";

type Txt = Record<Lang, string>;

/* ----------------------------------------------------------------- small building blocks */

function useL() {
  const { lang } = useLang();
  let dn: Intl.DisplayNames | null = null;
  try {
    dn = new Intl.DisplayNames([localeOf(lang)], { type: "region" });
  } catch {
    dn = null;
  }
  const cn = (code: string, fallback: string) => (lang === "en" ? fallback : dn?.of(code) || fallback);
  const nf = new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: 1 });
  const L = (v: Txt) => (lang === "fr" ? frenchTypo(v.fr) : v[lang]);
  const n1 = (x: number | null | undefined) => (x == null ? "–" : nf.format(x));
  const P = (x: number | null | undefined) => (lang === "en" || lang === "it" ? `${n1(x)}%` : `${n1(x)}\u00a0%`);
  return { lang, L, n1, P, cn };
}

function Card({ id, kicker, title, take, children }: { id: string; kicker: string; title: string; take: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="op-sec" aria-labelledby={`${id}-t`}>
      <p className="op-kick">{kicker}</p>
      <h2 id={`${id}-t`} className="op-h">{title}</h2>
      <p className="op-take">{take}</p>
      {children}
    </section>
  );
}

function Chart({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="op-chart">
      <div className="blk-head">
        <h3 className="blk-t">{title}</h3>
        <DownloadControl target={ref} title={title} />
      </div>
      <div ref={ref} className="cframe-in">
        {note ? <p className="blk-note">{note}</p> : null}
        {children}
      </div>
    </div>
  );
}

type Row = { label: string; v: number; ghost?: number | null; right: string; tip?: string; hi?: boolean; href?: string };

/** Horizontal bars; `ghost` draws the earlier value as a thin grey bar under the current one. */
function Bars({ rows, max }: { rows: Row[]; max?: number }) {
  const m = max ?? Math.max(1e-9, ...rows.map((r) => Math.max(r.v, r.ghost ?? 0)));
  return (
    <ul className="op-bars">
      {rows.map((r, i) => {
        const inner = (
          <>
            <span className="op-bl" title={r.label}>{r.label}</span>
            <span className="op-bt">
              <span className={`op-bf draw-x${r.hi ? " is-hi" : ""}`} style={{ width: `${Math.min(1, r.v / m) * 100}%`, ["--d" as string]: `${i * 35}ms` }} />
              {r.v > m ? <span className="op-off" aria-hidden="true">›</span> : null}
              {r.ghost != null ? <span className="op-bg" style={{ width: `${Math.min(1, r.ghost / m) * 100}%` }} /> : null}
            </span>
            <span className="op-bn">{r.right}</span>
          </>
        );
        return (
          <li key={r.label} data-tip={r.tip}>
            {r.href ? <Link className="op-br" href={r.href}>{inner}</Link> : <div className="op-br">{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Columns per year; `b` is drawn inside `a` (e.g. papers that also use AWS). */
function Cols({ rows, partial }: { rows: { y: number; a: number; b?: number; tip: string }[]; partial?: number }) {
  const m = Math.max(1, ...rows.map((r) => r.a));
  return (
    <div className="op-cols" role="img" aria-label={rows.map((r) => r.tip).join("; ")}>
      {rows.map((r, i) => (
        <div key={r.y} className={`op-col${r.y === partial ? " is-part" : ""}`} data-tip={r.tip}>
          <span className="op-cv">{fmt(r.a)}</span>
          <span className="op-ct">
            <span className="op-ca draw-y" style={{ height: `${(r.a / m) * 100}%`, ["--d" as string]: `${i * 40}ms` }}>
              {r.b != null ? <span className="op-cb" style={{ height: `${r.a ? (r.b / r.a) * 100 : 0}%` }} /> : null}
            </span>
          </span>
          <span className="op-cy">{r.y}</span>
        </div>
      ))}
    </div>
  );
}

function Key({ items }: { items: { cls: string; label: string }[] }) {
  return (
    <ul className="op-key">
      {items.map((i) => (
        <li key={i.cls}><span className={`op-sw ${i.cls}`} aria-hidden="true" />{i.label}</li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------------- the page */

export function OpportunitiesScreen({ o }: { o: Opps | null }) {
  const t = useT();
  const { L, n1, P, cn } = useL();
  if (!o) return <p className="empty">{L({ en: "The opportunity analyses are not available yet.", fr: "Les analyses d’opportunités ne sont pas encore disponibles.", es: "Los análisis de oportunidades aún no están disponibles.", it: "Le analisi delle opportunità non sono ancora disponibili." })}</p>;

  const [e0, e1] = o.periods.early;
  const [r0, r1] = o.periods.recent;
  const EP = `${e0}-${e1}`;
  const RP = `${r0}-${r1}`;
  const last = Math.max(...o.credits.by_year.map((r) => r.y));
  const f = o.fields.rows;
  const cs = f.find((r) => r.field === "Computer Science");
  const med = f.find((r) => r.field === "Medicine");
  const soc = f.find((r) => r.field === "Social Sciences");
  const headroom = [...f].filter((r) => r.headroom_per_year > 0).sort((a, b) => b.headroom_per_year - a.headroom_per_year);
  const fastest = [...f].filter((r) => r.growth && r.recent_confirmed >= 20).sort((a, b) => (b.growth ?? 0) - (a.growth ?? 0));
  const cty = o.countries.rows;
  const bigLow = [...cty].sort((a, b) => b.recent_works - a.recent_works).slice(0, 15);
  const ctyFast = [...cty].filter((r) => r.recent_confirmed >= 40 && r.growth).sort((a, b) => (b.growth ?? 0) - (a.growth ?? 0)).slice(0, 10);
  const ara = o.research_award;
  const cr = o.credits;
  const g = o.genai;
  const gLast = g.by_year.find((r) => r.y === last - 1);
  const gPrev = g.by_year.find((r) => r.y === last - 2);
  const sLast = g.sagemaker_by_year.find((r) => r.y === last);
  const gNow = g.by_year.find((r) => r.y === last);
  const claude = g.models["Anthropic Claude"] ?? 0;
  const modelsNamed = Object.values(g.models).reduce((a, b) => a + b, 0);
  const pr = o.prospects;
  const fut = pr.by_year;
  const futFirst = fut.find((r) => r.y === e0)?.future ?? 0;
  const futLast = fut.find((r) => r.y === r1)?.future ?? 0;
  const comp = o.competitors;
  const compLast = comp.by_year.find((r) => r.y === r1);
  const compFirst = comp.by_year.find((r) => r.y === e0);
  const od = o.open_data;
  const ad = o.adoption;
  const inst = o.institutions;
  const paperW = L({ en: "papers", fr: "articles", es: "artículos", it: "articoli" });
  const per10k = L({ en: "per 10,000 works", fr: "pour 10 000 travaux", es: "por cada 10 000 trabajos", it: "ogni 10 000 lavori" });

  const fb = cr.followed_by_use;
  const recs: { n: string; head: string; body: string; act: string; href: string }[] = [
    {
      n: `${n1(med?.recent_rate)} ${L({ en: "vs", fr: "contre", es: "frente a", it: "contro" })} ${n1(cs?.recent_rate)}`,
      head: L({ en: "Go after medicine and the social sciences", fr: "Cibler la médecine et les sciences sociales", es: "Ir a por la medicina y las ciencias sociales", it: "Puntare su medicina e scienze sociali" }),
      body: L({
        en: `Medicine publishes ${fmt(med?.recent_works ?? 0)} works in ${RP} but only ${n1(med?.recent_rate)} confirmed AWS papers ${per10k}, against ${n1(cs?.recent_rate)} in computer science and an all-field average of ${n1(o.fields.overall_rate)}. Its rate grew ×${n1(med?.growth)} compared with ${EP}, from a low base; the social sciences follow the same pattern.`,
        fr: `La médecine publie ${fmt(med?.recent_works ?? 0)} travaux en ${RP} mais seulement ${n1(med?.recent_rate)} articles AWS confirmés ${per10k}, contre ${n1(cs?.recent_rate)} en informatique et ${n1(o.fields.overall_rate)} en moyenne tous domaines confondus. Son taux a été multiplié par ${n1(med?.growth)} par rapport à ${EP}, en partant de très bas ; les sciences sociales suivent la même tendance.`,
        es: `La medicina publica ${fmt(med?.recent_works ?? 0)} trabajos en ${RP} pero solo ${n1(med?.recent_rate)} artículos de AWS confirmados ${per10k}, frente a ${n1(cs?.recent_rate)} en informática y una media de ${n1(o.fields.overall_rate)} en todos los campos. Su tasa se multiplicó por ${n1(med?.growth)} respecto a ${EP}, partiendo de muy abajo; las ciencias sociales siguen la misma tendencia.`,
        it: `La medicina pubblica ${fmt(med?.recent_works ?? 0)} lavori nel ${RP} ma solo ${n1(med?.recent_rate)} articoli AWS confermati ${per10k}, contro ${n1(cs?.recent_rate)} in informatica e una media di ${n1(o.fields.overall_rate)} su tutti i campi. Il suo tasso è cresciuto di ${n1(med?.growth)} volte rispetto al ${EP}, partendo da molto in basso; le scienze sociali seguono la stessa tendenza.`,
      }),
      act: L({ en: "Templates ready for medical research (compliant storage, imaging and genomics pipelines, Bedrock for clinical text) and credits earmarked for medicine and the social sciences.", fr: "Des modèles prêts pour la recherche médicale (stockage conforme, pipelines d’imagerie et de génomique, Bedrock pour les textes cliniques) et des crédits réservés à la médecine et aux sciences sociales.", es: "Plantillas listas para la investigación médica (almacenamiento conforme, pipelines de imagen y genómica, Bedrock para textos clínicos) y créditos reservados a la medicina y las ciencias sociales.", it: "Modelli pronti per la ricerca medica (archiviazione conforme, pipeline di imaging e genomica, Bedrock per testi clinici) e crediti riservati a medicina e scienze sociali." }),
      href: "#fields",
    },
    {
      n: `${P(ara.share)}`,
      head: L({ en: "Turn Amazon Research Awards into AWS use", fr: "Transformer les Amazon Research Awards en usage d’AWS", es: "Convertir los Amazon Research Awards en uso de AWS", it: "Trasformare gli Amazon Research Awards in uso di AWS" }),
      body: L({
        en: `${fmt(ara.papers)} papers thank an Amazon Research Award; only ${fmt(ara.with_aws_use)} (${P(ara.share)}) describe any use of AWS. Amazon already funds these teams, but in their papers the award does not show up as AWS use.`,
        fr: `${fmt(ara.papers)} articles remercient un Amazon Research Award ; seuls ${fmt(ara.with_aws_use)} (${P(ara.share)}) décrivent un usage d’AWS. Amazon finance déjà ces équipes, mais dans leurs articles, l’award ne se traduit pas en usage d’AWS.`,
        es: `${fmt(ara.papers)} artículos agradecen un Amazon Research Award; solo ${fmt(ara.with_aws_use)} (${P(ara.share)}) describen algún uso de AWS. Amazon ya financia a estos equipos, pero en sus artículos el award no se traduce en uso de AWS.`,
        it: `${fmt(ara.papers)} articoli ringraziano un Amazon Research Award; solo ${fmt(ara.with_aws_use)} (${P(ara.share)}) descrivono un uso di AWS. Amazon finanzia già questi gruppi, ma nei loro articoli l’award non si traduce in uso di AWS.`,
      }),
      act: L({ en: "Attach AWS credits and a named solutions architect to every award, and track the papers that follow with this pipeline.", fr: "Associer des crédits AWS et un architecte solutions attitré à chaque award, et suivre les articles qui en découlent avec ce pipeline.", es: "Asociar créditos de AWS y un arquitecto de soluciones asignado a cada award, y seguir los artículos resultantes con este pipeline.", it: "Associare crediti AWS e un solutions architect dedicato a ogni award, e seguire gli articoli che ne derivano con questa pipeline." }),
      href: "#award",
    },
    {
      n: `${fmt(cr.credits_only)}`,
      head: L({ en: "Credits without onboarding leave no trace", fr: "Des crédits sans accompagnement ne laissent pas de trace", es: "Créditos sin acompañamiento no dejan huella", it: "Crediti senza affiancamento non lasciano traccia" }),
      body: L({
        en: `Of ${fmt(cr.papers)} papers that thank AWS for credits, ${fmt(cr.credits_only)} (${P(cr.papers ? (100 * cr.credits_only) / cr.papers : null)}) never describe what was run on AWS. Their authors publish a later AWS paper no more often than other AWS users (${P(fb.credits_only_share)} vs ${P(fb.baseline_share)}): the credits alone do not create lasting use.`,
        fr: `Sur ${fmt(cr.papers)} articles qui remercient AWS pour des crédits, ${fmt(cr.credits_only)} (${P(cr.papers ? (100 * cr.credits_only) / cr.papers : null)}) ne décrivent jamais ce qui a tourné sur AWS. Leurs auteurs ne publient pas plus souvent un article AWS par la suite que les autres utilisateurs d’AWS (${P(fb.credits_only_share)} contre ${P(fb.baseline_share)}) : les crédits seuls ne créent pas d’usage durable.`,
        es: `De ${fmt(cr.papers)} artículos que agradecen créditos de AWS, ${fmt(cr.credits_only)} (${P(cr.papers ? (100 * cr.credits_only) / cr.papers : null)}) nunca describen qué se ejecutó en AWS. Sus autores no publican después un artículo con AWS más a menudo que otros usuarios de AWS (${P(fb.credits_only_share)} frente a ${P(fb.baseline_share)}): los créditos por sí solos no crean un uso duradero.`,
        it: `Su ${fmt(cr.papers)} articoli che ringraziano AWS per i crediti, ${fmt(cr.credits_only)} (${P(cr.papers ? (100 * cr.credits_only) / cr.papers : null)}) non descrivono mai cosa è stato eseguito su AWS. I loro autori non pubblicano in seguito un articolo AWS più spesso degli altri utenti AWS (${P(fb.credits_only_share)} contro ${P(fb.baseline_share)}): i crediti da soli non creano un uso duraturo.`,
      }),
      act: L({ en: "Pair every credits grant with onboarding in month 1, a check-in in month 12 and a standard acknowledgement sentence that names the services; this pipeline can flag recipients with no AWS paper yet.", fr: "Associer chaque attribution de crédits à un accompagnement au premier mois, à un point d’étape au douzième et à une phrase de remerciement type qui nomme les services ; ce pipeline peut signaler les bénéficiaires sans article AWS.", es: "Acompañar cada concesión de créditos con una puesta en marcha el primer mes, un seguimiento el duodécimo y una frase de agradecimiento tipo que nombre los servicios; este pipeline puede señalar a los beneficiarios sin artículo con AWS.", it: "Abbinare ogni assegnazione di crediti a un affiancamento al primo mese, a un controllo al dodicesimo e a una frase di ringraziamento tipo che nomini i servizi; questa pipeline può segnalare i beneficiari senza articoli AWS." }),
      href: "#credits",
    },
    {
      n: `${fmt(gPrev?.n ?? 0)} → ${fmt(gLast?.n ?? 0)}`,
      head: L({ en: "Make Bedrock the default for generative AI in research", fr: "Faire de Bedrock le réflexe de la recherche en IA générative", es: "Hacer de Bedrock la opción por defecto de la investigación en IA generativa", it: "Fare di Bedrock la scelta naturale della ricerca in IA generativa" }),
      body: L({
        en: `Papers using language models on AWS (Bedrock or Nova) went from ${fmt(gPrev?.n ?? 0)} in ${last - 2} to ${fmt(gLast?.n ?? 0)} in ${last - 1}, level with SageMaker (${fmt(g.sagemaker_by_year.find((r) => r.y === last - 1)?.n ?? 0)}), and ${fmt(gNow?.n ?? 0)} in ${last} so far, against ${fmt(sLast?.n ?? 0)} for SageMaker. ${fmt(g.fields["Computer Science"] ?? 0)} of the ${fmt(g.papers)} are in computer science: other fields have barely started.`,
        fr: `Les articles qui utilisent des modèles de langage sur AWS (Bedrock ou Nova) sont passés de ${fmt(gPrev?.n ?? 0)} en ${last - 2} à ${fmt(gLast?.n ?? 0)} en ${last - 1}, à égalité avec SageMaker (${fmt(g.sagemaker_by_year.find((r) => r.y === last - 1)?.n ?? 0)}), et déjà ${fmt(gNow?.n ?? 0)} en ${last}, contre ${fmt(sLast?.n ?? 0)} pour SageMaker. ${fmt(g.fields["Computer Science"] ?? 0)} des ${fmt(g.papers)} sont en informatique : les autres domaines commencent à peine.`,
        es: `Los artículos que usan modelos de lenguaje en AWS (Bedrock o Nova) pasaron de ${fmt(gPrev?.n ?? 0)} en ${last - 2} a ${fmt(gLast?.n ?? 0)} en ${last - 1}, a la par de SageMaker (${fmt(g.sagemaker_by_year.find((r) => r.y === last - 1)?.n ?? 0)}), y ya ${fmt(gNow?.n ?? 0)} en ${last}, frente a ${fmt(sLast?.n ?? 0)} de SageMaker. ${fmt(g.fields["Computer Science"] ?? 0)} de los ${fmt(g.papers)} son de informática: los demás campos apenas empiezan.`,
        it: `Gli articoli che usano modelli linguistici su AWS (Bedrock o Nova) sono passati da ${fmt(gPrev?.n ?? 0)} nel ${last - 2} a ${fmt(gLast?.n ?? 0)} nel ${last - 1}, alla pari con SageMaker (${fmt(g.sagemaker_by_year.find((r) => r.y === last - 1)?.n ?? 0)}), e già ${fmt(gNow?.n ?? 0)} nel ${last}, contro ${fmt(sLast?.n ?? 0)} per SageMaker. ${fmt(g.fields["Computer Science"] ?? 0)} dei ${fmt(g.papers)} sono in informatica: gli altri campi hanno appena iniziato.`,
      }),
      act: L({ en: "Bedrock research credits with ready-made notebooks for text, survey and clinical-note analysis, aimed at the social sciences, health and business schools.", fr: "Des crédits de recherche Bedrock avec des notebooks prêts à l’emploi pour l’analyse de textes, d’enquêtes et de notes cliniques, destinés aux sciences sociales, à la santé et aux écoles de commerce.", es: "Créditos de investigación para Bedrock con notebooks listos para analizar textos, encuestas y notas clínicas, dirigidos a las ciencias sociales, la salud y las escuelas de negocios.", it: "Crediti di ricerca Bedrock con notebook pronti per l’analisi di testi, sondaggi e note cliniche, rivolti a scienze sociali, sanità e business school." }),
      href: "#genai",
    },
    {
      n: fmt(pr.leads_union),
      head: L({ en: "A ready-to-use list of leads", fr: "Une liste de pistes prête à l’emploi", es: "Una lista de pistas lista para usar", it: "Un elenco di contatti pronto all’uso" }),
      body: L({
        en: `${fmt(pr.leads_union)} papers that do not use AWS either name it as future work (${fmt(pr.reasons.future)}; ${futFirst} in ${e0}, ${futLast} in ${r1}) or report a computing limit (keyword signal). Each one comes with its authors, institution and link.`,
        fr: `${fmt(pr.leads_union)} articles qui n’utilisent pas AWS le citent comme perspective de travaux futurs (${fmt(pr.reasons.future)} ; ${futFirst} en ${e0}, ${futLast} en ${r1}) ou signalent une limite de calcul (signal par mots-clés). Chacun est fourni avec ses auteurs, son institution et son lien.`,
        es: `${fmt(pr.leads_union)} artículos que no usan AWS lo citan como trabajo futuro (${fmt(pr.reasons.future)}; ${futFirst} en ${e0}, ${futLast} en ${r1}) o señalan un límite de cálculo (señal por palabras clave). Cada uno viene con sus autores, su institución y su enlace.`,
        it: `${fmt(pr.leads_union)} articoli che non usano AWS lo citano come lavoro futuro (${fmt(pr.reasons.future)}; ${futFirst} nel ${e0}, ${futLast} nel ${r1}) o segnalano un limite di calcolo (segnale da parole chiave). Ognuno è fornito con autori, istituzione e link.`,
      }),
      act: L({ en: "Hand this list to the research account teams and to the credits programme every quarter (theme alerts on the Manage page).", fr: "Transmettre cette liste chaque trimestre aux équipes commerciales chargées de la recherche et au programme de crédits (alertes par thème dans l’onglet Gestion).", es: "Entregar esta lista cada trimestre a los equipos comerciales de investigación y al programa de créditos (alertas por tema en la pestaña Gestión).", it: "Consegnare questo elenco ogni trimestre ai team commerciali per la ricerca e al programma di crediti (avvisi per tema nella scheda Gestione)." }),
      href: "#prospects",
    },
  ];

  const nav = [
    ["#recs", L({ en: "Recommendations", fr: "Recommandations", es: "Recomendaciones", it: "Raccomandazioni" })],
    ["#fields", L({ en: "Fields", fr: "Domaines", es: "Campos", it: "Campi" })],
    ["#countries", L({ en: "Countries", fr: "Pays", es: "Países", it: "Paesi" })],
    ["#institutions", L({ en: "Institutions", fr: "Institutions", es: "Instituciones", it: "Istituzioni" })],
    ["#credits", L({ en: "Credits", fr: "Crédits", es: "Créditos", it: "Crediti" })],
    ["#award", L({ en: "Research Award", fr: "Research Award", es: "Research Award", it: "Research Award" })],
    ["#genai", L({ en: "Generative AI", fr: "IA générative", es: "IA generativa", it: "IA generativa" })],
    ["#adoption", L({ en: "New services", fr: "Nouveaux services", es: "Servicios nuevos", it: "Nuovi servizi" })],
    ["#competitors", L({ en: "Other clouds", fr: "Autres clouds", es: "Otras nubes", it: "Altri cloud" })],
    ["#opendata", L({ en: "Open data", fr: "Données ouvertes", es: "Datos abiertos", it: "Dati aperti" })],
    ["#prospects", L({ en: "Prospects", fr: "Prospects", es: "Prospectos", it: "Potenziali utenti" })],
  ];

  return (
    <div className="op">
      <p className="chk-lede">
        {L({
          en: `Where research use of AWS is low, growing or one step from converting, measured on ${fmt(o.confirmed)} confirmed papers and compared with everything OpenAlex lists as published. Every figure is built from counts of papers; the method notes are at the bottom.`,
          fr: `Là où l’usage d’AWS dans la recherche est faible, en croissance ou à un pas de se concrétiser, mesuré sur ${fmt(o.confirmed)} articles confirmés et comparé à tout ce qu’OpenAlex recense comme publié. Chaque chiffre est construit à partir de nombres d’articles ; les notes de méthode sont en bas de page.`,
          es: `Dónde el uso de AWS en la investigación es bajo, crece o está a un paso de concretarse, medido sobre ${fmt(o.confirmed)} artículos confirmados y comparado con todo lo que OpenAlex registra como publicado. Cada cifra se construye a partir de números de artículos; las notas de método están al final.`,
          it: `Dove l’uso di AWS nella ricerca è basso, in crescita o a un passo dal concretizzarsi, misurato su ${fmt(o.confirmed)} articoli confermati e confrontato con tutto ciò che OpenAlex registra come pubblicato. Ogni cifra è costruita a partire da numeri di articoli; le note di metodo sono in fondo.`,
        })}
      </p>

      <nav className="op-nav" aria-label={L({ en: "Sections", fr: "Sections", es: "Secciones", it: "Sezioni" })}>
        {nav.map(([h, l]) => <a key={h} href={h} className="op-chip">{l}</a>)}
      </nav>

      <dl className="tiles op-tiles">
        <div className="tile">
          <dt>{L({ en: "Medicine vs computer science", fr: "Médecine et informatique", es: "Medicina e informática", it: "Medicina e informatica" })}</dt>
          <dd>{n1(med?.recent_rate)} / {n1(cs?.recent_rate)}</dd>
          <p>{L({ en: `confirmed AWS papers per 10,000 works, ${RP}`, fr: `articles AWS confirmés pour 10 000 travaux, ${RP}`, es: `artículos de AWS confirmados por cada 10 000 trabajos, ${RP}`, it: `articoli AWS confermati ogni 10 000 lavori, ${RP}` })}</p>
        </div>
        <div className="tile">
          <dt>{L({ en: "Research Award papers using AWS", fr: "Articles Research Award qui utilisent AWS", es: "Artículos Research Award que usan AWS", it: "Articoli Research Award che usano AWS" })}</dt>
          <dd>{P(ara.share)}</dd>
          <p>{L({ en: `${fmt(ara.with_aws_use)} of ${fmt(ara.papers)} papers`, fr: `${fmt(ara.with_aws_use)} sur ${fmt(ara.papers)} articles`, es: `${fmt(ara.with_aws_use)} de ${fmt(ara.papers)} artículos`, it: `${fmt(ara.with_aws_use)} su ${fmt(ara.papers)} articoli` })}</p>
        </div>
        <div className="tile">
          <dt>{L({ en: "Credits papers that describe no use", fr: "Articles avec crédits sans usage décrit", es: "Artículos con créditos sin uso descrito", it: "Articoli con crediti senza uso descritto" })}</dt>
          <dd>{P(cr.papers ? (100 * cr.credits_only) / cr.papers : null)}</dd>
          <p>{L({ en: `${fmt(cr.credits_only)} of ${fmt(cr.papers)} papers that thank AWS for credits`, fr: `${fmt(cr.credits_only)} sur ${fmt(cr.papers)} articles qui remercient AWS pour des crédits`, es: `${fmt(cr.credits_only)} de ${fmt(cr.papers)} artículos que agradecen créditos de AWS`, it: `${fmt(cr.credits_only)} su ${fmt(cr.papers)} articoli che ringraziano AWS per i crediti` })}</p>
        </div>
        <div className="tile">
          <dt>{L({ en: "Generative AI papers on AWS", fr: "Articles d’IA générative sur AWS", es: "Artículos de IA generativa en AWS", it: "Articoli di IA generativa su AWS" })}</dt>
          <dd>{fmt(gPrev?.n ?? 0)} → {fmt(gLast?.n ?? 0)}</dd>
          <p>{L({ en: `${last - 2} → ${last - 1}; ${fmt(gNow?.n ?? 0)} in ${last} so far`, fr: `${last - 2} → ${last - 1} ; déjà ${fmt(gNow?.n ?? 0)} en ${last}`, es: `${last - 2} → ${last - 1}; ya ${fmt(gNow?.n ?? 0)} en ${last}`, it: `${last - 2} → ${last - 1}; già ${fmt(gNow?.n ?? 0)} nel ${last}` })}</p>
        </div>
      </dl>

      <section id="recs" className="op-sec" aria-labelledby="recs-t">
        <p className="op-kick">{L({ en: "For AWS", fr: "Pour AWS", es: "Para AWS", it: "Per AWS" })}</p>
        <h2 id="recs-t" className="op-h">{L({ en: "Five recommendations, each with its number", fr: "Cinq recommandations, chacune avec son chiffre", es: "Cinco recomendaciones, cada una con su cifra", it: "Cinque raccomandazioni, ciascuna con il suo numero" })}</h2>
        <ol className="op-recs">
          {recs.map((r, i) => (
            <li key={r.href} className="op-rec">
              <span className="op-rec-i">{String(i + 1).padStart(2, "0")}</span>
              <span className="op-rec-n">{r.n}</span>
              <h3 className="op-rec-h">{r.head}</h3>
              <p className="op-rec-b">{r.body}</p>
              <p className="op-rec-a"><b>{L({ en: "Action", fr: "Action", es: "Acción", it: "Azione" })}</b> {r.act}</p>
              <a className="op-rec-l" href={r.href}>{L({ en: "See the data", fr: "Voir les données", es: "Ver los datos", it: "Vedi i dati" })} <span aria-hidden="true">↓</span></a>
            </li>
          ))}
        </ol>
      </section>

      {/* 1. fields */}
      <Card id="fields" kicker="01" title={L({ en: "Fields: how much of the research uses AWS", fr: "Domaines : quelle part de la recherche utilise AWS", es: "Campos: qué parte de la investigación usa AWS", it: "Campi: quanta ricerca usa AWS" })}
        take={L({
          en: `Confirmed AWS papers per 10,000 works published in each field (OpenAlex), corrected for the share of open texts we could read. Computer science leads by far (${n1(cs?.recent_rate)}). Medicine (${n1(med?.recent_rate)}) and the social sciences (${n1(soc?.recent_rate)}), the two largest fields after engineering, sit below the all-field average of ${n1(o.fields.overall_rate)}; their rates grew ×${n1(med?.growth)} and ×${n1(soc?.growth)} compared with ${EP}.`,
          fr: `Articles AWS confirmés pour 10 000 travaux publiés dans chaque domaine (OpenAlex), corrigés de la part de textes ouverts que nous avons pu lire. L’informatique est loin devant (${n1(cs?.recent_rate)}). La médecine (${n1(med?.recent_rate)}) et les sciences sociales (${n1(soc?.recent_rate)}), les deux plus grands domaines après l’ingénierie, restent en dessous de la moyenne tous domaines confondus (${n1(o.fields.overall_rate)}) ; leurs taux ont été multipliés par ${n1(med?.growth)} et ${n1(soc?.growth)} par rapport à ${EP}.`,
          es: `Artículos de AWS confirmados por cada 10 000 trabajos publicados en cada campo (OpenAlex), corregidos por la parte de textos abiertos que pudimos leer. La informática va muy por delante (${n1(cs?.recent_rate)}). La medicina (${n1(med?.recent_rate)}) y las ciencias sociales (${n1(soc?.recent_rate)}), los dos campos más grandes después de la ingeniería, quedan por debajo de la media de todos los campos (${n1(o.fields.overall_rate)}); sus tasas se multiplicaron por ${n1(med?.growth)} y ${n1(soc?.growth)} respecto a ${EP}.`,
          it: `Articoli AWS confermati ogni 10 000 lavori pubblicati in ciascun campo (OpenAlex), corretti per la quota di testi aperti che abbiamo potuto leggere. L’informatica è di gran lunga in testa (${n1(cs?.recent_rate)}). Medicina (${n1(med?.recent_rate)}) e scienze sociali (${n1(soc?.recent_rate)}), i due campi più grandi dopo l’ingegneria, restano al di sotto della media di tutti i campi (${n1(o.fields.overall_rate)}); i loro tassi sono cresciuti di ${n1(med?.growth)} e ${n1(soc?.growth)} volte rispetto al ${EP}.`,
        })}>
        <div className="two">
          <Chart note={L({ en: "Computer science runs off the scale (›) so that the other fields stay readable.", fr: "L’informatique dépasse l’échelle (›) pour que les autres domaines restent lisibles.", es: "La informática se sale de la escala (›) para que los demás campos sigan siendo legibles.", it: "L’informatica esce dalla scala (›) perché gli altri campi restino leggibili." })} title={L({ en: `AWS papers per 10,000 works, ${RP} (white) and ${EP} (grey)`, fr: `Articles AWS pour 10 000 travaux, ${RP} (blanc) et ${EP} (gris)`, es: `Artículos de AWS por cada 10 000 trabajos, ${RP} (blanco) y ${EP} (gris)`, it: `Articoli AWS ogni 10 000 lavori, ${RP} (bianco) e ${EP} (grigio)` })}>
            <Bars max={(f[1]?.recent_rate ?? 1) * 1.15} rows={f.map((r) => ({ label: t.d(r.field), v: r.recent_rate, ghost: r.early_rate, right: n1(r.recent_rate), tip: `${t.d(r.field)}: ${n1(r.recent_rate)} (${EP}: ${n1(r.early_rate)}), ${fmt(r.recent_works)} works`, href: `/papers?fl=${encodeURIComponent(r.field)}` }))} />
          </Chart>
          <div>
            <Chart title={L({ en: "Headroom: extra papers per year at the all-field average", fr: "Potentiel : articles en plus par an au niveau de la moyenne", es: "Margen: artículos adicionales al año al nivel de la media", it: "Margine: articoli in più all’anno al livello della media" })}
              note={L({ en: `If the field reached the average of all fields (${n1(o.fields.overall_rate)} per 10,000 works) with its ${RP} publication volume.`, fr: `Si le domaine atteignait la moyenne de tous les domaines (${n1(o.fields.overall_rate)} pour 10 000 travaux) avec son volume de publications ${RP}.`, es: `Si el campo alcanzara la media de todos los campos (${n1(o.fields.overall_rate)} por cada 10 000 trabajos) con su volumen de publicaciones ${RP}.`, it: `Se il campo raggiungesse la media di tutti i campi (${n1(o.fields.overall_rate)} ogni 10 000 lavori) con il suo volume di pubblicazioni ${RP}.` })}>
              <Bars rows={headroom.slice(0, 10).map((r) => ({ label: t.d(r.field), v: r.headroom_per_year, right: `+${fmt(r.headroom_per_year)}`, hi: true }))} />
            </Chart>
            <Chart title={L({ en: `Fastest growth of the rate since ${EP}`, fr: `Plus forte croissance du taux par rapport à ${EP}`, es: `Mayor crecimiento de la tasa desde ${EP}`, it: `Crescita più rapida del tasso dal ${EP}` })}>
              <Bars rows={fastest.slice(0, 8).map((r) => ({ label: t.d(r.field), v: r.growth ?? 0, right: `×${n1(r.growth)}` }))} />
            </Chart>
          </div>
        </div>
      </Card>

      {/* 2. countries */}
      <Card id="countries" kicker="02" title={L({ en: "Countries: AWS use relative to research volume", fr: "Pays : l’usage d’AWS rapporté au volume de recherche", es: "Países: el uso de AWS en relación con el volumen de investigación", it: "Paesi: l’uso di AWS rispetto al volume di ricerca" })}
        take={L({
          en: `Confirmed papers with a first or last author in the country, per 10,000 works with an author there. The United States is at ${n1(cty.find((c) => c.code === "US")?.recent_rate)}; China, the largest producer of research, at ${n1(cty.find((c) => c.code === "CN")?.recent_rate)}; India's rate grew ×${n1(cty.find((c) => c.code === "IN")?.growth)} and Brazil's ×${n1(cty.find((c) => c.code === "BR")?.growth)}.`,
          fr: `Articles confirmés avec un premier ou un dernier auteur dans le pays, pour 10 000 travaux comptant un auteur dans ce pays. Les États-Unis sont à ${n1(cty.find((c) => c.code === "US")?.recent_rate)} ; la Chine, premier producteur de recherche, à ${n1(cty.find((c) => c.code === "CN")?.recent_rate)} ; le taux de l’Inde a été multiplié par ${n1(cty.find((c) => c.code === "IN")?.growth)} et celui du Brésil par ${n1(cty.find((c) => c.code === "BR")?.growth)}.`,
          es: `Artículos confirmados con un primer o último autor en el país, por cada 10 000 trabajos con un autor allí. Estados Unidos está en ${n1(cty.find((c) => c.code === "US")?.recent_rate)}; China, el mayor productor de investigación, en ${n1(cty.find((c) => c.code === "CN")?.recent_rate)}; la tasa de India se multiplicó por ${n1(cty.find((c) => c.code === "IN")?.growth)} y la de Brasil por ${n1(cty.find((c) => c.code === "BR")?.growth)}.`,
          it: `Articoli confermati con un primo o ultimo autore nel paese, ogni 10 000 lavori con un autore lì. Gli Stati Uniti sono a ${n1(cty.find((c) => c.code === "US")?.recent_rate)}; la Cina, primo produttore di ricerca, a ${n1(cty.find((c) => c.code === "CN")?.recent_rate)}; il tasso dell’India è cresciuto di ${n1(cty.find((c) => c.code === "IN")?.growth)} volte e quello del Brasile di ${n1(cty.find((c) => c.code === "BR")?.growth)}.`,
        })}>
        <div className="two">
          <Chart title={L({ en: `The 15 largest research countries: AWS papers per 10,000 works, ${RP} (white) and ${EP} (grey)`, fr: `Les 15 premiers pays producteurs de recherche : articles AWS pour 10 000 travaux, ${RP} (blanc) et ${EP} (gris)`, es: `Los 15 mayores países en investigación: artículos de AWS por cada 10 000 trabajos, ${RP} (blanco) y ${EP} (gris)`, it: `I 15 maggiori paesi per ricerca: articoli AWS ogni 10 000 lavori, ${RP} (bianco) e ${EP} (grigio)` })}>
            <Bars rows={bigLow.map((r) => ({ label: cn(r.code, r.country), v: r.recent_rate, ghost: r.early_rate, right: n1(r.recent_rate), tip: `${cn(r.code, r.country)}: ${fmt(r.recent_works)} works, ${fmt(r.recent_confirmed)} AWS papers`, href: `/papers?c=${encodeURIComponent(r.country)}` }))} />
          </Chart>
          <Chart title={L({ en: `Fastest growth since ${EP} (at least 40 papers in ${RP})`, fr: `Plus forte croissance par rapport à ${EP} (au moins 40 articles en ${RP})`, es: `Mayor crecimiento desde ${EP} (al menos 40 artículos en ${RP})`, it: `Crescita più rapida dal ${EP} (almeno 40 articoli nel ${RP})` })}>
            <Bars rows={ctyFast.map((r) => ({ label: cn(r.code, r.country), v: r.growth ?? 0, right: `×${n1(r.growth)}`, hi: true }))} />
          </Chart>
        </div>
      </Card>

      {/* 3. institutions */}
      <Card id="institutions" kicker="03" title={L({ en: "Institutions: who to talk to first", fr: "Institutions : à qui parler en premier", es: "Instituciones: con quién hablar primero", it: "Istituzioni: con chi parlare per primi" })}
        take={L({
          en: `${fmt(inst.n_institutions)} institutions sign at least one confirmed paper (first author's affiliation); the top 25 account for ${P(inst.share_top25)} of the papers. ${fmt(inst.newcomers_2025_2026)} institutions published their first AWS paper in ${last - 1}-${last}: potential new accounts.`,
          fr: `${fmt(inst.n_institutions)} institutions signent au moins un article confirmé (affiliation du premier auteur) ; les 25 premières représentent ${P(inst.share_top25)} des articles. ${fmt(inst.newcomers_2025_2026)} institutions ont publié leur premier article AWS en ${last - 1}-${last} : autant de nouveaux comptes potentiels.`,
          es: `${fmt(inst.n_institutions)} instituciones firman al menos un artículo confirmado (afiliación del primer autor); las 25 primeras suman el ${P(inst.share_top25)} de los artículos. ${fmt(inst.newcomers_2025_2026)} instituciones publicaron su primer artículo con AWS en ${last - 1}-${last}: otras tantas cuentas potenciales.`,
          it: `${fmt(inst.n_institutions)} istituzioni firmano almeno un articolo confermato (affiliazione del primo autore); le prime 25 rappresentano il ${P(inst.share_top25)} degli articoli. ${fmt(inst.newcomers_2025_2026)} istituzioni hanno pubblicato il primo articolo AWS nel ${last - 1}-${last}: altrettanti nuovi clienti potenziali.`,
        })}>
        <div className="two">
          <Chart title={L({ en: "Most AWS papers (first author's institution)", fr: "Institutions avec le plus d’articles AWS (premier auteur)", es: "Más artículos con AWS (institución del primer autor)", it: "Più articoli AWS (istituzione del primo autore)" })}>
            <Bars rows={inst.top.slice(0, 15).map((r) => ({ label: r.name, v: r.papers, right: fmt(r.papers), tip: `${r.name} · ${t.d(r.country)} · ${t.d(r.type)}` }))} />
          </Chart>
          <Chart title={L({ en: `Rising: papers in ${last - 2}-${last - 1} (white) vs ${last - 5}-${last - 4} (grey)`, fr: `En hausse : articles en ${last - 2}-${last - 1} (blanc) et en ${last - 5}-${last - 4} (gris)`, es: `En alza: artículos en ${last - 2}-${last - 1} (blanco) y en ${last - 5}-${last - 4} (gris)`, it: `In crescita: articoli nel ${last - 2}-${last - 1} (bianco) e nel ${last - 5}-${last - 4} (grigio)` })}
            note={L({ en: "Amazon itself is left out.", fr: "Amazon est exclu.", es: "Amazon queda excluido.", it: "Amazon è escluso." })}>
            <Bars rows={inst.rising.slice(0, 15).map((r) => ({ label: r.name, v: r.after, ghost: r.before, right: `+${fmt(r.gain)}`, hi: true }))} />
          </Chart>
        </div>
        <div className="two">
          <Chart title={L({ en: "Companies that publish with AWS", fr: "Entreprises qui publient avec AWS", es: "Empresas que publican con AWS", it: "Aziende che pubblicano con AWS" })}
            note={L({ en: `Amazon authors sign ${fmt(inst.amazon_authored)} papers on top of these.`, fr: `Des auteurs d’Amazon signent ${fmt(inst.amazon_authored)} articles en plus de ceux-ci.`, es: `Autores de Amazon firman ${fmt(inst.amazon_authored)} artículos además de estos.`, it: `Autori di Amazon firmano ${fmt(inst.amazon_authored)} articoli oltre a questi.` })}>
            <Bars rows={inst.companies.slice(0, 10).map((r) => ({ label: r.name, v: r.papers, right: fmt(r.papers) }))} />
          </Chart>
          <Chart title={L({ en: "Type of the first author's institution", fr: "Type d’institution du premier auteur", es: "Tipo de institución del primer autor", it: "Tipo di istituzione del primo autore" })}>
            <Bars rows={Object.entries(inst.by_type).map(([k, v]) => ({ label: t.d(k), v, right: P(o.confirmed ? (100 * v) / o.confirmed : null) }))} />
          </Chart>
        </div>
      </Card>

      {/* 4. credits */}
      <Card id="credits" kicker="04" title={L({ en: "Credits: where they go and what follows", fr: "Crédits : où ils vont et ce qui suit", es: "Créditos: adónde van y qué sigue", it: "Crediti: dove vanno e cosa segue" })}
        take={L({
          en: `${fmt(cr.papers)} papers thank AWS for credits or support. ${P(cr.also_use_same_paper)} describe the use in the same paper, and ${P(cr.followed_by_use.share)} are followed by a later AWS paper from the same first or last author (${fmt(cr.followed_by_use.followed)} of ${fmt(cr.followed_by_use.eligible)} papers up to ${last - 2}), against ${P(cr.followed_by_use.baseline_share)} for AWS users without credits and ${P(cr.followed_by_use.credits_only_share)} when the credits paper describes no use.`,
          fr: `${fmt(cr.papers)} articles remercient AWS pour des crédits ou un soutien. ${P(cr.also_use_same_paper)} décrivent l’usage dans le même article, et ${P(cr.followed_by_use.share)} sont suivis d’un article AWS du même premier ou dernier auteur (${fmt(cr.followed_by_use.followed)} sur ${fmt(cr.followed_by_use.eligible)} articles jusqu’en ${last - 2}), contre ${P(cr.followed_by_use.baseline_share)} pour les utilisateurs d’AWS sans crédits et ${P(cr.followed_by_use.credits_only_share)} quand l’article avec crédits ne décrit aucun usage.`,
          es: `${fmt(cr.papers)} artículos agradecen a AWS créditos o apoyo. El ${P(cr.also_use_same_paper)} describe el uso en el mismo artículo y el ${P(cr.followed_by_use.share)} va seguido de un artículo con AWS del mismo primer o último autor (${fmt(cr.followed_by_use.followed)} de ${fmt(cr.followed_by_use.eligible)} artículos hasta ${last - 2}), frente al ${P(cr.followed_by_use.baseline_share)} de los usuarios de AWS sin créditos y el ${P(cr.followed_by_use.credits_only_share)} cuando el artículo con créditos no describe ningún uso.`,
          it: `${fmt(cr.papers)} articoli ringraziano AWS per crediti o supporto. Il ${P(cr.also_use_same_paper)} descrive l’uso nello stesso articolo e il ${P(cr.followed_by_use.share)} è seguito da un articolo AWS dello stesso primo o ultimo autore (${fmt(cr.followed_by_use.followed)} su ${fmt(cr.followed_by_use.eligible)} articoli fino al ${last - 2}), contro il ${P(cr.followed_by_use.baseline_share)} degli utenti AWS senza crediti e il ${P(cr.followed_by_use.credits_only_share)} quando l’articolo con crediti non descrive alcun uso.`,
        })}>
        <Chart title={L({ en: "Credits papers per year (white) among confirmed papers (grey)", fr: "Articles avec crédits par an (blanc) parmi les articles confirmés (gris)", es: "Artículos con créditos por año (blanco) entre los artículos confirmados (gris)", it: "Articoli con crediti per anno (bianco) tra gli articoli confermati (grigio)" })}>
          <Cols partial={last} rows={cr.by_year.map((r) => ({ y: r.y, a: r.confirmed, b: r.credits, tip: `${r.y}: ${fmt(r.credits)} / ${fmt(r.confirmed)}` }))} />
        </Chart>
        <div className="two">
          <Chart title={L({ en: "Share of confirmed papers that thank AWS credits, by field", fr: "Part des articles confirmés qui remercient des crédits AWS, par domaine", es: "Parte de los artículos confirmados que agradecen créditos de AWS, por campo", it: "Quota di articoli confermati che ringraziano crediti AWS, per campo" })}
            note={L({ en: "Fields with at least 150 confirmed papers. Physics and astronomy relies most on credits, mainly astronomy and atomic, molecular and quantum physics.", fr: "Domaines comptant au moins 150 articles confirmés. La physique et l’astronomie dépendent le plus des crédits, surtout l’astronomie et la physique atomique, moléculaire et quantique.", es: "Campos con al menos 150 artículos confirmados. La física y la astronomía son las que más dependen de los créditos, sobre todo la astronomía y la física atómica, molecular y cuántica.", it: "Campi con almeno 150 articoli confermati. Fisica e astronomia dipendono di più dai crediti, soprattutto l’astronomia e la fisica atomica, molecolare e quantistica." })}>
            <Bars rows={cr.by_field.map((r) => ({ label: t.d(r.field), v: r.share, right: `${P(r.share)}`, tip: `${fmt(r.credits)} / ${fmt(r.confirmed)}` }))} />
          </Chart>
          <Chart title={L({ en: "Countries of the credits papers (first author)", fr: "Pays des articles avec crédits (premier auteur)", es: "Países de los artículos con créditos (primer autor)", it: "Paesi degli articoli con crediti (primo autore)" })}>
            <Bars rows={cr.by_country.map((r) => ({ label: t.d(r.country), v: r.credits, right: fmt(r.credits), tip: `${P(r.share)} ${L({ en: "of the country's confirmed papers", fr: "des articles confirmés du pays", es: "de los artículos confirmados del país", it: "degli articoli confermati del paese" })}` }))} />
          </Chart>
        </div>
      </Card>

      {/* 5. research award */}
      <Card id="award" kicker="05" title={L({ en: "Amazon Research Award: funded, but not on AWS", fr: "Amazon Research Award : des équipes financées, mais pas sur AWS", es: "Amazon Research Award: equipos financiados, pero no en AWS", it: "Amazon Research Award: gruppi finanziati, ma non su AWS" })}
        take={L({
          en: `${fmt(ara.papers)} papers name an Amazon Research Award. Only ${fmt(ara.with_aws_use)} (${P(ara.share)}) also use AWS. Following AWS's ruling, an award alone is not counted as AWS credits; these teams already work with Amazon.`,
          fr: `${fmt(ara.papers)} articles citent un Amazon Research Award. Seuls ${fmt(ara.with_aws_use)} (${P(ara.share)}) utilisent aussi AWS. Selon la règle donnée par AWS, un award seul ne compte pas comme crédits AWS ; ces équipes travaillent déjà avec Amazon.`,
          es: `${fmt(ara.papers)} artículos citan un Amazon Research Award. Solo ${fmt(ara.with_aws_use)} (${P(ara.share)}) usan también AWS. Según la regla de AWS, un award por sí solo no cuenta como créditos de AWS; estos equipos ya trabajan con Amazon.`,
          it: `${fmt(ara.papers)} articoli citano un Amazon Research Award. Solo ${fmt(ara.with_aws_use)} (${P(ara.share)}) usano anche AWS. Secondo la regola indicata da AWS, un award da solo non conta come crediti AWS; questi gruppi lavorano già con Amazon.`,
        })}>
        <Chart title={L({ en: "Papers naming an Amazon Research Award (grey) and those that also use AWS (white)", fr: "Articles qui citent un Amazon Research Award (gris) et ceux qui utilisent aussi AWS (blanc)", es: "Artículos que citan un Amazon Research Award (gris) y los que además usan AWS (blanco)", it: "Articoli che citano un Amazon Research Award (grigio) e quelli che usano anche AWS (bianco)" })}>
          <Cols partial={last} rows={ara.by_year.map((r) => ({ y: r.y, a: r.papers, b: r.use, tip: `${r.y}: ${fmt(r.use)} / ${fmt(r.papers)}` }))} />
        </Chart>
      </Card>

      {/* 6. generative AI */}
      <Card id="genai" kicker="06" title={L({ en: "Generative AI: the fastest-growing use", fr: "IA générative : l’usage qui croît le plus vite", es: "IA generativa: el uso que más crece", it: "IA generativa: l’uso che cresce più in fretta" })}
        take={L({
          en: `${fmt(g.papers)} papers call language models on AWS (Amazon Bedrock or Nova). When the sentence names the model, Anthropic Claude comes first (${fmt(claude)} of ${fmt(modelsNamed)} mentions), ahead of Amazon Nova and Meta Llama.`,
          fr: `${fmt(g.papers)} articles appellent des modèles de langage sur AWS (Amazon Bedrock ou Nova). Quand la phrase nomme le modèle, Anthropic Claude arrive en tête (${fmt(claude)} mentions sur ${fmt(modelsNamed)}), devant Amazon Nova et Meta Llama.`,
          es: `${fmt(g.papers)} artículos llaman a modelos de lenguaje en AWS (Amazon Bedrock o Nova). Cuando la frase nombra el modelo, Anthropic Claude va primero (${fmt(claude)} de ${fmt(modelsNamed)} menciones), por delante de Amazon Nova y Meta Llama.`,
          it: `${fmt(g.papers)} articoli richiamano modelli linguistici su AWS (Amazon Bedrock o Nova). Quando la frase nomina il modello, Anthropic Claude è primo (${fmt(claude)} menzioni su ${fmt(modelsNamed)}), davanti ad Amazon Nova e Meta Llama.`,
        })}>
        <div className="two">
          <Chart title={L({ en: "Generative AI papers on AWS per year", fr: "Articles d’IA générative sur AWS par an", es: "Artículos de IA generativa en AWS por año", it: "Articoli di IA generativa su AWS per anno" })}>
            <Cols partial={last} rows={g.by_year.map((r) => ({ y: r.y, a: r.n, tip: `${r.y}: ${fmt(r.n)}` }))} />
          </Chart>
          <Chart title={L({ en: "SageMaker papers per year, for comparison", fr: "Articles SageMaker par an, pour comparaison", es: "Artículos con SageMaker por año, para comparar", it: "Articoli SageMaker per anno, per confronto" })}>
            <Cols partial={last} rows={g.sagemaker_by_year.map((r) => ({ y: r.y, a: r.n, tip: `${r.y}: ${fmt(r.n)}` }))} />
          </Chart>
        </div>
        <div className="two">
          <Chart title={L({ en: "Models named in the sentence", fr: "Modèles nommés dans la phrase", es: "Modelos nombrados en la frase", it: "Modelli nominati nella frase" })}>
            <Bars rows={Object.entries(g.models).map(([k, v]) => ({ label: k, v, right: fmt(v) }))} />
          </Chart>
          <Chart title={L({ en: "Fields of the generative AI papers", fr: "Domaines des articles d’IA générative", es: "Campos de los artículos de IA generativa", it: "Campi degli articoli di IA generativa" })}>
            <Bars rows={Object.entries(g.fields).filter(([k]) => k).map(([k, v]) => ({ label: t.d(k), v, right: fmt(v) }))} />
          </Chart>
        </div>
      </Card>

      {/* 7. adoption */}
      <Card id="adoption" kicker="07" title={L({ en: "New services: how fast research picks them up", fr: "Nouveaux services : à quelle vitesse la recherche s’en empare", es: "Servicios nuevos: con qué rapidez los adopta la investigación", it: "Nuovi servizi: con che rapidità la ricerca li adotta" })}
        take={L({
          en: `For ${ad.length} services announced since ${e0} and used in at least one confirmed paper: the year AWS announced it, the first confirmed paper, and the first year with at least 3 papers (a single early paper can carry a wrong date). Median delay before steady use: ${n1(o.adoption_median_lag)} years; Bedrock reached it in its announcement year.`,
          fr: `Pour les ${ad.length} services annoncés depuis ${e0} et utilisés dans au moins un article confirmé : l’année d’annonce par AWS, le premier article confirmé, et la première année avec au moins 3 articles (un article isolé peut porter une date erronée). Délai médian avant un usage régulier : ${n1(o.adoption_median_lag)} ans ; Bedrock l’a atteint dès l’année de son annonce.`,
          es: `Para los ${ad.length} servicios anunciados desde ${e0} y usados en al menos un artículo confirmado: el año del anuncio de AWS, el primer artículo confirmado y el primer año con al menos 3 artículos (un artículo aislado puede llevar una fecha errónea). Retraso mediano hasta un uso regular: ${n1(o.adoption_median_lag)} años; Bedrock lo alcanzó el mismo año de su anuncio.`,
          it: `Per i ${ad.length} servizi annunciati dal ${e0} e usati in almeno un articolo confermato: l’anno dell’annuncio di AWS, il primo articolo confermato e il primo anno con almeno 3 articoli (un articolo isolato può avere una data errata). Ritardo mediano prima di un uso regolare: ${n1(o.adoption_median_lag)} anni; Bedrock lo ha raggiunto nell’anno stesso dell’annuncio.`,
        })}>
        <div className="tbl-wrap">
          <table className="tbl op-tbl">
            <thead>
              <tr>
                <th scope="col">{L({ en: "Service", fr: "Service", es: "Servicio", it: "Servizio" })}</th>
                <th scope="col">{L({ en: "Announced", fr: "Annoncé", es: "Anunciado", it: "Annunciato" })}</th>
                <th scope="col">{L({ en: "First paper", fr: "Premier article", es: "Primer artículo", it: "Primo articolo" })}</th>
                <th scope="col">{L({ en: "3+ papers a year from", fr: "3 articles par an dès", es: "3 artículos al año desde", it: "3 articoli all’anno dal" })}</th>
                <th scope="col">{L({ en: "Delay", fr: "Délai", es: "Retraso", it: "Ritardo" })}</th>
                <th scope="col">{L({ en: "First 3 years", fr: "3 premières années", es: "3 primeros años", it: "Primi 3 anni" })}</th>
                <th scope="col">{L({ en: "All papers", fr: "Tous les articles", es: "Todos los artículos", it: "Tutti gli articoli" })}</th>
                <th scope="col" className="op-spark-h">{L({ en: "Per year", fr: "Par an", es: "Por año", it: "Per anno" })}</th>
              </tr>
            </thead>
            <tbody>
              {ad.map((r) => {
                const m = Math.max(1, ...r.by_year.map((x) => x.n));
                return (
                  <tr key={r.service}>
                    <th scope="row"><Link href={`/papers?s=${encodeURIComponent(r.service)}`}>{r.service}</Link></th>
                    <td>{r.launch}</td>
                    <td>{r.first}</td>
                    <td>{r.steady ?? "–"}</td>
                    <td>{r.lag == null ? "–" : r.lag === 0 ? L({ en: "same year", fr: "même année", es: "mismo año", it: "stesso anno" }) : `${r.lag} ${L({ en: r.lag > 1 ? "years" : "year", fr: r.lag > 1 ? "ans" : "an", es: r.lag > 1 ? "años" : "año", it: r.lag > 1 ? "anni" : "anno" })}`}</td>
                    <td>{fmt(r.first3)}</td>
                    <td>{fmt(r.papers)}</td>
                    <td aria-hidden="true"><span className="op-spark">{r.by_year.map((x) => <i key={x.y} title={`${x.y}: ${x.n}`} style={{ height: `${Math.max(6, (x.n / m) * 100)}%`, opacity: x.n ? 1 : 0.25 }} />)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 8. competitors */}
      <Card id="competitors" kicker="08" title={L({ en: "Other clouds named next to AWS", fr: "Les autres clouds cités à côté d’AWS", es: "Otras nubes citadas junto a AWS", it: "Altri cloud citati accanto ad AWS" })}
        take={L({
          en: `Share of confirmed AWS papers (Mechanical Turk-only papers left out) whose passages also name another provider: ${P(compFirst?.share)} in ${e0}, ${P(compLast?.share)} in ${r1}. The share rose in 2024-2025: multi-cloud templates and fair benchmarks matter. This is not a market share: we only collected papers that mention AWS.`,
          fr: `Part des articles AWS confirmés (hors articles Mechanical Turk seul) dont les passages citent aussi un autre fournisseur : ${P(compFirst?.share)} en ${e0}, ${P(compLast?.share)} en ${r1}. Cette part a augmenté en 2024-2025 : des modèles multicloud et des benchmarks équitables comptent. Ce n’est pas une part de marché : nous n’avons collecté que des articles qui mentionnent AWS.`,
          es: `Parte de los artículos de AWS confirmados (sin los que solo usan Mechanical Turk) cuyos pasajes también nombran a otro proveedor: ${P(compFirst?.share)} en ${e0}, ${P(compLast?.share)} en ${r1}. Esta parte aumentó en 2024-2025: importan las plantillas multinube y los benchmarks justos. No es una cuota de mercado: solo recogimos artículos que mencionan AWS.`,
          it: `Quota di articoli AWS confermati (esclusi quelli con solo Mechanical Turk) i cui passaggi citano anche un altro fornitore: ${P(compFirst?.share)} nel ${e0}, ${P(compLast?.share)} nel ${r1}. Questa quota è salita nel 2024-2025: contano modelli multicloud e benchmark equi. Non è una quota di mercato: abbiamo raccolto solo articoli che citano AWS.`,
        })}>
        <div className="two">
          <Chart title={L({ en: "Confirmed papers naming Microsoft Azure or Google Cloud too, per year", fr: "Articles confirmés qui citent aussi Microsoft Azure ou Google Cloud, par an", es: "Artículos confirmados que también citan Microsoft Azure o Google Cloud, por año", it: "Articoli confermati che citano anche Microsoft Azure o Google Cloud, per anno" })}>
            <Cols partial={last} rows={comp.by_year.map((r) => ({ y: r.y, a: r.n, b: Math.round((r.share * r.n) / 100), tip: `${r.y}: ${P(r.share)} · Azure ${fmt(r.azure)} · Google Cloud ${fmt(r.gcp)}` }))} />
            <Key items={[{ cls: "is-a", label: L({ en: "confirmed papers", fr: "articles confirmés", es: "artículos confirmados", it: "articoli confermati" }) }, { cls: "is-b", label: L({ en: "also name another cloud", fr: "citent aussi un autre cloud", es: "también citan otra nube", it: "citano anche un altro cloud" }) }]} />
          </Chart>
          <div>
            <Chart title={L({ en: "Providers named", fr: "Fournisseurs cités", es: "Proveedores citados", it: "Fornitori citati" })}>
              <Bars rows={Object.entries(comp.providers).map(([k, v]) => ({ label: k, v, right: fmt(v) }))} />
            </Chart>
            <Chart title={L({ en: "Share naming another cloud, by field", fr: "Part qui cite un autre cloud, par domaine", es: "Parte que cita otra nube, por campo", it: "Quota che cita un altro cloud, per campo" })}>
              <Bars rows={comp.by_field.slice(0, 8).map((r) => ({ label: t.d(r.field), v: r.share, right: `${P(r.share)}` }))} />
            </Chart>
          </div>
        </div>
      </Card>

      {/* 9. open data */}
      <Card id="opendata" kicker="09" title={L({ en: "AWS open data: which datasets research reuses", fr: "Données ouvertes AWS : les jeux que la recherche réutilise", es: "Datos abiertos de AWS: qué conjuntos reutiliza la investigación", it: "Dati aperti AWS: quali dataset la ricerca riutilizza" })}
        take={L({
          en: `${fmt(od.papers)} papers use AWS open data; ${fmt(od.named_datasets)} datasets are named. ${fmt(od.unnamed)} papers use open data on AWS without naming the dataset: a citation format per dataset would make this reuse visible.`,
          fr: `${fmt(od.papers)} articles utilisent les données ouvertes d’AWS ; ${fmt(od.named_datasets)} jeux de données sont nommés. ${fmt(od.unnamed)} articles utilisent des données ouvertes sur AWS sans nommer le jeu : un format de citation par jeu de données rendrait cette réutilisation visible.`,
          es: `${fmt(od.papers)} artículos usan datos abiertos de AWS; se nombran ${fmt(od.named_datasets)} conjuntos. ${fmt(od.unnamed)} artículos usan datos abiertos en AWS sin nombrar el conjunto: un formato de cita por conjunto haría visible esta reutilización.`,
          it: `${fmt(od.papers)} articoli usano dati aperti di AWS; sono nominati ${fmt(od.named_datasets)} dataset. ${fmt(od.unnamed)} articoli usano dati aperti su AWS senza nominare il dataset: un formato di citazione per dataset renderebbe visibile questo riuso.`,
        })}>
        <div className="two">
          <Chart title={L({ en: `Most reused datasets: ${RP} (white) and ${EP} (grey)`, fr: `Jeux les plus réutilisés : ${RP} (blanc) et ${EP} (gris)`, es: `Conjuntos más reutilizados: ${RP} (blanco) y ${EP} (gris)`, it: `Dataset più riutilizzati: ${RP} (bianco) e ${EP} (grigio)` })}>
            <Bars rows={od.top.slice(0, 15).map((r) => ({ label: r.name, v: r.recent, ghost: r.early, right: fmt(r.papers), tip: `${r.name}: ${fmt(r.papers)} · ${r.fields.map((x) => t.d(x)).join(", ")}` }))} />
          </Chart>
          <Chart title={L({ en: "Papers using AWS open data, per year", fr: "Articles qui utilisent les données ouvertes d’AWS, par an", es: "Artículos que usan datos abiertos de AWS, por año", it: "Articoli che usano dati aperti di AWS, per anno" })}>
            <Cols partial={last} rows={od.by_year.map((r) => ({ y: r.y, a: r.n, tip: `${r.y}: ${fmt(r.n)}` }))} />
          </Chart>
        </div>
      </Card>

      {/* 10. prospects */}
      <Card id="prospects" kicker="10" title={L({ en: "Prospects: papers one step away from AWS", fr: "Prospects : des articles à un pas d’AWS", es: "Prospectos: artículos a un paso de AWS", it: "Potenziali utenti: articoli a un passo da AWS" })}
        take={L({
          en: `${fmt(pr.mention_only)} papers mention AWS without using it. Some are leads: AWS as future work, a price comparison, a platform built on AWS. ${fmt(pr.compute_limit_not_aws)} papers report a computing limit and ${fmt(pr.hpc_not_aws)} use their own high-performance computing, without AWS (keyword signals, not read by AI).`,
          fr: `${fmt(pr.mention_only)} articles mentionnent AWS sans l’utiliser. Certains sont des pistes : AWS comme perspective de travaux futurs, une comparaison de prix, une plateforme construite sur AWS. ${fmt(pr.compute_limit_not_aws)} articles signalent une limite de calcul et ${fmt(pr.hpc_not_aws)} utilisent leurs propres moyens de calcul haute performance, sans AWS (signaux par mots-clés, non lus par l’IA).`,
          es: `${fmt(pr.mention_only)} artículos mencionan AWS sin usarlo. Algunos son pistas: AWS como trabajo futuro, una comparación de precios, una plataforma construida sobre AWS. ${fmt(pr.compute_limit_not_aws)} artículos señalan un límite de cálculo y ${fmt(pr.hpc_not_aws)} usan su propia computación de alto rendimiento, sin AWS (señales por palabras clave, no leídas por la IA).`,
          it: `${fmt(pr.mention_only)} articoli citano AWS senza usarlo. Alcuni sono piste: AWS come lavoro futuro, un confronto di prezzi, una piattaforma costruita su AWS. ${fmt(pr.compute_limit_not_aws)} articoli segnalano un limite di calcolo e ${fmt(pr.hpc_not_aws)} usano un proprio calcolo ad alte prestazioni, senza AWS (segnali da parole chiave, non letti dall’IA).`,
        })}>
        <dl className="facts">
          <div><dt>{L({ en: "AWS named as future work", fr: "AWS cité comme perspective de travaux futurs", es: "AWS citado como trabajo futuro", it: "AWS citato come lavoro futuro" })}</dt><dd>{fmt(pr.reasons.future)}</dd><p>{futFirst} → {futLast} ({e0} → {r1})</p></div>
          <div><dt>{L({ en: "Price or feature comparison", fr: "Comparaison de prix ou de fonctions", es: "Comparación de precios o funciones", it: "Confronto di prezzi o funzioni" })}</dt><dd>{fmt(pr.reasons.compare)}</dd><p>{L({ en: "AWS considered, another option chosen", fr: "AWS envisagé, une autre option retenue", es: "AWS considerado, otra opción elegida", it: "AWS considerato, scelta un’altra opzione" })}</p></div>
          <div><dt>{L({ en: "Through a platform built on AWS", fr: "Via une plateforme construite sur AWS", es: "A través de una plataforma sobre AWS", it: "Tramite una piattaforma basata su AWS" })}</dt><dd>{fmt(pr.reasons.platform)}</dd><p>{L({ en: "partner channel (Seven Bridges, DNAnexus…)", fr: "canal partenaires (Seven Bridges, DNAnexus…)", es: "canal de socios (Seven Bridges, DNAnexus…)", it: "canale partner (Seven Bridges, DNAnexus…)" })}</p></div>
        </dl>
        <div className="two">
          <Chart title={L({ en: "Papers that name AWS as future work, per year", fr: "Articles qui citent AWS comme perspective de travaux futurs, par an", es: "Artículos que citan AWS como trabajo futuro, por año", it: "Articoli che citano AWS come lavoro futuro, per anno" })}>
            <Cols partial={last} rows={fut.map((r) => ({ y: r.y, a: r.future, tip: `${r.y}: ${fmt(r.future)}` }))} />
          </Chart>
          <Chart title={L({ en: "How the other papers mention AWS", fr: "Comment les autres articles mentionnent AWS", es: "Cómo mencionan AWS los demás artículos", it: "Come gli altri articoli citano AWS" })}>
            <Bars rows={[
              [L({ en: "List of cloud providers", fr: "Liste de fournisseurs cloud", es: "Lista de proveedores de nube", it: "Elenco di fornitori cloud" }), pr.reasons.list],
              [L({ en: "Used by a cited work, not by the authors", fr: "Utilisé par un travail cité, pas par les auteurs", es: "Usado por un trabajo citado, no por los autores", it: "Usato da un lavoro citato, non dagli autori" }), pr.reasons.cited],
              [L({ en: "Price or feature comparison", fr: "Comparaison de prix ou de fonctions", es: "Comparación de precios o funciones", it: "Confronto di prezzi o funzioni" }), pr.reasons.compare],
                            [L({ en: "AWS as future work", fr: "AWS comme perspective de travaux futurs", es: "AWS como trabajo futuro", it: "AWS come lavoro futuro" }), pr.reasons.future],
              [L({ en: "Through a platform built on AWS", fr: "Via une plateforme construite sur AWS", es: "A través de una plataforma sobre AWS", it: "Tramite una piattaforma basata su AWS" }), pr.reasons.platform],
            ].map(([k, v]) => ({ label: String(k), v: Number(v), right: fmt(Number(v)) }))} />
          </Chart>
        </div>
        <Chart title={L({ en: "Fields of the papers that name AWS as future work", fr: "Domaines des articles qui citent AWS comme perspective de travaux futurs", es: "Campos de los artículos que citan AWS como trabajo futuro", it: "Campi degli articoli che citano AWS come lavoro futuro" })}>
          <Bars rows={Object.entries(pr.future_by_field).filter(([k]) => k).map(([k, v]) => ({ label: t.d(k), v, right: fmt(v) }))} />
        </Chart>
      </Card>

      <section className="op-sec op-notes" aria-labelledby="notes-t">
        <h2 id="notes-t" className="op-h">{L({ en: "How these figures are made", fr: "Comment ces chiffres sont calculés", es: "Cómo se calculan estas cifras", it: "Come sono calcolate queste cifre" })}</h2>
        <ul>
          <li>{L({ en: `Published works per field and per country come from OpenAlex (articles, preprints and conference papers, as in our harvest), retrieved on ${o.openalex_totals_date}. Field rates are divided by the share of candidate texts we could read in that field and period, so fields with fewer open texts are not penalised.`, fr: `Les travaux publiés par domaine et par pays viennent d’OpenAlex (articles, prépublications et actes de conférence, comme dans notre collecte), récupérés le ${o.openalex_totals_date}. Les taux par domaine sont divisés par la part de textes candidats que nous avons pu lire dans ce domaine et cette période, pour ne pas pénaliser les domaines où les textes ouverts sont plus rares.`, es: `Los trabajos publicados por campo y por país proceden de OpenAlex (artículos, preprints y actas de congresos, como en nuestra recogida), obtenidos el ${o.openalex_totals_date}. Las tasas por campo se dividen por la parte de textos candidatos que pudimos leer en ese campo y periodo, para no penalizar los campos con menos textos abiertos.`, it: `I lavori pubblicati per campo e per paese vengono da OpenAlex (articoli, preprint e atti di convegno, come nella nostra raccolta), recuperati il ${o.openalex_totals_date}. I tassi per campo sono divisi per la quota di testi candidati che abbiamo potuto leggere in quel campo e periodo, per non penalizzare i campi con meno testi aperti.` })}</li>
          <li>{L({ en: "Country rates count papers with a first or last author in the country, and OpenAlex works with at least one author there: they are lower bounds, useful to compare countries, not exact shares, and about a quarter of recent papers have no country in OpenAlex.", fr: "Les taux par pays comptent les articles dont le premier ou le dernier auteur est dans le pays, et les travaux OpenAlex qui y comptent au moins un auteur : ce sont des minima, utiles pour comparer les pays, pas des parts exactes, et environ un quart des articles récents n’ont pas de pays dans OpenAlex.", es: "Las tasas por país cuentan los artículos con un primer o último autor en el país y los trabajos de OpenAlex con al menos un autor allí: son mínimos, útiles para comparar países, no cuotas exactas, y cerca de una cuarta parte de los artículos recientes no tiene país en OpenAlex.", it: "I tassi per paese contano gli articoli con un primo o ultimo autore nel paese e i lavori OpenAlex con almeno un autore lì: sono valori minimi, utili per confrontare i paesi, non quote esatte, e circa un quarto degli articoli recenti non ha un paese in OpenAlex." })}</li>
          <li>{L({ en: "Credits follow-up matches full author names between papers and compares with AWS users without credits; homonyms were not tested, and papers outside our harvest are not seen.", fr: "Le suivi des crédits rapproche les noms complets d’auteurs entre articles et compare aux utilisateurs d’AWS sans crédits ; les homonymes n’ont pas été testés et les articles hors de notre collecte ne sont pas vus.", es: "El seguimiento de créditos cruza los nombres completos de autores entre artículos y compara con los usuarios de AWS sin créditos; no se comprobaron los homónimos y los artículos fuera de nuestra recogida no se ven.", it: "Il seguito dei crediti confronta i nomi completi degli autori tra articoli e li paragona agli utenti AWS senza crediti; gli omonimi non sono stati verificati e gli articoli fuori dalla nostra raccolta non si vedono." })}</li>
          <li>{L({ en: `Every count excludes texts behind a paywall (the correction assumes they use AWS as often as open ones, which may not hold in medicine) and, in this release, Mechanical Turk papers that do not mention AWS; ${last} is a partial year. Service announcement years are those of AWS's own announcements.`, fr: `Tous les chiffres excluent les textes payants (la correction suppose qu’ils utilisent AWS aussi souvent que les textes ouverts, ce qui peut être faux en médecine) et, dans cette version, les articles Mechanical Turk qui ne mentionnent pas AWS ; ${last} est une année partielle. Les années d’annonce des services sont celles des annonces d’AWS.`, es: `Todas las cifras excluyen los textos de pago (la corrección supone que usan AWS tan a menudo como los abiertos, lo que puede no cumplirse en medicina) y, en esta versión, los artículos de Mechanical Turk que no mencionan AWS; ${last} es un año parcial. Los años de anuncio de los servicios son los de los anuncios de AWS.`, it: `Tutte le cifre escludono i testi a pagamento (la correzione presume che usino AWS quanto quelli aperti, il che può non valere in medicina) e, in questa versione, gli articoli Mechanical Turk che non citano AWS; il ${last} è un anno parziale. Gli anni di annuncio dei servizi sono quelli degli annunci di AWS.` })}</li>
        </ul>
        <p className="chk-links"><Link href="/method">{t("Method and coverage")}</Link> <Link href="/manage">{L({ en: "Theme alerts", fr: "Alertes par thème", es: "Alertas por tema", it: "Avvisi per tema" })}</Link></p>
      </section>
    </div>
  );
}
