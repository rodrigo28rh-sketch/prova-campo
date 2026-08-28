import jsPDF from 'jspdf';
import { CapturedEvidence, ProjectWorkspace } from '../types';
import { NICHE_CONFIGS } from '../data/mockData';
import { isNativeDevice, shareBase64File, shareTextFile } from './nativeDevice';

function sourceLabel(item: CapturedEvidence): string {
  if (item.captureSource === 'camera') return 'CAPTURA DE CAMPO';
  if (item.captureSource === 'imported') return 'IMAGEM IMPORTADA';
  return 'REGISTRO LEGADO / DEMONSTRAÇÃO';
}

function fitImage(doc: jsPDF, dataUrl: string, x: number, y: number, maxW: number, maxH: number) {
  try {
    const props = doc.getImageProperties(dataUrl);
    const ratio = Math.min(maxW / props.width, maxH / props.height);
    const w = props.width * ratio;
    const h = props.height * ratio;
    doc.addImage(dataUrl, props.fileType || 'JPEG', x + (maxW - w) / 2, y + (maxH - h) / 2, w, h, undefined, 'FAST');
  } catch {
    doc.setDrawColor(203, 213, 225);
    doc.rect(x, y, maxW, maxH);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Imagem indisponível para incorporação no PDF.', x + 5, y + 10);
  }
}

