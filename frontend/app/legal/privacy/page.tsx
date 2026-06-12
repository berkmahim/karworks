import type { Metadata } from "next";

/*
 * ⚠️ TEMPLATE — this policy describes the platform's actual data flows
 * accurately, but it has NOT been reviewed by qualified counsel and the
 * operating company does not yet exist as a legal entity. Before public
 * launch: insert the legal entity name/address, appoint a privacy contact,
 * confirm the processor list, and have counsel review the whole document.
 */

export const metadata: Metadata = {
  title: "Privacy Policy — Karworks",
  description:
    "How Karworks collects, uses, stores, and protects your data, and the rights you have over it.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p>
        <strong>Last updated: June 2026.</strong> This policy explains what
        data Karworks (&ldquo;we&rdquo;) collects when you use the platform,
        why we collect it, where it goes, and the controls you have over it.
        The operating legal entity will be inserted here upon incorporation.
      </p>

      <h2>1. What we collect</h2>
      <ul>
        <li>
          <strong>Account data</strong> — name, email address, and
          authentication identifiers. Sign-in is operated by Clerk; Karworks
          never sees or stores your password.
        </li>
        <li>
          <strong>Profile and CV data</strong> — the profile fields you fill in
          and any resume/CV you upload (PDF, max 10&nbsp;MB), including text we
          extract from it to prepare and evaluate interviews.
        </li>
        <li>
          <strong>Interview data</strong> — audio of your practice interview
          conversations, transcripts, coding submissions and execution results,
          AI-generated evaluations and scores, and your replay history.
        </li>
        <li>
          <strong>Camera-derived signals</strong> — <em>disabled by default</em>.
          A platform-level feature flag controls aggregate visual engagement
          signals; when off (the default), no camera data is processed or
          stored.
        </li>
        <li>
          <strong>Billing data</strong> — credit balances and an append-only
          transaction ledger. We do not currently process card payments and do
          not store payment card data.
        </li>
        <li>
          <strong>Operational data</strong> — audit logs of account and
          organization actions, and error telemetry (with PII transmission
          disabled) used to keep the service reliable.
        </li>
      </ul>

      <h2>2. How we use it</h2>
      <ul>
        <li>To run interviews and generate your evaluations and scorecards.</li>
        <li>
          To show recruiters the results of interviews <em>you start from
          their job link</em> — recruiter visibility is always scoped to their
          own organization&rsquo;s pipelines and never extends to your private
          practice sessions.
        </li>
        <li>To meter usage through the credit system.</li>
        <li>To send transactional email (results ready, pipeline updates).</li>
        <li>To investigate abuse and keep tenant data isolated.</li>
      </ul>
      <p>We do not sell personal data and we do not use it for advertising.</p>

      <h2>3. Who processes it (sub-processors)</h2>
      <ul>
        <li>
          <strong>Clerk</strong> — authentication and organization membership.
        </li>
        <li>
          <strong>ElevenLabs</strong> — real-time interview voice conversation
          and transcription.
        </li>
        <li>
          <strong>Google (Gemini)</strong> — CV analysis and post-interview
          evaluation of transcripts.
        </li>
        <li>
          <strong>Resend / SMTP provider</strong> — transactional email
          delivery.
        </li>
        <li>
          <strong>Sentry</strong> — error monitoring, configured not to send
          personally identifying information.
        </li>
        <li>
          <strong>Hosting and storage providers</strong> — application hosting,
          PostgreSQL database, Redis queue, and file storage for uploads.
        </li>
      </ul>

      <h2>4. Where AI is involved</h2>
      <p>
        Interview conversations and evaluations are AI-assisted. The dedicated{" "}
        <a href="/legal/ai-disclosure">AI disclosure</a> page explains exactly
        what the AI does, what it does not decide, and the safeguards applied
        when recruiters use Karworks results in hiring.
      </p>

      <h2>5. Retention and deletion</h2>
      <ul>
        <li>
          Your data is retained while your account is active. Organization
          retention policies can shorten this for recruiter pipelines.
        </li>
        <li>
          <strong>Self-service export</strong> — you can download a complete
          machine-readable export of your data from Settings.
        </li>
        <li>
          <strong>Self-service deletion</strong> — deleting your account
          anonymizes your personal data in place: identifiers, profile, CV
          content, and contact data are scrubbed; only de-identified aggregate
          records (e.g. platform statistics) survive.
        </li>
      </ul>

      <h2>6. Security</h2>
      <ul>
        <li>All traffic is encrypted in transit (TLS).</li>
        <li>
          Third-party integration credentials (e.g. ATS API keys, calendar
          tokens) are encrypted at rest with AES-256-GCM.
        </li>
        <li>
          Recruiter data is isolated per organization; every recruiter query is
          scoped to the recruiter&rsquo;s own tenant.
        </li>
        <li>Administrative actions are audit-logged.</li>
      </ul>

      <h2>7. Your rights</h2>
      <p>
        Depending on your jurisdiction (including under the GDPR), you have the
        right to access, rectify, export, and erase your personal data, to
        object to or restrict processing, and to lodge a complaint with a
        supervisory authority. The export and erasure rights are built into the
        product (Settings → Data &amp; privacy); for anything else contact us
        at the address below.
      </p>

      <h2>8. Contact</h2>
      <p>
        Privacy questions and requests: <strong>legal@karworks.example</strong>.
        This address and the responsible legal entity will be finalized upon
        incorporation.
      </p>
    </>
  );
}
