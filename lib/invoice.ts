import PDFDocument from 'pdfkit';
import type { InvoiceRecord } from '@/lib/stripe';

/**
 * Generates a real binary PDF invoice buffer using PDFKit.
 */
export function generateInvoicePdfBuffer(
  invoice: InvoiceRecord
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band & geometric Au brand emblem
    doc.rect(48, 44, 34, 34).fill('#FFD700');
    doc
      .fillColor('#090B0E')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text('Au', 54, 54);

    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text('PropPayouts Dashboard Markets Ltd.', 94, 46);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9.5)
      .text('14 Threadneedle Street, London EC2R 8HP, United Kingdom', 94, 67);

    // Invoice metadata right column
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text('INVOICE', 400, 46, { align: 'right' });
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9.5)
      .text(`Invoice #: ${invoice.invoiceNumber}`, 360, 66, { align: 'right' })
      .text(`Date: ${invoice.issuedAt.slice(0, 10)}`, 360, 80, { align: 'right' })
      .text(`Status: ${invoice.status.toUpperCase()}`, 360, 94, { align: 'right' });

    // Divider
    doc
      .moveTo(48, 120)
      .lineTo(547, 120)
      .strokeColor('#E2E8F0')
      .lineWidth(1)
      .stroke();

    // Bill To
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('BILLED TO', 48, 136);
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(invoice.customerName, 48, 152);
    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(9.5)
      .text(invoice.customerEmail, 48, 168)
      .text(invoice.billingAddress, 48, 182);

    // Table Headers
    let y = 228;
    doc.rect(48, y, 499, 24).fill('#F1F5F9');
    doc
      .fillColor('#334155')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('DESCRIPTION', 58, y + 7)
      .text('BILLING PERIOD', 285, y + 7)
      .text('AMOUNT (USD)', 450, y + 7, { width: 88, align: 'right' });

    y += 32;
    for (const item of invoice.lineItems) {
      doc
        .fillColor('#0F172A')
        .font('Helvetica')
        .fontSize(9.5)
        .text(item.description, 58, y, { width: 220 })
        .fillColor('#475569')
        .text(item.period, 285, y, { width: 155 })
        .fillColor('#0F172A')
        .text(`$${item.amount.toFixed(2)}`, 450, y, {
          width: 88,
          align: 'right',
        });

      y += 24;
      doc
        .moveTo(48, y - 4)
        .lineTo(547, y - 4)
        .strokeColor('#F1F5F9')
        .lineWidth(0.75)
        .stroke();
    }

    // Totals block
    y += 16;
    const labelX = 360;
    const valX = 450;

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9.5)
      .text('Subtotal', labelX, y)
      .text(`$${invoice.subtotal.toFixed(2)}`, valX, y, {
        width: 88,
        align: 'right',
      });

    if (invoice.discount > 0) {
      y += 18;
      doc
        .text('Discounts / Proration', labelX, y)
        .text(`-$${invoice.discount.toFixed(2)}`, valX, y, {
          width: 88,
          align: 'right',
        });
    }

    y += 18;
    doc
      .text('Tax (0%)', labelX, y)
      .text(`$${invoice.tax.toFixed(2)}`, valX, y, {
        width: 88,
        align: 'right',
      });

    y += 22;
    doc
      .moveTo(labelX, y - 4)
      .lineTo(547, y - 4)
      .strokeColor('#CBD5E1')
      .lineWidth(1)
      .stroke();

    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Total Paid', labelX, y + 4)
      .text(`$${invoice.total.toFixed(2)} USD`, valX - 15, y + 4, {
        width: 103,
        align: 'right',
      });

    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        'Thank you for trading with PropPayouts Dashboard. Invoices are settled in USD.',
        48,
        740,
        { align: 'center', width: 499 }
      );

    doc.end();
  });
}

export async function dispatchInvoiceEmail(
  invoice: InvoiceRecord
): Promise<{ queued: boolean; recipient: string; invoiceNumber: string }> {
  return {
    queued: true,
    recipient: invoice.customerEmail,
    invoiceNumber: invoice.invoiceNumber,
  };
}
