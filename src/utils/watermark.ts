import { CaptureSource, IndustryNiche } from '../types';
import { NICHE_CONFIGS } from '../data/mockData';

export interface WatermarkOptions {
  niche: IndustryNiche;
  dateStr: string;
  timeStr: string;
  address: string;
  coordsDec: string;
  coordsDms: string;
  altitude: number | null;
  heading: number | null;
  project: string;
  operator: string;
  note: string;
  colorTheme: string;
  weatherStr: string;
  companyLogoUrl?: string | null;
  companyName?: string;
  hashSha256: string;
  showMiniMap?: boolean;
  captureSource?: CaptureSource;
  gpsAccuracy?: number;
  gpsVerified?: boolean;
  
  // Detalhes extras
  nicheTag1?: string;
  nicheTag2?: string;
  nicheStatus?: string;
}

// Converte graus de bússola para pontos cardeais
export function getHeadingDirection(degrees: number | null | undefined): string {
  if (degrees === null || degrees === undefined || !Number.isFinite(degrees)) return 'INDISPONÍVEL';
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round((degrees % 360) / 22.5) % 16;
  return `${Math.round(degrees)}° ${directions[index]}`;
}

function safeRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

export function drawWatermarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: WatermarkOptions
) {
  const config = NICHE_CONFIGS[options.niche];
  const themeColor = options.colorTheme || config.badgeColor;
  
  // Escala relativa baseada na largura da imagem (900px como referência base)
  const scale = width / 1000;
  const paddingX = 36 * scale;
  const marginY = 36 * scale;
  
  // Altura dinâmica do box
  const hasMiniMap = options.showMiniMap !== false;
  const boxHeight = 240 * scale;
  const boxWidth = width - (paddingX * 2);
  const boxY = height - boxHeight - marginY;
  const boxX = paddingX;
  
  ctx.save();

  // Fundo principal escuro fosco com bordas limpas
  ctx.fillStyle = 'rgba(10, 16, 23, 0.88)';
  safeRoundRect(ctx, boxX, boxY, boxWidth, boxHeight, 10 * scale);
  ctx.fill();

  // Borda fina elegante
  ctx.lineWidth = 1 * scale;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.stroke();

  // Faixa colorida vertical à esquerda (identidade do nicho)
  ctx.fillStyle = themeColor;
  safeRoundRect(ctx, boxX, boxY, 8 * scale, boxHeight, 4 * scale);
  ctx.fill();

  const contentX = boxX + (24 * scale);
  const rightBoundary = boxX + boxWidth - (hasMiniMap ? 180 * scale : 24 * scale);

  // 1. Linha Superior: TAG DE NICHO & STATUS & CLIMA
  let currentY = boxY + (32 * scale);

  // Badge do Nicho
  const badgeText = `${config.label.toUpperCase()}`;
  ctx.font = `bold ${12 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  const badgeWidth = ctx.measureText(badgeText).width + (16 * scale);
  
  ctx.fillStyle = themeColor;
  safeRoundRect(ctx, contentX, currentY - (14 * scale), badgeWidth, 20 * scale, 4 * scale);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillText(badgeText, contentX + (8 * scale), currentY);

  // Status ou Tag extra (se houver)
  let nextBadgeX = contentX + badgeWidth + (10 * scale);
  if (options.nicheStatus) {
    const statusText = options.nicheStatus.toUpperCase();
    const isSuccess = statusText.includes('CONFORME') || statusText.includes('CONCLUÍDO') || statusText.includes('ENTREGUE');
    const isWarning = statusText.includes('RESSALVA') || statusText.includes('INTERVALO');
    const statusBg = isSuccess ? '#10b981' : isWarning ? '#f59e0b' : '#ef4444';
    
    ctx.font = `bold ${11 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const stWidth = ctx.measureText(statusText).width + (14 * scale);
    
    ctx.fillStyle = statusBg;
    safeRoundRect(ctx, nextBadgeX, currentY - (14 * scale), stWidth, 20 * scale, 4 * scale);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(statusText, nextBadgeX + (7 * scale), currentY);
    nextBadgeX += stWidth + (10 * scale);
  }

  // Clima e Bússola na mesma linha à direita
  ctx.font = `500 ${11 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#94a3b8';
  const headingText = getHeadingDirection(options.heading);
  const altitudeText = options.altitude === null || options.altitude === undefined ? 'alt. n/d' : `⛰️ ${options.altitude}m`;
  const weatherText = `🌤️ ${options.weatherStr} • 🧭 ${headingText} • ${altitudeText}`;
  ctx.fillText(weatherText, nextBadgeX, currentY);

  // 2. Linha Principal: HORA GRANDE & DATA
  currentY += (42 * scale);
  ctx.font = `bold ${44 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(options.timeStr, contentX, currentY);

  const timeWidth = ctx.measureText(options.timeStr).width;
  ctx.font = `600 ${16 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = themeColor;
  ctx.fillText(options.dateStr.toUpperCase(), contentX + timeWidth + (16 * scale), currentY - (12 * scale));

  ctx.font = `500 ${12 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`HORÁRIO DO DISPOSITIVO • ${options.gpsVerified ? `GPS ±${options.gpsAccuracy ?? '?'}m` : 'GPS NÃO VALIDADO'}`, contentX + timeWidth + (16 * scale), currentY + (6 * scale));

  // 3. Linha de Localização (Endereço e Coordenadas)
  currentY += (34 * scale);
  ctx.font = `600 ${14 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#f8fafc';
  
  // Truncar se for muito longo
  let displayAddress = options.address;
  if (ctx.measureText(`📍 ${displayAddress}`).width > (rightBoundary - contentX)) {
    displayAddress = displayAddress.slice(0, 58) + '...';
  }
  ctx.fillText(`📍 ${displayAddress}`, contentX, currentY);

  currentY += (20 * scale);
  ctx.font = `500 ${12 * scale}px monospace`;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`GPS: ${options.coordsDec}  (${options.coordsDms})`, contentX, currentY);

  // 4. Linha de Projeto, Responsável e Metadados do Nicho
  currentY += (26 * scale);
  ctx.font = `600 ${13 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#ffffff';

  let customField = '';
  if (options.nicheTag1) customField += `[ ${options.nicheTag1} ] `;
  if (options.nicheTag2) customField += `${options.nicheTag2} • `;
  customField += `${options.project} • ${options.operator}`;
  
  if (ctx.measureText(customField).width > (rightBoundary - contentX)) {
    customField = customField.slice(0, 62) + '...';
  }
  ctx.fillText(customField, contentX, currentY);

  // 5. Linha Inferior: Nota do Registro + Hash Antifraude
  currentY += (22 * scale);
  ctx.font = `italic ${12 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#e2e8f0';
  let displayNote = options.note ? `"${options.note}"` : 'Sem observações adicionais gravadas.';
  if (ctx.measureText(displayNote).width > (rightBoundary - contentX)) {
    displayNote = displayNote.slice(0, 60) + '..."';
  }
  ctx.fillText(displayNote, contentX, currentY);

  currentY += (20 * scale);
  ctx.font = `bold 500 ${9 * scale}px monospace`;
  ctx.fillStyle = '#64748b';
  const sourceLabel = options.captureSource === 'imported' ? 'IMPORTADA' : 'CAPTURA';
  const shortHash = `PROVA CAMPO • ${sourceLabel} • SHA-256: ${options.hashSha256.slice(0, 16)}...${options.hashSha256.slice(-8)}`;
  ctx.fillText(shortHash, contentX, currentY);

  // 6. MINI-MAPA GPS INTEGRADO NO CANTO DIREITO (Estilo Timemark Real)
  if (hasMiniMap) {
    const mapW = 145 * scale;
    const mapH = boxHeight - (32 * scale);
    const mapX = boxX + boxWidth - mapW - (16 * scale);
    const mapY = boxY + (16 * scale);

    // Fundo do mapa estilo radar / satélite
    ctx.fillStyle = '#0f172a';
    safeRoundRect(ctx, mapX, mapY, mapW, mapH, 8 * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1 * scale;
    ctx.stroke();

    // Grade do mapa
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.2)';
    ctx.lineWidth = 1 * scale;
    for (let gx = mapX + 15 * scale; gx < mapX + mapW; gx += 25 * scale) {
      ctx.beginPath();
      ctx.moveTo(gx, mapY);
      ctx.lineTo(gx, mapY + mapH);
      ctx.stroke();
    }
    for (let gy = mapY + 15 * scale; gy < mapY + mapH; gy += 25 * scale) {
      ctx.beginPath();
      ctx.moveTo(mapX, gy);
      ctx.lineTo(mapX + mapW, gy);
      ctx.stroke();
    }

    // Curvas simuladas de vias
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(mapX, mapY + mapH * 0.7);
    ctx.bezierCurveTo(mapX + mapW * 0.4, mapY + mapH * 0.6, mapX + mapW * 0.6, mapY + mapH * 0.2, mapX + mapW, mapY + mapH * 0.3);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mapX + mapW * 0.3, mapY);
    ctx.lineTo(mapX + mapW * 0.5, mapY + mapH);
    ctx.stroke();

    // Círculo de precisão do GPS (halo)
    const centerX = mapX + (mapW / 2);
    const centerY = mapY + (mapH / 2);

    ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 22 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 22 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Marcador central (Pino vermelho do GPS)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Legenda no topo do mapa
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(mapX, mapY, mapW, 18 * scale);
    ctx.font = `bold ${8 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'center';
    ctx.fillText(options.captureSource === 'imported' ? '📡 GPS NA IMPORTAÇÃO' : '📡 GPS DO DISPOSITIVO', centerX, mapY + 12 * scale);
    
    // Coordenada compacta no rodapé do mini mapa
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(mapX, mapY + mapH - (18 * scale), mapW, 18 * scale);
    ctx.font = `bold ${8 * scale}px monospace`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(options.coordsDec.split(',')[0], centerX, mapY + mapH - 5 * scale);
    ctx.textAlign = 'left';
  }

  // 7. Selo de Autenticação Antifraude no canto superior direito do box
  const certBadgeX = boxX + boxWidth - (hasMiniMap ? 180 * scale : 130 * scale);
  const certBadgeY = boxY + 28 * scale;
  ctx.font = `bold ${9 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#10b981';
  ctx.fillText('🛡️ PROVA CAMPO • SHA-256', certBadgeX - (30 * scale), certBadgeY);

  ctx.restore();
}
