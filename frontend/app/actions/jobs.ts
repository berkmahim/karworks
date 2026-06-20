"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import {
  bulkInviteCandidates,
  createApplicationWorkflowVersion,
  createJob,
  deleteJob,
  inviteToJob,
  revokeJobInvitation,
  updateJob,
  type CreateWorkflowVersionInput,
  type CreateJobInput,
  type JobPosting,
} from "@/lib/api";

/**
 * Server actions for recruiter job-posting management. Each reads the Clerk
 * session token server-side (never trusting the client for identity) and
 * delegates to the backend, which enforces the RECRUITER role + active org.
 * The backend derives `clerkOrgId` from the same session, so we don't pass it.
 */

async function requireToken(): Promise<string> {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) {
    throw new Error("Not authenticated — please sign in again.");
  }
  return token;
}

type JobActionInput = CreateJobInput & {
  applicationWorkflow?: CreateWorkflowVersionInput;
};

export async function createJobAction(input: JobActionInput): Promise<JobPosting> {
  const token = await requireToken();
  const { applicationWorkflow, ...jobInput } = input;
  const job = await createJob(token, jobInput);
  if (applicationWorkflow) {
    await createApplicationWorkflowVersion(token, job.id, applicationWorkflow);
  }
  revalidatePath("/recruiter/jobs");
  return job;
}

export async function updateJobAction(
  id: string,
  input: Partial<JobActionInput> & { status?: string },
): Promise<JobPosting> {
  const token = await requireToken();
  const { applicationWorkflow, ...jobInput } = input;
  const job = await updateJob(token, id, jobInput);
  if (applicationWorkflow) {
    await createApplicationWorkflowVersion(token, id, applicationWorkflow);
  }
  revalidatePath("/recruiter/jobs");
  revalidatePath(`/recruiter/jobs/${id}`);
  revalidatePath("/recruiter/applications");
  return job;
}

export async function deleteJobAction(id: string): Promise<void> {
  const token = await requireToken();
  await deleteJob(token, id);
  revalidatePath("/recruiter/jobs");
}

export async function bulkInviteCandidatesAction(input: {
  jobId: string;
  candidates: Array<{ email: string }>;
  subject?: string;
  message?: string;
}) {
  const token = await requireToken();
  const result = await bulkInviteCandidates(token, input);
  revalidatePath(`/recruiter/jobs/${input.jobId}`);
  return result;
}

export async function inviteToJobAction(
  jobId: string,
  emails: string[],
) {
  const token = await requireToken();
  const result = await inviteToJob(token, jobId, emails);
  revalidatePath(`/recruiter/jobs/${jobId}`);
  return result;
}

export async function revokeJobInvitationAction(
  jobId: string,
  invitationId: string,
) {
  const token = await requireToken();
  const result = await revokeJobInvitation(token, jobId, invitationId);
  revalidatePath(`/recruiter/jobs/${jobId}`);
  return result;
}
