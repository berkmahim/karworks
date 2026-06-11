import Link from "next/link";
import {
  Braces,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FileText,
  Mic2,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
const transcriptRows = [
  {
    time: "00:42",
    speaker: "Interviewer",
    text: "Walk me through the service boundary between controller, service, and repository.",
  },
  {
    time: "01:18",
    speaker: "Candidate",
    text: "The controller should keep transport concerns thin; the service owns business rules.",
  },
  {
    time: "02:11",
    speaker: "Evidence note",
    text: "Strong separation answer. Missed transaction boundary example until prompted.",
  },
];
const rubricRows = [
  ["Architecture", "82", "Explains layers, testability, and change isolation."],
  [
    "Data access",
    "68",
    "Identifies N+1, needs clearer ORM mitigation tradeoffs.",
  ],
  ["Communication", "74", "Structured answer, one rushed ending."],
  [
    "Human review",
    "Open",
    "Reviewer can override score with written rationale.",
  ],
];
const preparationRows = [
  ["System design examples", "Prepare one incident with measured impact."],
  ["Data modeling", "Practice explaining indexes, joins, and read paths."],
  ["Answer closure", "End each answer with tradeoff, risk, and outcome."],
];
export default function LandingDossierPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      {" "}
      <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col px-4 py-4 sm:px-6 lg:px-8">
        {" "}
        <DossierHeader />{" "}
        <section className="grid min-h-[calc(100vh-96px)] gap-6 py-8 lg:grid-cols-[minmax(0,0.84fr)_minmax(620px,1.16fr)] lg:items-stretch">
          {" "}
          <div className="flex flex-col justify-between border border-border bg-background p-6 sm:p-8 lg:p-10">
            {" "}
            <div>
              {" "}
              <p className="max-w-xl font-mono text-sm text-muted-foreground">
                {" "}
                Karworks records the interview as evidence: transcript, rubric,
                code trace, and a preparation plan.{" "}
              </p>{" "}
              <h1 className="mt-10 max-w-4xl text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
                {" "}
                Practice interviews that leave a usable record.{" "}
              </h1>{" "}
              <p className="mt-7 max-w-2xl text-lg leading-8 text-muted-foreground">
                {" "}
                Candidates get a fair rehearsal, a structured scorecard, and a
                concrete growth path. Recruiters get reviewable evidence instead
                of impressions from a loose conversation.{" "}
              </p>{" "}
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                {" "}
                <Link
                  href="/sign-up"
                  className="inline-flex h-11 items-center justify-center border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {" "}
                  Start a practice dossier{" "}
                </Link>{" "}
                <Link
                  href="/sign-in"
                  className="inline-flex h-11 items-center justify-center border border-border bg-background px-5 text-sm font-semibold transition-colors hover:bg-muted"
                >
                  {" "}
                  Sign in{" "}
                </Link>{" "}
              </div>{" "}
            </div>{" "}
            <div className="mt-14 grid border-y border-border sm:grid-cols-3">
              {" "}
              {[
                ["Transcript", "Every answer has timing and context."],
                ["Rubric", "Scores explain what was observed."],
                ["Plan", "Weak skills become repeatable drills."],
              ].map(([title, text], index) => (
                <div
                  key={title}
                  className={[
                    "py-5 sm:px-5",
                    index > 0
                      ? "border-t border-border sm:border-l sm:border-t-0"
                      : "",
                  ].join(" ")}
                >
                  {" "}
                  <p className="font-mono text-xs uppercase text-muted-foreground">
                    {" "}
                    {String(index + 1).padStart(2, "0")}{" "}
                  </p>{" "}
                  <p className="mt-3 text-base font-semibold">{title}</p>{" "}
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {" "}
                    {text}{" "}
                  </p>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          <EvidenceDossier />{" "}
        </section>{" "}
        <section
          id="evidence"
          className="grid gap-6 border-t border-border py-10 lg:grid-cols-[0.8fr_1.2fr]"
        >
          {" "}
          <div>
            {" "}
            <h2 className="text-3xl font-semibold tracking-tight">
              {" "}
              The product is organized around reviewable proof.{" "}
            </h2>{" "}
            <p className="mt-4 max-w-xl leading-7 text-muted-foreground">
              {" "}
              Karworks should feel closer to a technical case file than a chat
              demo. The interview room, report, and recruiter panel all point
              back to the same evidence record.{" "}
            </p>{" "}
          </div>{" "}
          <div className="grid gap-3 md:grid-cols-2">
            {" "}
            <EvidencePrinciple
              icon={Mic2}
              title="Conversation with timing"
              text="Question windows, pauses, and answer spans make delivery feedback explainable."
            />{" "}
            <EvidencePrinciple
              icon={Code2}
              title="Code execution trace"
              text="Live-coding results include tests, submissions, integrity signals, and review notes."
            />{" "}
            <EvidencePrinciple
              icon={Scale}
              title="Human decision support"
              text="Scores are never presented as automatic hiring decisions; reviewers keep the final say."
            />{" "}
            <EvidencePrinciple
              icon={BriefcaseBusiness}
              title="Job-specific comparison"
              text="Candidate performance is compared against the pasted job post or recruiter job description."
            />{" "}
          </div>{" "}
        </section>{" "}
        <section
          id="flow"
          className="grid gap-6 border-t border-border py-10 lg:grid-cols-4"
        >
          {" "}
          <FlowColumn
            label="Candidate"
            title="Paste a target job"
            text="The builder extracts responsibilities, technologies, seniority, and language expectations."
          />{" "}
          <FlowColumn
            label="Interview"
            title="Run a calibrated session"
            text="Voice, technical, behavioral, and coding stages follow a plan rather than drifting question to question."
          />{" "}
          <FlowColumn
            label="Evidence"
            title="Review the dossier"
            text="Transcript, rubric rows, code output, and replay notes show where the score came from."
          />{" "}
          <FlowColumn
            label="Growth"
            title="Repeat with a plan"
            text="Weak skills become drills, preparation roadmap items, and focused retry interviews."
          />{" "}
        </section>{" "}
        <section
          id="trust"
          className="grid gap-6 border-t border-border py-10 lg:grid-cols-[1fr_1fr]"
        >
          {" "}
          <HumanLoopPanel /> <PreparationPanel />{" "}
        </section>{" "}
      </div>{" "}
    </main>
  );
}
function DossierHeader() {
  return (
    <header className="sticky top-4 z-30 grid gap-3 border border-border bg-background/95 px-4 py-3  md:grid-cols-[1fr_auto_1fr] md:items-center">
      {" "}
      <Link href="/" className="flex items-center gap-3">
        {" "}
        <div className="flex h-9 w-9 items-center justify-center border border-border bg-muted text-primary">
          {" "}
          <Braces className="h-5 w-5" />{" "}
        </div>{" "}
        <span className="text-base font-semibold tracking-tight">
          karworks
        </span>{" "}
      </Link>{" "}
      <nav className="flex items-center gap-5 text-sm text-muted-foreground md:justify-self-center">
        {" "}
        <a className="transition-colors hover:text-foreground" href="#evidence">
          {" "}
          Evidence{" "}
        </a>{" "}
        <a className="transition-colors hover:text-foreground" href="#flow">
          {" "}
          Flow{" "}
        </a>{" "}
        <a className="transition-colors hover:text-foreground" href="#trust">
          {" "}
          Review{" "}
        </a>{" "}
      </nav>{" "}
      <div className="flex items-center gap-2 md:justify-self-end">
        {" "}
        <Link
          href="/"
          className="hidden h-9 items-center border border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
        >
          {" "}
          Current homepage{" "}
        </Link>{" "}
        <ThemeToggle />{" "}
      </div>{" "}
    </header>
  );
}
function EvidenceDossier() {
  return (
    <div className="grid border border-border bg-card lg:grid-rows-[auto_1fr_auto]">
      {" "}
      <div className="grid gap-4 border-b border-border p-4 sm:grid-cols-[1fr_auto] sm:items-start">
        {" "}
        <div>
          {" "}
          <p className="font-mono text-xs uppercase text-muted-foreground">
            {" "}
            Candidate dossier / technical frontend / mid-level{" "}
          </p>{" "}
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            {" "}
            Session evidence, not a black-box score.{" "}
          </h2>{" "}
        </div>{" "}
        <div className="grid grid-cols-3 border border-border text-center font-mono text-xs">
          {" "}
          <div className="border-r border-border px-3 py-2">
            {" "}
            <p className="text-muted-foreground">review</p>{" "}
            <p className="mt-1 font-semibold text-foreground">ready</p>{" "}
          </div>{" "}
          <div className="border-r border-border px-3 py-2">
            {" "}
            <p className="text-muted-foreground">risk</p>{" "}
            <p className="mt-1 font-semibold text-foreground">low</p>{" "}
          </div>{" "}
          <div className="px-3 py-2">
            {" "}
            <p className="text-muted-foreground">fit</p>{" "}
            <p className="mt-1 font-semibold text-foreground">79</p>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <div className="grid min-h-[580px] lg:grid-cols-[0.88fr_1.12fr]">
        {" "}
        <div className="border-b border-border p-4 lg:border-b-0 lg:border-r">
          {" "}
          <div className="flex items-center justify-between border-b border-border pb-3">
            {" "}
            <p className="font-mono text-xs uppercase text-muted-foreground">
              {" "}
              Transcript trace{" "}
            </p>{" "}
            <FileText className="h-4 w-4 text-primary" />{" "}
          </div>{" "}
          <div className="divide-y divide-border">
            {" "}
            {transcriptRows.map((row) => (
              <div key={`${row.time}-${row.speaker}`} className="py-4">
                {" "}
                <div className="flex items-center justify-between gap-4 font-mono text-xs">
                  {" "}
                  <span className="text-muted-foreground">{row.time}</span>{" "}
                  <span className="text-foreground">{row.speaker}</span>{" "}
                </div>{" "}
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {" "}
                  {row.text}{" "}
                </p>{" "}
              </div>
            ))}{" "}
          </div>{" "}
          <div className="mt-6 border border-border bg-background p-4">
            {" "}
            <div className="flex items-center gap-2">
              {" "}
              <ShieldCheck className="h-4 w-4 text-primary" />{" "}
              <p className="text-sm font-semibold">
                Decision support boundary
              </p>{" "}
            </div>{" "}
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {" "}
              Karworks summarizes evidence. A human reviewer confirms the
              outcome, adds context, and can override scores with a written
              reason.{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="grid content-start gap-5 p-4">
          {" "}
          <RubricTable /> <CodeTrace />{" "}
        </div>{" "}
      </div>{" "}
      <div className="border-t border-border bg-muted/35 p-4">
        {" "}
        <div className="grid gap-3 sm:grid-cols-3">
          {" "}
          {[
            ["Question coverage", "API design, ORM, state, testing"],
            ["Next drill", "N+1 mitigation with concrete ORM examples"],
            ["Reviewer action", "Compare with job rubric before decision"],
          ].map(([label, value]) => (
            <div key={label}>
              {" "}
              <p className="font-mono text-xs uppercase text-muted-foreground">
                {" "}
                {label}{" "}
              </p>{" "}
              <p className="mt-2 text-sm font-medium leading-6">{value}</p>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
function RubricTable() {
  return (
    <div>
      {" "}
      <div className="flex items-center justify-between border-b border-border pb-3">
        {" "}
        <p className="font-mono text-xs uppercase text-muted-foreground">
          {" "}
          Rubric rows{" "}
        </p>{" "}
        <ClipboardCheck className="h-4 w-4 text-primary" />{" "}
      </div>{" "}
      <div className="overflow-x-auto">
        {" "}
        <table className="w-full min-w-[520px] border-collapse text-left">
          
          <thead>
            
            <tr className="border-b border-border font-mono text-xs uppercase text-muted-foreground">
              
              <th className="py-3 pr-4 font-medium">Signal</th>
              <th className="py-3 pr-4 font-medium">Score</th>
              <th className="py-3 font-medium">Observed evidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-sm">
            
            {rubricRows.map(([signal, score, evidence]) => (
              <tr key={signal}>
                
                <td className="py-3 pr-4 font-medium">{signal}</td>
                <td className="py-3 pr-4 font-mono">{score}</td>
                <td className="py-3 text-muted-foreground">{evidence}</td>
              </tr>
            ))}
          </tbody>
        </table>{" "}
      </div>{" "}
    </div>
  );
}
function CodeTrace() {
  return (
    <div className="border border-border bg-background">
      {" "}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        {" "}
        <p className="font-mono text-xs uppercase text-muted-foreground">
          {" "}
          Code execution viewport{" "}
        </p>{" "}
        <Code2 className="h-4 w-4 text-primary" />{" "}
      </div>{" "}
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-muted-foreground">
        {" "}
        <code>{`run: npm test -- rate-limiter.spec.ts PASS sliding-window-limit
PASS resets bucket after ttl
FAIL rejects burst after concurrent edge review: candidate reasoned through O(1) storage missed concurrency guard before first hint corrected after adding atomic increment`}</code>{" "}
      </pre>{" "}
    </div>
  );
}
function EvidencePrinciple({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="border border-border bg-card p-5">
      {" "}
      <Icon className="h-5 w-5 text-primary" />{" "}
      <h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>{" "}
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {text}
      </p>{" "}
    </div>
  );
}
function FlowColumn({
  label,
  title,
  text,
}: {
  label: string;
  title: string;
  text: string;
}) {
  return (
    <div className="border-l border-border pl-5">
      {" "}
      <p className="font-mono text-xs uppercase text-muted-foreground">
        {" "}
        {label}{" "}
      </p>{" "}
      <h3 className="mt-4 text-xl font-semibold tracking-tight">{title}</h3>{" "}
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {text}
      </p>{" "}
    </div>
  );
}
function HumanLoopPanel() {
  return (
    <div className="border border-border bg-card p-5 sm:p-6">
      {" "}
      <div className="flex items-center gap-2">
        {" "}
        <Scale className="h-5 w-5 text-primary" />{" "}
        <h2 className="text-2xl font-semibold tracking-tight">
          {" "}
          The human stays in the decision.{" "}
        </h2>{" "}
      </div>{" "}
      <p className="mt-4 leading-7 text-muted-foreground">
        {" "}
        Karworks can organize evidence, flag weak signals, and explain scoring.
        It does not replace recruiter judgment or candidate context.{" "}
      </p>{" "}
      <div className="mt-6 divide-y divide-border border-y border-border">
        {" "}
        {[
          "Rubric rows show observed behavior, not personality guesses.",
          "Recruiters can add notes, move pipeline status, and export reports.",
          "Candidates receive growth guidance even when the score is not ideal.",
        ].map((item) => (
          <div key={item} className="flex gap-3 py-3 text-sm">
            {" "}
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{" "}
            <span>{item}</span>{" "}
          </div>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
function PreparationPanel() {
  return (
    <div className="border border-border bg-card p-5 sm:p-6">
      {" "}
      <p className="font-mono text-xs uppercase text-muted-foreground">
        {" "}
        Preparation roadmap{" "}
      </p>{" "}
      <h2 className="mt-3 text-2xl font-semibold tracking-tight">
        {" "}
        After the interview, the candidate knows what to do next.{" "}
      </h2>{" "}
      <div className="mt-6 overflow-x-auto">
        {" "}
        <table className="w-full min-w-[480px] text-left text-sm">
          
          <thead>
            
            <tr className="border-b border-border font-mono text-xs uppercase text-muted-foreground">
              
              <th className="py-3 pr-4 font-medium">Focus area</th>
              <th className="py-3 font-medium">Next action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            
            {preparationRows.map(([area, action]) => (
              <tr key={area}>
                
                <td className="py-3 pr-4 font-medium">{area}</td>
                <td className="py-3 text-muted-foreground">{action}</td>
              </tr>
            ))}
          </tbody>
        </table>{" "}
      </div>{" "}
    </div>
  );
}
