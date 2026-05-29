"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import {
  createJobTemplate,
  createQuestionBankItem,
  deleteJobTemplate,
  deleteQuestionBankItem,
  updateJobTemplate,
  updateQuestionBankItem,
  type CreateJobTemplateInput,
  type CreateQuestionBankItemInput,
  type JobTemplate,
  type QuestionBankItem,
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
