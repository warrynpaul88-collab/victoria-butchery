import { BUSINESS_INFO, calculateOrderTotalWeightKg, formatKg } from './butcheryLogic';
import type { Order } from '../types';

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

export function downloadOrderSlipImage(order: Order): void {
  const width = 960;
  const baseHeight = 560 + order.items.length * 80;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.max(760, baseHeight);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const totalWeightKg = calculateOrderTotalWeightKg(order.items);

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top charcoal header band with oxblood + thin gold accent line
  ctx.fillStyle = '#171412';
  ctx.fillRect(0, 0, width, 152);
  ctx.fillStyle = '#6E0F1F';
  ctx.fillRect(0, 152, width, 5);
  ctx.fillStyle = '#B8935A';
  ctx.fillRect(0, 157, width, 2);

  // Header typography
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(BUSINESS_INFO.name, 48, 66);

  ctx.fillStyle = '#F8F4EC';
  ctx.font = '400 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(BUSINESS_INFO.tagline, 48, 98);

  ctx.fillStyle = '#D8C19A';
  ctx.font = '500 14px monospace';
  ctx.fillText(
    `Tel / WhatsApp: ${BUSINESS_INFO.primaryPhoneDisplay} / ${BUSINESS_INFO.secondaryPhoneDisplay}   |   ${BUSINESS_INFO.email}`,
    48,
    130
  );

  // Order metadata bar
  let y = 198;
  ctx.fillStyle = '#F8F4EC';
  ctx.fillRect(48, y - 28, width - 96, 76);

  ctx.fillStyle = '#756A5F';
  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('DIGITAL ORDER SLIP', 68, y - 4);
  ctx.fillText('ORDER TIMESTAMP', 360, y - 4);
  ctx.fillText('STATUS', 680, y - 4);

  ctx.fillStyle = '#171412';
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

  ctx.fillStyle = '#6E0F1F';
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(order.status, 680, y + 24);

  // Customer & delivery block
  y += 90;
  ctx.fillStyle = '#1A1A1A';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Customer & Delivery Details', 48, y);
  y += 26;

  ctx.fillStyle = '#404040';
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
    ctx.fillStyle = '#666666';
    ctx.fillText(`Drop-off Note: ${order.deliveryInstructions.trim()}`, 48, y);
    y += 22;
  }

  // Divider
  y += 14;
  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.stroke();

  // Items header
  y += 30;
  ctx.fillStyle = '#666666';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CUT & PREPARATION', 48, y);
  ctx.textAlign = 'right';
  ctx.fillText('WEIGHT (KG)', width - 48, y);
  ctx.textAlign = 'left';

  y += 14;
  ctx.strokeStyle = '#E5E5E5';
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.stroke();

  // Line items
  for (const item of order.items) {
    y += 30;
    ctx.fillStyle = '#1A1A1A';
    ctx.font = '600 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`${item.productName}`, 48, y);

    ctx.textAlign = 'right';
    ctx.font = '700 15px monospace';
    ctx.fillText(formatKg(item.weightKg), width - 48, y);
    ctx.textAlign = 'left';

    y += 20;
    ctx.fillStyle = '#666666';
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, sans-serif';
    const noteText = item.prepNotes.trim()
      ? `${item.category} · Prep: ${item.prepNotes.trim()}`
      : `${item.category} · Standard butcher cut`;
    ctx.fillText(noteText.slice(0, 86), 48, y);
    y += 14;
  }

  // Total Weight Summary
  y += 24;
  ctx.strokeStyle = '#1A1A1A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, y);
  ctx.lineTo(width - 48, y);
  ctx.stroke();

  y += 38;
  ctx.fillStyle = '#171412';
  ctx.font = '700 19px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('TOTAL ORDER WEIGHT', 48, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6E0F1F';
  ctx.font = '700 22px monospace';
  ctx.fillText(
    totalWeightKg > 0 ? formatKg(totalWeightKg) : 'To confirm on call',
    width - 48,
    y
  );
  ctx.textAlign = 'left';

  // Footer
  y += 56;
  ctx.fillStyle = '#756A5F';
  ctx.font = '400 13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    'Thank you for ordering from Victoria Butcheries Limited. Our team will call to confirm your order and delivery details.',
    48,
    y
  );

  const link = document.createElement('a');
  link.download = `${order.orderNumber}-Victoria-Butcheries-Slip.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
