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
      // Thin retro top stripe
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

  const addParagraph = (text: string, fontSize = 10, bold = false) => {
    if (!text) return;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(25, 25, 25);
    const lines = doc.splitTextToSize(text, maxWidth);
    for (const line of lines) {
      ensureSpace(16);
      doc.text(line, margin, y);
      y += fontSize * 1.42;
    }
    y += 4;
  };

  const addBullets = (items: string[]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(25, 25, 25);
    for (const item of items) {
      const lines = doc.splitTextToSize(`• ${item}`, maxWidth - 8);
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

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(17, 17, 17);
  doc.text(bp?.projectTitle || project.title, margin, y);
  y += 18;

  if (bp?.selectedScenarioName) {
    addParagraph(`Selected Delivery Path: ${bp.selectedScenarioName}`, 10, true);
  }

  addSectionHeader('01 / Executive Summary', [200, 244, 249]);
  addParagraph(bp?.executiveSummary || project.executiveTakeaway || project.rawDescription);

  if (bp?.problemStatement) {
    addSectionHeader('02 / Problem Statement & Objectives', [255, 228, 94]);
    addParagraph(bp.problemStatement);
    if (bp.objectives.length > 0) {
      addBullets(bp.objectives);
    }
  }

  if (project.requirements.length > 0) {
    addSectionHeader('03 / Requirement Discovery Matrix', [166, 217, 0]);
    const categories: Array<{ key: string; label: string }> = [
      { key: 'confirmed', label: 'Confirmed Requirements' },
      { key: 'inferred', label: 'Inferred Assumptions' },
      { key: 'missing', label: 'Missing Information' },
      { key: 'conflicting', label: 'Conflicting Requirements' },
    ];
    for (const cat of categories) {
      const list = project.requirements.filter((r) => r.category === cat.key);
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

    if (bp.constraintsAndDependencies && bp.constraintsAndDependencies.length > 0) {
      addSectionHeader('06 / Constraints & Dependencies', [255, 112, 181]);
      addBullets(bp.constraintsAndDependencies);
    }

    addSectionHeader('07 / Architecture & User Flows', [255, 112, 181]);
    addParagraph(bp.architectureNotes);
    if (bp.suggestedStack.length > 0) {
      addParagraph(`Suggested Stack: ${bp.suggestedStack.join(', ')}`, 9.5, true);
    }
    if (bp.userFlows.length > 0) {
      addBullets(bp.userFlows);
    }

    addSectionHeader('08 / Delivery Milestones', [255, 228, 94]);
    for (const m of bp.milestones) {
      addParagraph(`${m.phase} (${m.duration})`, 10, true);
      addBullets(m.deliverables);
    }

    addSectionHeader('09 / Risks, Acceptance & Unresolved Questions', [200, 244, 249]);
    addBullets(bp.risksAndMitigations.map((r) => `Risk: ${r.risk} — Mitigation: ${r.mitigation}`));
    addParagraph('Acceptance Criteria', 10, true);
    addBullets(bp.acceptanceCriteria);
    if (bp.unresolvedQuestions && bp.unresolvedQuestions.length > 0) {
      addParagraph('Unresolved Questions', 10, true);
      addBullets(bp.unresolvedQuestions);
    }
  }

  const answered = project.questions.filter((q) => q.answer && q.answer.trim());
  if (answered.length > 0) {
    addSectionHeader('Appendix / Clarification Decisions', [240, 240, 240]);
    addBullets(answered.map((q) => `Q: ${q.question}  →  A: ${q.answer}`));
  }

  if (project.alignment.length > 0) {
    addSectionHeader('Appendix / Client–Developer Alignment', [255, 228, 94]);
    addBullets(
      project.alignment.map(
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
    .replace(/^-|-$/g, '');
  doc.save(`${slug}-blueprint.pdf`);
}

export function blueprintToMarkdown(project: BriefProject): string {
  const bp = project.blueprint;
  if (!bp) {
    return `# ${project.title}\n\n${project.rawDescription}`;
  }
  const lines: string[] = [
    `# ${bp.projectTitle}`,
    '',
    `> Generated with BriefAura — From Messy Ideas to Clear Projects.`,
    '',
    `## Executive Summary`,
    bp.executiveSummary,
    '',
    `## Problem Statement`,
    bp.problemStatement,
    '',
    `## Objectives`,
    ...bp.objectives.map((x) => `- ${x}`),
    '',
    `## Target Users`,
    ...bp.targetUsers.map((x) => `- ${x}`),
    '',
    `## In Scope`,
    ...bp.scopeIn.map((x) => `- ${x}`),
    '',
    `## Out of Scope`,
    ...bp.scopeOut.map((x) => `- ${x}`),
    '',
    `## Functional Requirements`,
    ...bp.functionalRequirements.map((x) => `- ${x}`),
    '',
    `## Non-Functional Requirements`,
    ...bp.nonFunctionalRequirements.map((x) => `- ${x}`),
    '',
    `## User Flows`,
    ...bp.userFlows.map((x, idx) => `${idx + 1}. ${x}`),
    '',
    `## Architecture Notes`,
    bp.architectureNotes,
    '',
    `**Suggested Stack:** ${bp.suggestedStack.join(', ')}`,
    '',
    `## Milestones`,
    ...bp.milestones.flatMap((m) => [
      `### ${m.phase} (${m.duration})`,
      ...m.deliverables.map((d) => `- ${d}`),
      '',
    ]),
    `## Risks & Mitigations`,
    ...bp.risksAndMitigations.map((r) => `- **${r.risk}** — ${r.mitigation}`),
    '',
    `## Acceptance Criteria`,
    ...bp.acceptanceCriteria.map((a) => `- [ ] ${a}`),
  ];
  return lines.join('\n');
}
