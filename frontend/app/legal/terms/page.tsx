import type { Metadata } from "next";

/*
 * ⚠️ TEMPLATE — accurate to the product's actual behaviour, but NOT yet
 * reviewed by qualified counsel, and the operating company does not yet
 * exist as a legal entity. Before public launch: insert entity details,
 * choose governing law, and have counsel review.
 */

export const metadata: Metadata = {
  title: "Terms of Service — Karworks",
  description:
    "The agreement governing use of the Karworks AI interview practice and recruiting platform.",
};

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p>
        <strong>Last updated: June 2026.</strong> These terms govern your use
        of Karworks, an AI-assisted interview practice platform for candidates
        and a structured interview pipeline for recruiting teams. By creating
        an account you agree to them. The contracting legal entity will be
        inserted here upon incorporation.
      </p>

      <h2>1. The service</h2>
      <p>
        Karworks provides AI-led practice interviews (voice, technical, HR and
        coding), AI-generated evaluations and learning plans for candidates;
        and job postings, candidate pipelines, evaluations, and exports for
        recruiter organizations.
      </p>

      <h2>2. Accounts and organizations</h2>
      <ul>
        <li>
          You must provide accurate information and keep your credentials
          secure. Authentication is operated by Clerk.
        </li>
        <li>
          Recruiter accounts act within an organization; the organization is
          responsible for its members&rsquo; actions and for its candidates&rsquo;
          data handling choices (retention, transcript visibility, exports).
        </li>
        <li>You must be at least 16 years old to use Karworks.</li>
      </ul>

      <h2>3. Credits</h2>
      <ul>
        <li>
          Platform actions (starting interviews, CV analysis, and similar)
          consume credits from your wallet. Costs are shown before you start.
        </li>
        <li>
          Credits currently come from signup grants and coupon codes; they have
          no cash value, are non-transferable, and may not be resold. Paid
          credit purchases are not yet offered; when they are, these terms will
          be updated with refund terms first.
        </li>
      </ul>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>
          No attempting to access another tenant&rsquo;s data, to probe, or to
          overload the service.
        </li>
        <li>
          No impersonation: interviews must be completed by the account holder
          who will be evaluated. Recruiters may flag suspected impersonation.
        </li>
        <li>
          No submitting malicious code to the coding sandbox beyond the
          exercise&rsquo;s scope.
        </li>
        <li>No scraping or bulk-extracting other users&rsquo; data.</li>
      </ul>

      <h2>5. AI-generated content</h2>
      <p>
        Evaluations, scores, feedback, and generated interview plans are
        produced by AI models and can be wrong, incomplete, or inconsistent.
        They are decision <em>support</em>, not decisions. The{" "}
        <a href="/legal/ai-disclosure">AI disclosure</a> page is part of these
        terms. Recruiters agree to the human-review obligations described
        there, including not using Karworks scores as the sole basis for an
        employment decision.
      </p>

      <h2>6. Your content</h2>
      <p>
        You retain ownership of what you upload (CVs, answers, code). You grant
        us the licence needed to operate the service: storing, processing, and
        sharing it with the AI sub-processors listed in the{" "}
        <a href="/legal/privacy">privacy policy</a>, and with recruiters whose
        job pipeline you join. Your private practice sessions stay private to
        you.
      </p>

      <h2>7. Availability and changes</h2>
      <p>
        The service is provided &ldquo;as is&rdquo; without warranties of
        uninterrupted availability. We may change or discontinue features; if a
        change materially reduces what your remaining credits can do, we will
        provide reasonable notice.
      </p>

      <h2>8. Liability</h2>
      <p>
        To the maximum extent permitted by law, our liability is limited to the
        amount you paid for the service in the twelve months before the claim.
        Nothing in these terms excludes liability that cannot lawfully be
        excluded.
      </p>

      <h2>9. Termination</h2>
      <p>
        You can delete your account at any time (see the privacy policy for
        what deletion does). We may suspend accounts that violate these terms,
        with notice where practicable.
      </p>

      <h2>10. Governing law and contact</h2>
      <p>
        Governing law and venue will be specified upon incorporation. Contact:{" "}
        <strong>legal@karworks.example</strong>.
      </p>
    </>
  );
}
