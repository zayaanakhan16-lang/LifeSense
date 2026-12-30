import type { CountryEmergency, RankedFacility, RouteResult, SearchOrigin } from '../types';
import type { ConditionId } from '../types';
import { FIRST_AID_SOURCES } from '../data/firstaid';
import { capabilityLabel } from '../data/capabilities';
import { EMERGENCY_DATA } from './emergency';

export interface PdfPayload {
  origin: SearchOrigin;
  condition: ConditionId;
  emergency: CountryEmergency;
  ranked: RankedFacility[];
  firstAid: string;
  route?: RouteResult;
  mapSnapshot?: string;
  generatedAt?: Date;
}

const C = {
  cream: [250, 247, 240] as const,
  white: [255, 255, 255] as const,
  navy: [11, 44, 89] as const,
  blue: [20, 120, 232] as const,
  tint: [234, 243, 255] as const,
  muted: [91, 107, 130] as const,
  hairline: [237, 231, 218] as const,
  success: [14, 143, 77] as const,
  warn: [180, 83, 9] as const,
};

export async function exportSummaryPdf(payload: PdfPayload): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const generated = payload.generatedAt ?? new Date();

  const paintPage = () => {
    doc.setFillColor(...C.cream);
    doc.rect(0, 0, pageW, pageH, 'F');
  };

  paintPage();
  doc.setFillColor(...C.navy);
  doc.rect(0, 0, pageW, 86, 'F');
  doc.setFillColor(...C.blue);
  doc.roundedRect(margin, 22, 40, 40, 10, 10, 'F');
  doc.setFillColor(...C.white);
  doc.rect(margin + 17, 29, 6, 26, 'F');
  doc.rect(margin + 7, 39, 26, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.white);
  doc.setFontSize(22);
  doc.text('LifeSense', margin + 54, 44);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Right hospital. Right route. Right now.', margin + 54, 61);
  doc.setFontSize(8);
  doc.text('EMERGENCY HOSPITAL SUMMARY', pageW - margin, 44, { align: 'right' });
  doc.text(generated.toISOString().slice(0, 16).replace('T', ' '), pageW - margin, 59, { align: 'right' });

  let y = 116;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...C.navy);
  doc.text('Situation', margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...C.muted);
  const situation = [
    `Condition: ${payload.condition}`,
    `Search origin: ${payload.origin.label}`,
    `Emergency number: ${payload.emergency.name} ${payload.emergency.general}`,
    `Ambulance number: ${payload.emergency.ambulance}`,
    `Facilities ranked: ${payload.ranked.length}`,
  ].join('\n');
  doc.text(doc.splitTextToSize(situation, pageW - margin * 2), margin, y);
  y += 66;

  doc.setDrawColor(...C.hairline);
  doc.setLineWidth(1);
  doc.line(margin, y, pageW - margin, y);
  y += 20;

  const best = payload.ranked.find((facility) => facility.rank === 'best') ?? payload.ranked[0];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...C.navy);
  doc.text('Best match', margin, y);
  y += 18;
  if (best) {
    doc.setFillColor(...C.white);
    doc.roundedRect(margin, y, pageW - margin * 2, 96, 12, 12, 'F');
    doc.setFontSize(13);
    doc.setTextColor(...C.navy);
    doc.text(best.name, margin + 14, y + 24, { maxWidth: pageW - margin * 2 - 28 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...C.muted);
    doc.text(best.address ?? 'Address not published', margin + 14, y + 40, { maxWidth: pageW - margin * 2 - 28 });
    doc.text(
      `Estimated ${Math.round(best.etaMin)} min  |  ${best.distanceKm?.toFixed(1)} km  |  Evidence: ${best.evidence.replaceAll('_', ' ')}`,
      margin + 14,
      y + 58,
    );
    doc.text(
      `Capabilities: ${best.capabilities.map((capability) => capabilityLabel(capability, 'en')).join(', ') || 'none documented'}`,
      margin + 14,
      y + 72,
      { maxWidth: pageW - margin * 2 - 28 },
    );
    doc.text(`Phone: ${best.phone ?? 'not published'}  |  Verify by call`, margin + 14, y + 86);
    y += 112;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...C.muted);
    doc.text('No facility was ranked when this report was generated.', margin, y);
    y += 28;
  }

  if (payload.mapSnapshot && payload.mapSnapshot.startsWith('data:image')) {
    try {
      doc.addImage(payload.mapSnapshot, 'PNG', margin, y, pageW - margin * 2, 160, undefined, 'FAST');
      y += 174;
    } catch {
      // Snapshot is optional; never block the PDF.
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...C.navy);
  doc.text('Top ranked facilities', margin, y);
  y += 16;
  for (const facility of payload.ranked.slice(0, 3)) {
    if (y > pageH - 60) break;
    doc.setFillColor(...C.white);
    doc.roundedRect(margin, y, pageW - margin * 2, 44, 8, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...C.navy);
    doc.text(facility.name, margin + 10, y + 15, { maxWidth: pageW - margin * 2 - 140 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...C.muted);
    doc.text(
      `${facility.rank.toUpperCase()}  |  ${Math.round(facility.etaMin)} min  |  ${facility.evidence.replaceAll('_', ' ')}`,
      margin + 10,
      y + 31,
    );
    doc.text(`${facility.phone ?? 'no public phone'}`, pageW - margin - 10, y + 31, { align: 'right' });
    y += 52;
  }

  doc.addPage();
  paintPage();
  doc.setFillColor(...C.navy);
  doc.rect(0, 0, pageW, 52, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...C.white);
  doc.text('First aid and sources', margin, 32);
  y = 82;
  doc.setFontSize(12);
  doc.setTextColor(...C.navy);
  doc.text('First aid while help is coming', margin, y);
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...C.muted);
  const firstAidLines = doc.splitTextToSize(payload.firstAid, pageW - margin * 2);
  doc.text(firstAidLines, margin, y);
  y += firstAidLines.length * 13 + 12;

  doc.setFontSize(9);
  doc.setTextColor(...C.warn);
  const warn = doc.splitTextToSize(
    'Guidance based on ERC 2025 and ILCOR 2025 recommendations. This is not a diagnosis. Follow dispatcher instructions.',
    pageW - margin * 2,
  );
  doc.text(warn, margin, y);
  y += warn.length * 11 + 18;

  doc.setDrawColor(...C.hairline);
  doc.line(margin, y, pageW - margin, y);
  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...C.navy);
  doc.text('Sources and disclaimer', margin, y);
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...C.muted);
  const sources = [
    'Facilities: Google Places (New) when a restricted key is configured, otherwise OpenStreetMap Overpass.',
    'Routing: Google Routes traffic-aware ETA when configured, otherwise OSRM with a deterministic time-of-day and weather model.',
    'Weather adjustment: Open-Meteo. Map tiles: CARTO / OpenStreetMap. Satellite: Esri World Imagery.',
    `Emergency numbers dataset: ${EMERGENCY_DATA.meta.count} country and territory entries, updated ${EMERGENCY_DATA.meta.updated}. Verify locally.`,
    ...FIRST_AID_SOURCES.map((source) => `${source.label}: ${source.url}`),
  ];
  const sourceLines = doc.splitTextToSize(sources.map((line) => `- ${line}`).join('\n'), pageW - margin * 2);
  doc.text(sourceLines, margin, y);
  y += sourceLines.length * 11 + 16;

  const disclaimer = doc.splitTextToSize(
    'Modeled or traffic-aware ETA depends on the configured routing provider. Capability comes from public tags, Google types or name inference. Call the facility to verify beds, blood and specialists. This is not medical advice.',
    pageW - margin * 2,
  );
  doc.setTextColor(...C.navy);
  doc.text(disclaimer, margin, y);
  y += disclaimer.length * 11 + 20;
  doc.setFontSize(8);
  doc.setTextColor(...C.muted);
  doc.text(`Generated by LifeSense. Report language: English. ${generated.toISOString().slice(0, 10)}`, margin, pageH - 30);

  doc.save(`LifeSense-summary-${generated.toISOString().slice(0, 10)}.pdf`);
}
