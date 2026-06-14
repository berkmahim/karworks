import { Injectable } from '@nestjs/common';
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer';
import React from 'react';
import {
  RecruiterCandidateDetailDto,
  RecruiterStageScorecardDto,
} from './dto/recruiter-candidate-detail.dto';

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontFamily: 'Helvetica',
    backgroundColor: '#f8fafc',
    color: '#111827',
  },
  brand: {
    fontSize: 10,
    color: '#047857',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 18,
  },
  header: {
    borderBottom: '1 solid #d1d5db',
    paddingBottom: 18,
    marginBottom: 18,
  },
  title: { fontSize: 24, fontWeight: 700, marginBottom: 8 },
  muted: { fontSize: 10, color: '#6b7280' },
  score: { fontSize: 28, fontWeight: 700, color: '#047857' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  card: {
    backgroundColor: '#ffffff',
    border: '1 solid #e5e7eb',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  stageTitle: { fontSize: 14, fontWeight: 700, marginBottom: 4 },
  sectionLabel: {
    fontSize: 9,
    fontWeight: 700,
    color: '#374151',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  body: { fontSize: 10, lineHeight: 1.45, color: '#374151' },
  listItem: { fontSize: 10, lineHeight: 1.35, marginBottom: 4 },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 5,
  },
  skillName: { width: 120, fontSize: 9, color: '#4b5563' },
  barTrack: { flex: 1, height: 6, borderRadius: 4, backgroundColor: '#e5e7eb' },
  barFill: { height: 6, borderRadius: 4, backgroundColor: '#10b981' },
  skillScore: { width: 26, fontSize: 9, textAlign: 'right' },
});

const STAGE_LABELS: Record<string, string> = {
  HR: 'HR',
  TECHNICAL: 'Technical',
  AI_USAGE: 'AI Usage',
  ENGLISH_PROFICIENCY: 'English Proficiency',
  LIVE_CODING: 'Live Coding',
  SYSTEM_DESIGN: 'Architecture',
};

/**
 * Renders recruiter scorecards into branded PDF buffers. The PDF uses
 * `@react-pdf/renderer` primitives rather than browser screenshots, so it is
 * deterministic in CI and does not require Chromium in production containers.
 */
@Injectable()
export class PdfService {
  /**
   * Render one candidate scorecard into a PDF buffer.
   */
  async renderCandidateScorecard(
    detail: RecruiterCandidateDetailDto,
  ): Promise<Buffer> {
    const document = React.createElement(ScorecardDocument, {
      candidates: [detail],
    }) as React.ReactElement<React.ComponentProps<typeof Document>>;
    return renderToBuffer(document);
  }

  /**
   * Render several candidate scorecards into one multi-page PDF buffer.
   */
  async renderCandidateScorecards(
    details: RecruiterCandidateDetailDto[],
  ): Promise<Buffer> {
    const document = React.createElement(ScorecardDocument, {
      candidates: details,
    }) as React.ReactElement<React.ComponentProps<typeof Document>>;
    return renderToBuffer(document);
  }
}

function ScorecardDocument({
  candidates,
}: {
  candidates: RecruiterCandidateDetailDto[];
}) {
  return React.createElement(
    Document,
    null,
    candidates.map((candidate) =>
      React.createElement(ScorecardPage, {
        key: candidate.sequentialInterviewId,
        candidate,
      }),
    ),
  );
}

function ScorecardPage({
  candidate,
}: {
  candidate: RecruiterCandidateDetailDto;
}) {
  return React.createElement(
    Page,
    { size: 'A4', style: styles.page },
    React.createElement(Text, { style: styles.brand }, 'Karworks scorecard'),
    React.createElement(
      View,
      { style: styles.header },
      React.createElement(
        View,
        { style: styles.row },
        React.createElement(
          View,
          null,
          React.createElement(
            Text,
            { style: styles.title },
            candidate.candidateLabel,
          ),
          React.createElement(
            Text,
            { style: styles.muted },
            [
              candidate.jobTitle ? `Applied to ${candidate.jobTitle}` : null,
              candidate.targetRole ?? 'No target role',
              candidate.difficulty,
              candidate.status,
            ]
              .filter(Boolean)
              .join(' · '),
          ),
        ),
        React.createElement(
          View,
          null,
          React.createElement(Text, { style: styles.muted }, 'Overall'),
          React.createElement(
            Text,
            { style: styles.score },
            candidate.overallScore === null
              ? '—'
              : `${candidate.overallScore}/100`,
          ),
        ),
      ),
    ),
    candidate.stages.length === 0
      ? React.createElement(
          Text,
          { style: styles.body },
          'No stages have been scored yet.',
        )
      : candidate.stages.map((stage) =>
          React.createElement(StageSection, {
            key: `${candidate.sequentialInterviewId}-${stage.category}`,
            stage,
          }),
        ),
  );
}

function StageSection({ stage }: { stage: RecruiterStageScorecardDto }) {
  return React.createElement(
    View,
    { style: styles.card },
    React.createElement(
      View,
      { style: styles.row },
      React.createElement(
        View,
        null,
        React.createElement(
          Text,
          { style: styles.stageTitle },
          STAGE_LABELS[stage.category] ?? stage.category,
        ),
        React.createElement(Text, { style: styles.muted }, stage.status),
      ),
      React.createElement(
        Text,
        { style: styles.stageTitle },
        stage.score === null ? '—' : `${stage.score}/100`,
      ),
    ),
    stage.skillRatings.length > 0
      ? React.createElement(
          View,
          { style: { marginTop: 12 } },
          React.createElement(
            Text,
            { style: styles.sectionLabel },
            'Skill ratings',
          ),
          stage.skillRatings.map((rating) =>
            React.createElement(
              View,
              { key: rating.skill, style: styles.skillRow },
              React.createElement(
                Text,
                { style: styles.skillName },
                rating.skill,
              ),
              React.createElement(
                View,
                { style: styles.barTrack },
                React.createElement(View, {
                  style: [
                    styles.barFill,
                    { width: `${Math.max(0, Math.min(100, rating.score))}%` },
                  ],
                }),
              ),
              React.createElement(
                Text,
                { style: styles.skillScore },
                rating.score,
              ),
            ),
          ),
        )
      : null,
    stage.pros.length > 0
      ? React.createElement(BulletList, {
          title: 'Strengths',
          items: stage.pros,
        })
      : null,
    stage.cons.length > 0
      ? React.createElement(BulletList, {
          title: 'Areas to improve',
          items: stage.cons,
        })
      : null,
    stage.detailedFeedback
      ? React.createElement(
          View,
          { style: { marginTop: 10 } },
          React.createElement(
            Text,
            { style: styles.sectionLabel },
            'Detailed feedback',
          ),
          React.createElement(
            Text,
            { style: styles.body },
            stage.detailedFeedback,
          ),
        )
      : null,
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return React.createElement(
    View,
    { style: { marginTop: 10 } },
    React.createElement(Text, { style: styles.sectionLabel }, title),
    items.map((item, index) =>
      React.createElement(
        Text,
        { key: `${title}-${index}`, style: styles.listItem },
        `• ${item}`,
      ),
    ),
  );
}
