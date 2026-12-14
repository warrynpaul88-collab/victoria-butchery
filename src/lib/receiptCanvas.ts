import { BUSINESS_INFO, calculateOrderTotalWeightKg, formatKg } from './butcheryLogic';
import type { Order } from '../types';

const EMBLEM_RECEIPT_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-14_at_1.07.19_PM_9d4e737a.jpeg';

const RECEIPT_PALETTE = {
  charcoal: '#161212',
  burgundy: '#6D1020',
  gold: '#C9A24B',
  goldLight: '#E3C77A',
  cream: '#F7EFD9',
  creamCard: '#FCF8EC',
  textBody: '#473936',
  textMuted: '#6C5D55',
  divider: '#E0D2AF',
} as const;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadEmblemImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = EMBLEM_RECEIPT_SRC;
  });
}

export async function downloadOrderSlipImage(order: Order): Promise<void> {
  const width = 960;
  const baseHeight = 580 + order.items.length * 80;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.max(780, baseHeight);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const emblemImg = await loadEmblemImage();
  const totalWeightKg = calculateOrderTotalWeightKg(order.items);

  // Cream slip background
  ctx.fillStyle = RECEIPT_PALETTE.creamCard;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Charcoal header band with Burgundy + Antique Gold accent rules
  ctx.fillStyle = RECEIPT_PALETTE.charcoal;
  ctx.fillRect(0, 0, width, 162);
  ctx.fillStyle = RECEIPT_PALETTE.burgundy;
  ctx.fillRect(0, 162, width, 6);
  ctx.fillStyle = RECEIPT_PALETTE.gold;
  ctx.fillRect(0, 168, width, 2);

  // Circular cream & gold emblem badge on the left of header
  const emblemCenterX = 104;
  const emblemCenterY = 81;
  const emblemRadius = 52;
  if (emblemImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(emblemCenterX, emblemCenterY, emblemRadius, 0, Math.PI * 2);
    ctx.fillStyle = RECEIPT_PALETTE.cream;
    ctx.fill();
    ctx.clip();
    ctx.drawImage(
      emblemImg,
      emblemCenterX - (emblemRadius - 4),
      emblemCenterY - (emblemRadius - 4),
      (emblemRadius - 4) * 2,
      (emblemRadius - 4) * 2
    );
    ctx.restore();

    ctx.beginPath();
    ctx.arc(emblemCenterX, emblemCenterY, emblemRadius, 0, Math.PI * 2);
    ctx.strokeStyle = RECEIPT_PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const headerTextX = emblemImg ? 180 : 48;

  // Header typography
  ctx.fillStyle = RECEIPT_PALETTE.cream;
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText(BUSINESS_INFO.name, headerTextX, 66);

  ctx.fillStyle = RECEIPT_PALETTE.goldLight;
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(BUSINESS_INFO.tagline, headerTextX, 98);

  ctx.fillStyle = '#D9CEB4';
  ctx.font = '500 13px monospace';
  ctx.fillText(
    `Tel / WhatsApp: ${BUSINESS_INFO.primaryPhoneDisplay} / ${BUSINESS_INFO.secondaryPhoneDisplay}  |  ${BUSINESS_INFO.email}`,
    headerTextX,
    130
  );

  // Order metadata bar
  let y = 210;
  ctx.fillStyle = RECEIPT_PALETTE.cream;
  ctx.fillRect(48, y - 28, width - 96, 78);
  ctx.strokeStyle = RECEIPT_PALETTE.gold;
  ctx.lineWidth = 1;
  ctx.strokeRect(48, y - 28, width - 96, 78);

  ctx.fillStyle = RECEIPT_PALETTE.textMuted;
  ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('DIGITAL ORDER SLIP', 68, y - 4);
  ctx.fillText('ORDER TIMESTAMP', 360, y - 4);
  ctx.fillText('STATUS', 680, y - 4);

  ctx.fillStyle = RECEIPT_PALETTE.charcoal;
  ctx.font = '700 20px monospace';
  ctx.fillText(order.orderNumber, 68, y + 26);

  ctx.font = '500 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    new Date(order.createdAt).toLocaleString('en-KE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    360,
    y + 24
  );

  ctx.fillStyle = RECEIPT_PALETTE.burgundy;
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(order.status, 680, y + 24);

  // Customer & delivery block
  y += 94;
  ctx.fillStyle = RECEIPT_PALETTE.charcoal;
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Customer & Delivery Details', 48, y);
  y += 26;

  ctx.fillStyle = RECEIPT_PALETTE.textBody;
  ctx.font = '400 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    `Customer: ${order.customerName} (${order.customerPhone}) · ${order.clientType}`,
    48,
    y
  );
  y += 24;
  const addressLines = wrapText(
    ctx,
    `Location: ${order.deliveryZone} — ${order.deliveryAddress}`,
    width - 96
  );
  for (const line of addressLines) {
    ctx.fillText(line, 48, y);
    y += 22;
  }
  ctx.fillText(`Delivery Slot: ${order.deliveryDate} · ${order.deliverySlot}`, 48, y);
  y += 22;
  if (order.deliveryInstructions.trim()) {
    ctx.fillStyle = RECEIPT_PALETTE.textMuted;
    ctx.fillText(`Drop-off Note: ${order.deliveryInstructions.trim()}`, 48, y);
    y += 22;
  }

  // Gold Divider
  y += 14;
  ctx.strokeStyle = RECEIPT_PALETTE.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.stroke();

  // Items header
  y += 30;
  ctx.fillStyle = RECEIPT_PALETTE.textMuted;
  ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CUT & PREPARATION', 48, y);
  ctx.textAlign = 'right';
  ctx.fillText('WEIGHT (KG)', width - 48, y);
  ctx.textAlign = 'left';

  y += 14;
  ctx.strokeStyle = RECEIPT_PALETTE.divider;
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.stroke();

  // Line items
  for (const item of order.items) {
    y += 30;
    ctx.fillStyle = RECEIPT_PALETTE.charcoal;
    ctx.font = '600 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`${item.productName}`, 48, y);

    ctx.textAlign = 'right';
    ctx.font = '700 15px monospace';
    ctx.fillText(formatKg(item.weightKg), width - 48, y);
    ctx.textAlign = 'left';

    y += 20;
    ctx.fillStyle = RECEIPT_PALETTE.textMuted;
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, sans-serif';
    const noteText = item.prepNotes.trim()
      ? `${item.category} · Prep: ${item.prepNotes.trim()}`
      : `${item.category} · Standard butcher cut`;
    ctx.fillText(noteText.slice(0, 86), 48, y);
    y += 14;
  }

  // Total Weight Summary
  y += 24;
  ctx.strokeStyle = RECEIPT_PALETTE.gold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.stroke();

  y += 38;
  ctx.fillStyle = RECEIPT_PALETTE.charcoal;
  ctx.font = '700 19px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('TOTAL ORDER WEIGHT', 48, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = RECEIPT_PALETTE.burgundy;
  ctx.font = '700 22px monospace';
  ctx.fillText(
    totalWeightKg > 0 ? formatKg(totalWeightKg) : 'To confirm on call',
    width - 48,
    y
  );
  ctx.textAlign = 'left';

  // Footer
  y += 56;
  ctx.fillStyle = RECEIPT_PALETTE.textMuted;
  ctx.font = '400 13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    'Thank you for ordering from Victoria Butcheries Limited. Quality Meat, Freshness and Excellence You Can Trust.',
    48,
    y
  );

  const link = document.createElement('a');
  link.download = `${order.orderNumber}-Victoria-Butcheries-Slip.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
