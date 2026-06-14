import { auth } from "@clerk/nextjs/server";
import { OrgRequired } from "@/components/recruiter/org-required";
import { TemplatesManager } from "@/components/recruiter/templates-manager";
import {
  fetchAuthoredAiUsageScenarios,
  fetchAuthoredEnglishMcqQuestions,
  fetchEmailTemplates,
  fetchJobTemplates,
  fetchQuestionBank,
} from "@/lib/api"; /** * `/recruiter/templates` — manage reusable job-posting blueprints and the * interview question bank. The backend enforces recruiter role + active Clerk * org; this page fetches both org-scoped lists and hands them to the client * manager. Both lists are cheap and rarely huge, so we load them server-side * on each visit. */
export default async function RecruiterTemplatesPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) {
    return <OrgRequired />;
  }
  const token = await getToken();
  const [
    templates,
    questions,
    emailTemplates,
    aiUsageScenarios,
    englishQuestions,
  ] = token
    ? await Promise.all([
        fetchJobTemplates(token),
        fetchQuestionBank(token),
        fetchEmailTemplates(token),
        fetchAuthoredAiUsageScenarios(token),
        fetchAuthoredEnglishMcqQuestions(token),
      ])
    : [[], [], [], [], []];
  return (
    <div className="flex flex-col gap-8">
      {" "}
      <section className="border-b border-border pb-8">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {" "}
          Recruiter ops{" "}
        </p>{" "}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          Templates & question bank{" "}
        </h1>{" "}
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {" "}
          Save reusable posting blueprints and a library of interview prompts so
          your team never authors a pipeline from scratch. Templates pre-fill
          the create-job form; the question bank gives interviewers a starting
          point.{" "}
        </p>{" "}
      </section>{" "}
      <TemplatesManager
        templates={templates}
        questions={questions}
        emailTemplates={emailTemplates}
        aiUsageScenarios={aiUsageScenarios}
        englishQuestions={englishQuestions}
      />{" "}
    </div>
  );
}
