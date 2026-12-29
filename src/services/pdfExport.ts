import { jsPDF } from 'jspdf';
import { BriefProject } from '../types/briefaura';

export function exportBlueprintToPdf(
  project: BriefProject,
  options?: { author?: string; includeEvidence?: boolean }
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 44;

  const ensureSpace = (needed = 48) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
      doc.setFillColor(17, 17, 17);
      doc.rect(0, 0, pageWidth, 8, 'F');
    }
  };

  const addSectionHeader = (label: string, rgb: [number, number, number]) => {
    ensureSpace(46);
    y += 10;
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(1.5);
    doc.rect(margin, y, maxWidth, 24, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(17, 17, 17);
    doc.text(label.toUpperCase(), margin + 10, y + 16);
    y += 34;
  };

  const addParagraph = (text: string | undefined, fontSize = 10, bold = false) => {
    const clean = String(text ?? '').trim();
    if (!clean) return;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(25, 25, 25);
    const lines = doc.splitTextToSize(clean, maxWidth);
    for (const line of lines) {
      ensureSpace(16);
      doc.text(line, margin, y);
      y += fontSize * 1.42;
    }
    y += 4;
  };

  const addBullets = (items: string[] | undefined) => {
    if (!Array.isArray(items) || items.length === 0) {
      addParagraph('None specified (TBC).', 9.5, false);
      return;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(25, 25, 25);
    for (const item of items) {
      const clean = String(item ?? '').trim();
      if (!clean) continue;
      const lines = doc.splitTextToSize(`• ${clean}`, maxWidth - 8);
      for (const line of lines) {
        ensureSpace(14);
        doc.text(line, margin + 6, y);
        y += 13.5;
      }
      y += 2;
    }
    y += 4;
  };

  // Header Banner
  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setFillColor(166, 217, 0);
  doc.rect(margin, 18, 12, 12, 'F');
  doc.setFillColor(255, 133, 0);
  doc.rect(margin + 15, 18, 12, 12, 'F');
  doc.setFillColor(57, 123, 255);
  doc.rect(margin + 30, 18, 12, 12, 'F');
  doc.setFillColor(255, 112, 181);
  doc.rect(margin + 45, 18, 12, 12, 'F');
  doc.setFillColor(255, 228, 94);
  doc.rect(margin + 60, 18, 12, 12, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('BRIEFAURA PROJECT BLUEPRINT', margin, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(220, 220, 220);
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(
    `Prepared by ${options?.author || 'BriefAura Studio'}  |  ${dateStr}`,
    margin,
    72
  );

  y = 112;
  const bp = project.blueprint;
  const titleText = bp?.projectTitle || project.title || 'Untitled Project';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(17, 17, 17);
  const titleLines = doc.splitTextToSize(titleText, maxWidth);
  for (const tl of titleLines) {
    ensureSpace(22);
    doc.text(tl, margin, y);
    y += 19;
  }
  y += 4;

  if (bp?.selectedScenarioName) {
    addParagraph(`Selected Delivery Path: ${bp.selectedScenarioName}`, 10, true);
  }

  addSectionHeader('01 / Executive Summary', [200, 244, 249]);
  addParagraph(
    bp?.executiveSummary || project.executiveTakeaway || project.rawDescription || 'Summary TBC.'
  );

  if (bp?.problemStatement || (bp?.objectives && bp.objectives.length > 0) || (bp?.targetUsers && bp.targetUsers.length > 0)) {
    addSectionHeader('02 / Problem Statement, Users & Objectives', [255, 228, 94]);
    if (bp?.problemStatement) addParagraph(bp.problemStatement);
    if (Array.isArray(bp?.targetUsers) && bp.targetUsers.length > 0) {
      addParagraph('Target Users', 10, true);
      addBullets(bp.targetUsers);
    }
    if (Array.isArray(bp?.objectives) && bp.objectives.length > 0) {
      addParagraph('Objectives', 10, true);
      addBullets(bp.objectives);
    }
  }

  const reqs = Array.isArray(project.requirements) ? project.requirements : [];
  if (reqs.length > 0) {
    addSectionHeader('03 / Requirement Discovery Matrix', [166, 217, 0]);
    const categories: Array<{ key: string; label: string }> = [
      { key: 'confirmed', label: 'Confirmed Requirements' },
      { key: 'inferred', label: 'Inferred Assumptions (Require Review)' },
      { key: 'missing', label: 'Missing Information (TBC)' },
      { key: 'conflicting', label: 'Conflicting Requirements' },
    ];
    for (const cat of categories) {
      const list = reqs.filter((r) => r.category === cat.key);
      if (list.length === 0) continue;
      addParagraph(`${cat.label} (${list.length})`, 10, true);
      addBullets(
        list.map((r) => {
          const status = (r.confirmationStatus || 'pending').toUpperCase();
          const vague = r.vagueTerms?.length ? ` [Vague: ${r.vagueTerms.join(', ')}]` : '';
          return options?.includeEvidence && r.evidence
            ? `${r.id} [${status} | ${r.priority}] ${r.title}${vague} — ${r.description} (Quote: "${r.evidence}")`
            : `${r.id} [${status} | ${r.priority}] ${r.title}${vague} — ${r.description}`;
        })
      );
    }
  }

  if (bp) {
    addSectionHeader('04 / Scope Boundaries', [255, 133, 0]);
    addParagraph('In Scope', 10, true);
    addBullets(bp.scopeIn);
    addParagraph('Explicit Scope Exclusions', 10, true);
    addBullets(bp.scopeOut);

    addSectionHeader('05 / Functional & Non-Functional Requirements', [57, 123, 255]);
    addParagraph('Functional', 10, true);
    addBullets(bp.functionalRequirements);
    addParagraph('Non-Functional', 10, true);
    addBullets(bp.nonFunctionalRequirements);

    if (Array.isArray(bp.constraintsAndDependencies) && bp.constraintsAndDependencies.length > 0) {
      addSectionHeader('06 / Constraints & Dependencies', [255, 112, 181]);
      addBullets(bp.constraintsAndDependencies);
    }

    addSectionHeader('07 / Architecture & User Flows', [255, 112, 181]);
    addParagraph(bp.architectureNotes || 'Architecture notes TBC.');
    if (Array.isArray(bp.suggestedStack) && bp.suggestedStack.length > 0) {
      addParagraph(`Suggested Stack: ${bp.suggestedStack.join(', ')}`, 9.5, true);
    }
    if (Array.isArray(bp.userFlows) && bp.userFlows.length > 0) {
      addBullets(bp.userFlows);
    }

    addSectionHeader('08 / Delivery Milestones', [255, 228, 94]);
    const milestones = Array.isArray(bp.milestones) ? bp.milestones : [];
    if (milestones.length === 0) {
      addParagraph('Milestones TBC.', 9.5, false);
    } else {
      for (const m of milestones) {
        addParagraph(`${m.phase || 'Phase'} (${m.duration || 'TBC'})`, 10, true);
        addBullets(m.deliverables);
      }
    }

    addSectionHeader('09 / Risks, Acceptance & Unresolved Questions (TBC)', [200, 244, 249]);
    const risks = Array.isArray(bp.risksAndMitigations) ? bp.risksAndMitigations : [];
    if (risks.length > 0) {
      addBullets(risks.map((r) => `Risk: ${r.risk} — Mitigation: ${r.mitigation}`));
    }
    addParagraph('Acceptance Criteria', 10, true);
    addBullets(bp.acceptanceCriteria);
  }

  // Always surface unresolved blueprint questions AND unanswered interview questions clearly marked [TBC]
  const questions = Array.isArray(project.questions) ? project.questions : [];
  const unansweredQs = questions.filter((q) => !q.answer || !q.answer.trim());
  const bpUnresolved = Array.isArray(bp?.unresolvedQuestions) ? bp.unresolvedQuestions : [];
  const allTbc = [
    ...bpUnresolved.map((q) => (q.toUpperCase().includes('TBC') ? q : `[TBC] ${q}`)),
    ...unansweredQs.map((q) => `[TBC] ${q.id}: ${q.question}`),
  ];
  if (allTbc.length > 0) {
    if (!bp) {
      addSectionHeader('Unresolved Questions (TBC)', [245, 34, 50]);
    } else {
      addParagraph('Unresolved Questions — Clearly Marked TBC', 10, true);
    }
    addBullets(allTbc);
  }

  const answered = questions.filter((q) => q.answer && q.answer.trim());
  if (answered.length > 0) {
    addSectionHeader('Appendix / Clarification Decisions', [240, 240, 240]);
    addBullets(answered.map((q) => `Q: ${q.question}  →  A: ${q.answer}`));
  }

  const alignment = Array.isArray(project.alignment) ? project.alignment : [];
  if (alignment.length > 0) {
    addSectionHeader('Appendix / Client–Developer Alignment', [255, 228, 94]);
    addBullets(
      alignment.map(
        (a) =>
          `${a.topic}: Client expects "${a.clientExpectation}" | Dev hears "${a.developerInterpretation}" → Agreed: ${a.agreedResolution}`
      )
    );
  }

  // Footer page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `BriefAura — From Messy Ideas to Clear Projects   |   Page ${i} of ${totalPages}`,
      margin,
      pageHeight - 22
    );
  }

  const slug = (bp?.projectTitle || project.title || 'briefaura-blueprint')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'briefaura-blueprint';
  doc.save(`${slug}-blueprint.pdf`);
}

export function blueprintToMarkdown(project: BriefProject): string {
  const bp = project.blueprint;
  if (!bp) {
    return `# ${project.title}\n\n${project.rawDescription}`;
  }
  const questions = Array.isArray(project.questions) ? project.questions : [];
  const unresolved = [
    ...(Array.isArray(bp.unresolvedQuestions) ? bp.unresolvedQuestions : []).map((q) =>
      q.toUpperCase().includes('TBC') ? q : `[TBC] ${q}`
    ),
    ...questions
      .filter((q) => !q.answer || !q.answer.trim())
      .map((q) => `[TBC] ${q.id}: ${q.question}`),
  ];

  const lines: string[] = [
    `# ${bp.projectTitle || project.title}`,
    '',
    `> Generated with BriefAura — From Messy Ideas to Clear Projects.`,
    '',
    `## Executive Summary`,
    bp.executiveSummary || '',
    '',
    `## Problem Statement`,
    bp.problemStatement || '',
    '',
    `## Objectives`,
    ...(Array.isArray(bp.objectives) ? bp.objectives : []).map((x) => `- ${x}`),
    '',
    `## Target Users`,
    ...(Array.isArray(bp.targetUsers) ? bp.targetUsers : []).map((x) => `- ${x}`),
    '',
    `## In Scope`,
    ...(Array.isArray(bp.scopeIn) ? bp.scopeIn : []).map((x) => `- ${x}`),
    '',
    `## Out of Scope`,
    ...(Array.isArray(bp.scopeOut) ? bp.scopeOut : []).map((x) => `- ${x}`),
    '',
    `## Functional Requirements`,
    ...(Array.isArray(bp.functionalRequirements) ? bp.functionalRequirements : []).map((x) => `- ${x}`),
    '',
    `## Non-Functional Requirements`,
    ...(Array.isArray(bp.nonFunctionalRequirements) ? bp.nonFunctionalRequirements : []).map((x) => `- ${x}`),
    '',
    `## Constraints & Dependencies`,
    ...(Array.isArray(bp.constraintsAndDependencies) ? bp.constraintsAndDependencies : []).map((x) => `- ${x}`),
    '',
    `## User Flows`,
    ...(Array.isArray(bp.userFlows) ? bp.userFlows : []).map((x, idx) => `${idx + 1}. ${x}`),
    '',
    `## Architecture Notes`,
    bp.architectureNotes || '',
    '',
    `**Suggested Stack:** ${(Array.isArray(bp.suggestedStack) ? bp.suggestedStack : []).join(', ')}`,
    '',
    `## Milestones`,
    ...(Array.isArray(bp.milestones) ? bp.milestones : []).flatMap((m) => [
      `### ${m.phase} (${m.duration})`,
      ...(Array.isArray(m.deliverables) ? m.deliverables : []).map((d) => `- ${d}`),
      '',
    ]),
    `## Risks & Mitigations`,
    ...(Array.isArray(bp.risksAndMitigations) ? bp.risksAndMitigations : []).map(
      (r) => `- **${r.risk}** — ${r.mitigation}`
    ),
    '',
    `## Acceptance Criteria`,
    ...(Array.isArray(bp.acceptanceCriteria) ? bp.acceptanceCriteria : []).map((a) => `- [ ] ${a}`),
    ...(unresolved.length > 0
      ? ['', `## Unresolved Questions (TBC)`, ...unresolved.map((u) => `- ${u}`)]
      : []),
  ];
  return lines.join('\n');
}
