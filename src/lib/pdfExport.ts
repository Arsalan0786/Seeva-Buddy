import { jsPDF } from 'jspdf';
import type { ReferralRecord, TriageAssessmentRecord } from '../types/clinical';

/**
 * Generates a structured, print-ready Hospital Maternal Emergency Referral PDF.
 * Explicitly separates Reported Symptoms, Extracted Measurements, and Clinician-Confirmed Findings.
 */
export function downloadReferralPdf(
  referral: ReferralRecord,
  assessment?: TriageAssessmentRecord | null,
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const maxWidth = 507;
  let y = 48;

  const addLine = (text: string, opts?: { bold?: boolean; size?: number; color?: [number, number, number] }) => {
    const size = opts?.size ?? 10;
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    if (opts?.color) {
      doc.setTextColor(opts.color[0], opts.color[1], opts.color[2]);
    } else {
      doc.setTextColor(15, 23, 42);
    }
    const wrapped = doc.splitTextToSize(text, maxWidth);
    if (y + wrapped.length * (size + 4) > 780) {
      doc.addPage();
      y = 48;
    }
    doc.text(wrapped, margin, y);
    y += wrapped.length * (size + 4) + 4;
  };

  const addDivider = () => {
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, margin + maxWidth, y);
    y += 14;
  };

  // Header
  addLine('SEEVA BUDDY', { bold: true, size: 15, color: [29, 78, 216] });
  addLine('Structured Hospital Referral Note (Clinical Decision Support Workflow Document)', {
    size: 10,
    color: [71, 85, 105],
  });
  addDivider();

  // Triage Category Banner
  const catColor: [number, number, number] =
    referral.triageCategory === 'EMERGENCY'
      ? [185, 28, 28]
      : referral.triageCategory === 'URGENT'
        ? [194, 65, 12]
        : [30, 64, 175];
  addLine(`TRIAGE WORKFLOW CATEGORY: ${referral.triageCategory.replace(/_/g, ' ')}`, {
    bold: true,
    size: 12,
    color: catColor,
  });
  addLine(`Referral ID: ${referral.id}  |  Status: ${referral.status}  |  Generated: ${new Date(referral.createdAt).toLocaleString()}`, {
    size: 9,
    color: [71, 85, 105],
  });
  y += 4;

  // Core Patient & Facility Metadata
  addLine('1. PATIENT & FACILITY OVERVIEW', { bold: true, size: 11 });
  addLine(`Patient ID: ${referral.patientCode} (${referral.patientName})`);
  addLine(`Gestational Age: ${referral.gestationalAgeWeeks != null ? `${referral.gestationalAgeWeeks} weeks` : 'Unconfirmed — Verify clinically'}`);
  addLine(`Referring Facility: ${referral.referringFacility}`);
  addLine(`Destination Hospital: ${referral.destinationHospital}`);
  addLine(`Referring Healthcare Worker: ${referral.responsibleWorker}`);
  addDivider();

  addLine('2. REASON FOR REFERRAL', { bold: true, size: 11 });
  addLine(referral.reasonForReferral);
  y += 4;

  addLine('3. REPORTED SYMPTOMS & PRESENTING COMPLAINTS (VOICE / HISTORY)', { bold: true, size: 11 });
  addLine(referral.presentingComplaints || 'No presenting complaints recorded.');
  if (assessment?.voiceData?.originalTranscript) {
    addLine(`Original Verbatim Transcript (${assessment.voiceData.languageDetected}): "${assessment.voiceData.originalTranscript}"`, {
      size: 9,
      color: [71, 85, 105],
    });
  }
  y += 4;

  addLine('4. EXTRACTED VITAL SIGNS & ANTENATAL MEASUREMENTS (WITH PROVENANCE)', { bold: true, size: 11 });
  addLine(referral.vitalSignsSummary);
  if (referral.relevantHistory) {
    addLine(`Relevant Antenatal History: ${referral.relevantHistory}`);
  }
  if (assessment?.missingInformation?.length) {
    addLine(`Missing / Unverified Data: ${assessment.missingInformation.join('; ')}`, {
      color: [180, 83, 9],
    });
  }
  y += 4;

  addLine('5. DETERMINISTIC DANGER SIGN CHECKLIST & EVIDENCE VERIFICATION', { bold: true, size: 11 });
  for (const ds of referral.dangerSignsSummary) {
    addLine(`- ${ds}`);
  }
  if (referral.supportingEvidenceSummary.length > 0) {
    addLine('Supporting Verbatim Evidence:', { bold: true, size: 10 });
    for (const ev of referral.supportingEvidenceSummary) {
      addLine(`  * ${ev}`, { size: 9, color: [51, 65, 85] });
    }
  }
  y += 4;

  addLine('6. CLINICIAN-CONFIRMED NOTES & HANDOFF STATUS', { bold: true, size: 11 });
  addLine(
    referral.clinicianConfirmedNotes ||
      'No separate clinician confirmation note entered yet; all AI-extracted items require receiving Medical Officer confirmation.',
  );
  if (referral.followUpNotes) {
    addLine(`Receiving Hospital Follow-up: ${referral.followUpNotes}`);
  }
  addDivider();

  addLine(
    'CLINICAL SAFETY NOTICE: This document is a structured triage workflow aid and NOT an automated medical diagnosis. AI-extracted measurements and transcripts must be confirmed clinically by a qualified healthcare professional.',
    { size: 8, color: [100, 116, 139] },
  );

  doc.save(`Maternal_Referral_${referral.patientCode}_${referral.id.slice(-5)}.pdf`);
}
