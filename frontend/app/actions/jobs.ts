"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import {
  bulkInviteCandidates,
  createJob,
  deleteJob,
  inviteToJob,
  revokeJobInvitation,
  updateJob,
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

export async function createJobAction(
  input: CreateJobInput,
): Promise<JobPosting> {
  const token = await requireToken();
  const job = await createJob(token, input);
  revalidatePath("/recruiter/jobs");
  return job;
}

export async function updateJobAction(
  id: string,
  input: Partial<CreateJobInput> & { status?: string },
): Promise<JobPosting> {
  const token = await requireToken();
  const job = await updateJob(token, id, input);
  revalidatePath("/recruiter/jobs");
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