export async function generatePdfReport(
  project: ProjectWorkspace,
  evidences: CapturedEvidence[],
  reportType: 'rdo' | 'laudo' | 'ponto' | 'entregas' | 'completo',
  customTitle?: string,
  signatureData?: string | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const titles = {
    rdo: 'RDO - RELATÓRIO DIÁRIO DE OBRA E REGISTRO FOTOGRÁFICO',
    laudo: 'RELATÓRIO TÉCNICO FOTOGRÁFICO DE VISTORIA',
    ponto: 'RELATÓRIO DE PRESENÇA EM CAMPO',
    entregas: 'RELATÓRIO DE COMPROVAÇÃO DE ENTREGAS (POD)',
    completo: 'DOSSIÊ CONSOLIDADO DE REGISTROS DE CAMPO',
  };
  const finalTitle = customTitle || titles[reportType];

  // Capa / resumo
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, margin, contentWidth, 30, 'F');
  doc.setTextColor(16, 185, 129);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PROVA CAMPO • REGISTROS COM INTEGRIDADE SHA-256 LOCAL', margin + 6, margin + 9);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(finalTitle, margin + 6, margin + 20);

  let y = margin + 38;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.rect(margin, y, contentWidth, 43, 'FD');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('PROJETO:', margin + 5, y + 8);
  doc.text('CLIENTE:', margin + 5, y + 17);
  doc.text('ENDEREÇO BASE:', margin + 5, y + 26);
  doc.text('RESPONSÁVEL:', margin + 5, y + 35);
  doc.setFont('helvetica', 'normal');
  doc.text(project.name || 'Não informado', margin + 40, y + 8);
  doc.text(project.client || 'Não informado', margin + 40, y + 17);
  doc.text((project.address || 'Não informado').slice(0, 85), margin + 40, y + 26);
  doc.text(project.leadEngineer || 'Não informado', margin + 40, y + 35);

  y += 51;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`RESUMO: ${evidences.length} REGISTRO(S)`, margin, y);
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const cameraCount = evidences.filter((e) => e.captureSource === 'camera').length;
  const importedCount = evidences.filter((e) => e.captureSource === 'imported').length;
  const gpsCount = evidences.filter((e) => e.gpsVerified).length;
  doc.text(`Capturas de campo: ${cameraCount} • Importadas: ${importedCount} • Com GPS validado no dispositivo: ${gpsCount}`, margin, y);
  y += 7;
  doc.text('Observação: horário baseado no relógio do dispositivo. Não há carimbo do tempo externo/ICP-Brasil nesta versão.', margin, y);

  evidences.forEach((item, index) => {
    doc.addPage();
    let pageY = margin;
    const nicheConf = NICHE_CONFIGS[item.niche];

    doc.setFillColor(15, 23, 42);
    doc.rect(margin, pageY, contentWidth, 19, 'F');
    doc.setFillColor(nicheConf.badgeColor);
    doc.rect(margin, pageY, 4, 19, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`#${String(index + 1).padStart(2, '0')} • ${nicheConf.label.toUpperCase()}`, margin + 8, pageY + 8);
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text(`${sourceLabel(item)} • ${item.dateFormatted} ${item.timeFormatted}`, margin + 8, pageY + 14);
    pageY += 25;

    fitImage(doc, item.url, margin, pageY, contentWidth, 128);
    pageY += 134;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, pageY, contentWidth, 72, 'FD');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const labelX = margin + 5;
    const valueX = margin + 40;
    const rows: Array<[string, string]> = [
      ['ORIGEM:', sourceLabel(item)],
      ['PROJETO:', item.project || 'Não informado'],
      ['OPERADOR:', `${item.operatorName || 'Não identificado'} • ${item.operatorRole || ''}`],
      ['ENDEREÇO:', item.address || 'Não informado'],
      ['GPS:', item.gpsVerified ? `${item.coordinates.formattedDec} • precisão ±${item.coordinates.accuracy}m • alt. ${item.coordinates.altitude ?? 'n/d'}m` : 'Não associado à origem da imagem'],
      ['OBSERVAÇÃO:', item.note || 'Sem observações'],
      ['SHA-256 ORIGINAL:', item.originalHashSha256 || 'Registro legado sem hash original armazenado'],
      ['SHA-256 MANIFESTO:', item.manifestHashSha256 || item.hashSha256],
      ['SHA-256 CARIMBADA:', item.stampedHashSha256 || 'Registro legado'],
    ];
    let rowY = pageY + 7;
    for (const [label, value] of rows) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(100, 116, 139);
      doc.text(label, labelX, rowY);
      doc.setFont(label.includes('SHA-256') ? 'courier' : 'helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      const safeValue = value.length > 92 ? `${value.slice(0, 89)}...` : value;
      doc.text(safeValue, valueX, rowY);
      rowY += 7;
    }
  });

  // Assinatura desenhada pelo usuário, se houver.
  doc.addPage();
  y = margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('ENCERRAMENTO DO RELATÓRIO', margin, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Assinatura inserida no dispositivo (quando presente). Não equivale, por si só, a assinatura digital ICP-Brasil.', margin, y + 13);

  if (signatureData) {
    try {
      doc.addImage(signatureData, 'PNG', margin + 5, y + 25, 80, 30, undefined, 'FAST');
    } catch {
      doc.text('A assinatura desenhada não pôde ser incorporada ao arquivo.', margin + 5, y + 35);
    }
  } else {
    doc.setDrawColor(148, 163, 184);
    doc.line(margin + 5, y + 50, margin + 85, y + 50);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('RESPONSÁVEL / ASSINANTE', margin + 5, y + 58);
  doc.setFont('helvetica', 'normal');
  doc.text(project.leadEngineer || 'Não informado', margin + 5, y + 63);

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Prova Campo • SHA-256 local • horário do dispositivo • Página ${i} de ${totalPages}`, margin, pageHeight - 8);
  }

  const filename = `prova-campo-${reportType}-${project.code}-${Date.now()}.pdf`;
  if (isNativeDevice()) {
    const dataUri = doc.output('datauristring');
    const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
    await shareBase64File(filename, base64, 'application/pdf', 'Relatório Prova Campo');
  } else { doc.save(filename); }
}

function escapeCsvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  // Mitiga CSV/Formula Injection ao abrir no Excel/LibreOffice.
  if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function exportEvidencesToCsv(project: ProjectWorkspace, evidences: CapturedEvidence[]) {
  const headers = [
    'ID Registro', 'Origem', 'Data', 'Hora', 'Nicho', 'Projeto', 'Status / Etapa',
    'Endereco Informado', 'GPS Validado', 'Latitude', 'Longitude', 'Altitude (m)',
    'Precisao GPS (m)', 'Azimute', 'Clima Informado', 'Temperatura (C)', 'Responsavel',
    'Cargo / Credencial', 'Observacoes', 'SHA-256 Original', 'SHA-256 Manifesto', 'SHA-256 Carimbada'
  ];

  const rows = evidences.map((item, idx) => {
    const nicheConf = NICHE_CONFIGS[item.niche];
    const statusVal = item.nicheMetadata.inspectionStatus || item.nicheMetadata.workStage ||
      item.nicheMetadata.clockType || item.nicheMetadata.serviceStage || 'Registrado';
    return [
      idx + 1,
      sourceLabel(item),
      item.dateFormatted,
      item.timeFormatted,
      nicheConf.label,
      item.project,
      statusVal,
      item.address,
      item.gpsVerified ? 'SIM' : 'NÃO',
      item.gpsVerified ? item.coordinates.latitude : '',
      item.gpsVerified ? item.coordinates.longitude : '',
      item.gpsVerified ? item.coordinates.altitude : '',
      item.gpsVerified ? item.coordinates.accuracy : '',
      item.gpsVerified ? item.coordinates.heading : '',
      item.weather.condition,
      item.weather.temp ?? '',
      item.operatorName,
      item.operatorRole,
      item.note,
      item.originalHashSha256 || '',
      item.manifestHashSha256 || item.hashSha256,
      item.stampedHashSha256 || '',
    ].map(escapeCsvCell).join(';');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(';'), ...rows].join('\r\n');
  const filename = `prova-campo-evidencias-${project.code}-${Date.now()}.csv`;
  if (await shareTextFile(filename, csvContent, 'text/csv;charset=utf-8', 'Planilha Prova Campo')) return;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}

export async function exportEvidencesToGeoJson(project: ProjectWorkspace, evidences: CapturedEvidence[]) {
  const geojson = {
    type: 'FeatureCollection',
    metadata: {
      project: project.name,
      code: project.code,
      client: project.client,
      exportedAt: new Date().toISOString(),
      generator: 'Prova Campo V2',
      note: 'Geometria nula indica registro sem GPS validado associado.',
    },
    features: evidences.map((item, idx) => ({
      type: 'Feature',
      geometry: item.gpsVerified ? {
        type: 'Point',
        coordinates: item.coordinates.altitude === null
          ? [item.coordinates.longitude, item.coordinates.latitude]
          : [item.coordinates.longitude, item.coordinates.latitude, item.coordinates.altitude],
      } : null,
      properties: {
        id: item.id,
        index: idx + 1,
        source: sourceLabel(item),
        date: item.dateFormatted,
        time: item.timeFormatted,
        niche: item.niche,
        project: item.project,
        address: item.address,
        operator: item.operatorName,
        note: item.note,
        gpsVerified: Boolean(item.gpsVerified),
        originalHashSha256: item.originalHashSha256 || null,
        manifestHashSha256: item.manifestHashSha256 || item.hashSha256,
        stampedHashSha256: item.stampedHashSha256 || null,
        metadata: item.nicheMetadata,
      },
    })),
  };

  const content = JSON.stringify(geojson, null, 2);
  const filename = `prova-campo-${project.code}.geojson`;
  if (await shareTextFile(filename, content, 'application/geo+json', 'GeoJSON Prova Campo')) return;
  const blob = new Blob([content], { type: 'application/geo+json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}
