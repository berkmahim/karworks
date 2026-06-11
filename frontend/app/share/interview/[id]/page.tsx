import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, BrainCircuit, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchPublicInterview,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATION_LABELS,
  type PublicInterview,
} from "@/lib/api"; /** * Render the most specific label we can — specialization beats discipline, * which beats the top-level category. Non-TECHNICAL interviews (live coding / * HR) skip the first two and fall through to the category label so the share * card never reads as empty. */
function topicLabelFor(
  p: Pick<PublicInterview, "specialization" | "discipline" | "category">,
) {
  if (p.specialization) return SPECIALIZATION_LABELS[p.specialization];
  if (p.discipline) return DISCIPLINE_LABELS[p.discipline];
  if (p.category) return INTERVIEW_CATEGORY_LABELS[p.category];
  return null;
}
interface PageProps {
  params: Promise<{ id: string }>;
}
function summary(p: PublicInterview): string {
  const topic = topicLabelFor(p) ?? "software";
  const difficulty = p.difficulty
    ? INTERVIEW_DIFFICULTY_LABELS[p.difficulty]
    : "Intermediate";
  return `Scored ${p.overallScore}/100 on the ${difficulty} ${topic} interview at AI-Tech-Lead.`;
}
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const data = await fetchPublicInterview(id);
  if (!data) {
    return {
      title: "AI-Tech-Lead — Interview result",
      description:
        "Practise high-signal technical interviews with the AI-Tech-Lead platform.",
    };
  }
  const description = summary(data);
  return {
    title: `${data.overallScore}/100 — AI-Tech-Lead interview result`,
    description,
    openGraph: {
      title: `${data.overallScore}/100 — AI-Tech-Lead`,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${data.overallScore}/100 — AI-Tech-Lead`,
      description,
    },
  };
}
export default async function ShareInterviewPage({ params }: PageProps) {
  const { id } = await params;
  const data = await fetchPublicInterview(id);
  if (!data) notFound();
  const topicLabel = topicLabelFor(data) ?? "Software Engineering";
  const difficultyLabel = data.difficulty
    ? INTERVIEW_DIFFICULTY_LABELS[data.difficulty]
    : "Intermediate";
  const formattedDate = new Date(data.evaluatedAt).toLocaleDateString(
    undefined,
    { month: "long", day: "numeric", year: "numeric" },
  );
  return (
    <div className="min-h-screen px-4 py-16 text-slate-100">
      {" "}
      <div className="mx-auto flex max-w-3xl flex-col gap-10">
        {" "}
        <div className="flex items-center gap-2 text-sm text-slate-400">
          {" "}
          <BrainCircuit className="h-4 w-4 text-primary" />{" "}
          <span className="font-semibold tracking-wide text-slate-200">
            {" "}
            AI-Tech-Lead{" "}
          </span>{" "}
          <span>· verified interview result</span>{" "}
        </div>{" "}
        <div className="rounded-sm border border-slate-800 bg-slate-900/60 p-10 ">
          {" "}
          <div className="flex flex-col items-center gap-6 text-center">
            {" "}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              {" "}
              <ListChecks className="h-3 w-3" /> {difficultyLabel} ·{" "}
              {topicLabel}{" "}
            </div>{" "}
            <div className="flex flex-col items-center gap-2">
              {" "}
              <div className="text-7xl font-bold tabular-nums text-foreground sm:text-8xl">
                {" "}
                {data.overallScore}{" "}
                <span className="text-3xl text-slate-500">/100</span>{" "}
              </div>{" "}
              <p className="max-w-md text-sm text-slate-400">
                {" "}
                Verified overall score from a live AI-conducted technical
                interview.{" "}
              </p>{" "}
            </div>{" "}
            <div className="grid w-full max-w-md grid-cols-2 gap-3 pt-4">
              {" "}
              <SubScore label="CV strength" value={data.cvScore} />{" "}
              <SubScore
                label="Live performance"
                value={data.interviewScore}
              />{" "}
            </div>{" "}
            <p className="pt-6 text-xs uppercase tracking-widest text-slate-500">
              {" "}
              Evaluated {formattedDate}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="rounded-sm border border-slate-800 bg-slate-900/40 p-6">
          {" "}
          <h2 className="text-base font-semibold text-slate-100">
            {" "}
            Get your own AI-Tech-Lead scorecard{" "}
          </h2>{" "}
          <p className="mt-1 text-sm text-slate-400">
            {" "}
            Practise high-pressure technical interviews against an AI that
            ruthlessly cross-checks your CV claims and grades you on
            conversation, depth, and trade-offs.{" "}
          </p>{" "}
          <Button asChild size="lg" className="mt-4 gap-2">
            <Link href="/sign-up">
              {" "}
              Try it free <ArrowRight className="h-4 w-4" />{" "}
            </Link>
          </Button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
function SubScore({ label, value }: { label: string; value: number }) {
  const tone =
    value >= 80
      ? "text-emerald-400"
      : value >= 60
        ? "text-zinc-400"
        : value >= 40
          ? "text-amber-400"
          : "text-red-400";
  return (
    <div className="rounded-sm border border-slate-800 bg-slate-900/50 px-4 py-3">
      {" "}
      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
        {" "}
        {label}{" "}
      </p>{" "}
      <p className={`mt-0.5 text-2xl font-semibold tabular-nums ${tone}`}>
        {" "}
        {value}{" "}
      </p>{" "}
    </div>
  );
}
