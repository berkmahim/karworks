"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import {
  createAuthoredAiUsageScenario,
  createAuthoredEnglishMcqQuestion,
  createEmailTemplate,
  createJobTemplate,
  createQuestionBankItem,
  deleteAuthoredAiUsageScenario,
  deleteAuthoredEnglishMcqQuestion,
  deleteEmailTemplate,
  deleteJobTemplate,
  deleteQuestionBankItem,
  updateAuthoredAiUsageScenario,
  updateAuthoredEnglishMcqQuestion,
  updateEmailTemplate,
  updateJobTemplate,
  updateQuestionBankItem,
  type AuthoredAiUsageScenario,
  type AuthoredEnglishMcqQuestion,
  type CreateAiUsageScenarioInput,
  type CreateEmailTemplateInput,
  type CreateEnglishMcqQuestionInput,
  type CreateJobTemplateInput,
  type CreateQuestionBankItemInput,
  type EmailTemplate,
  type JobTemplate,
  type QuestionBankItem,
  type UpdateAiUsageScenarioInput,
  type UpdateEmailTemplateInput,
  type UpdateEnglishMcqQuestionInput,
  type UpdateJobTemplateInput,
  type UpdateQuestionBankItemInput,
} from "@/lib/api";

/**
 * Server actions for recruiter job-templates and the question bank. Each reads
 * the Clerk session token server-side (never trusting the client for identity)
 * and delegates to the backend, which enforces the RECRUITER role + active org
 * and derives `clerkOrgId` from the same session.
 */

async function requireToken(): Promise<string> {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) {
    throw new Error("Not authenticated — please sign in again.");
  }
  return token;
}

const TEMPLATES_PATH = "/recruiter/templates";

// ── Job templates ──────────────────────────────────────────────────────────

export async function createJobTemplateAction(
  input: CreateJobTemplateInput,
): Promise<JobTemplate> {
  const token = await requireToken();
  const template = await createJobTemplate(token, input);
  revalidatePath(TEMPLATES_PATH);
  return template;
}

export async function updateJobTemplateAction(
  id: string,
  input: UpdateJobTemplateInput,
): Promise<JobTemplate> {
  const token = await requireToken();
  const template = await updateJobTemplate(token, id, input);
  revalidatePath(TEMPLATES_PATH);
  return template;
}

export async function deleteJobTemplateAction(id: string): Promise<void> {
  const token = await requireToken();
  await deleteJobTemplate(token, id);
  revalidatePath(TEMPLATES_PATH);
}

// ── Email templates ─────────────────────────────────────────────────────────

export async function createEmailTemplateAction(
  input: CreateEmailTemplateInput,
): Promise<EmailTemplate> {
  const token = await requireToken();
  const template = await createEmailTemplate(token, input);
  revalidatePath(TEMPLATES_PATH);
  return template;
}

export async function updateEmailTemplateAction(
  id: string,
  input: UpdateEmailTemplateInput,
): Promise<EmailTemplate> {
  const token = await requireToken();
  const template = await updateEmailTemplate(token, id, input);
  revalidatePath(TEMPLATES_PATH);
  return template;
}

export async function deleteEmailTemplateAction(id: string): Promise<void> {
  const token = await requireToken();
  await deleteEmailTemplate(token, id);
  revalidatePath(TEMPLATES_PATH);
}

// ── Question bank ────────────────────────────────────────────────────────────

export async function createQuestionBankItemAction(
  input: CreateQuestionBankItemInput,
): Promise<QuestionBankItem> {
  const token = await requireToken();
  const item = await createQuestionBankItem(token, input);
  revalidatePath(TEMPLATES_PATH);
  return item;
}

export async function updateQuestionBankItemAction(
  id: string,
  input: UpdateQuestionBankItemInput,
): Promise<QuestionBankItem> {
  const token = await requireToken();
  const item = await updateQuestionBankItem(token, id, input);
  revalidatePath(TEMPLATES_PATH);
  return item;
}

export async function deleteQuestionBankItemAction(id: string): Promise<void> {
  const token = await requireToken();
  await deleteQuestionBankItem(token, id);
  revalidatePath(TEMPLATES_PATH);
}

// ── Typed assessment content ────────────────────────────────────────────────

export async function createAiUsageScenarioAction(
  input: CreateAiUsageScenarioInput,
): Promise<AuthoredAiUsageScenario> {
  const token = await requireToken();
  const item = await createAuthoredAiUsageScenario(token, input);
  revalidatePath(TEMPLATES_PATH);
  return item;
}

export async function updateAiUsageScenarioAction(
  id: string,
  input: UpdateAiUsageScenarioInput,
): Promise<AuthoredAiUsageScenario> {
  const token = await requireToken();
  const item = await updateAuthoredAiUsageScenario(token, id, input);
  revalidatePath(TEMPLATES_PATH);
  return item;
}

export async function deleteAiUsageScenarioAction(id: string): Promise<void> {
  const token = await requireToken();
  await deleteAuthoredAiUsageScenario(token, id);
  revalidatePath(TEMPLATES_PATH);
}

export async function createEnglishMcqQuestionAction(
  input: CreateEnglishMcqQuestionInput,
): Promise<AuthoredEnglishMcqQuestion> {
  const token = await requireToken();
  const item = await createAuthoredEnglishMcqQuestion(token, input);
  revalidatePath(TEMPLATES_PATH);
  return item;
}

export async function updateEnglishMcqQuestionAction(
  id: string,
  input: UpdateEnglishMcqQuestionInput,
): Promise<AuthoredEnglishMcqQuestion> {
  const token = await requireToken();
  const item = await updateAuthoredEnglishMcqQuestion(token, id, input);
  revalidatePath(TEMPLATES_PATH);
  return item;
}

export async function deleteEnglishMcqQuestionAction(
  id: string,
): Promise<void> {
  const token = await requireToken();
  await deleteAuthoredEnglishMcqQuestion(token, id);
  revalidatePath(TEMPLATES_PATH);
}
