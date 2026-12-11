import { NextRequest, NextResponse } from 'next/server';
import { getInvoiceById, getOrCreateSubscription } from '@/lib/stripe';
import { generateInvoicePdfBuffer } from '@/lib/invoice';
import { resolveNextBillingSubject } from '@/lib/nextBillingContext';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const subject = resolveNextBillingSubject(request);
  const subscription = getOrCreateSubscription(
    subject.userId,
    subject.email,
    subject.name
  );
  const invoice = getInvoiceById(id);

  if (!invoice || invoice.customerId !== subscription.customerId) {
    return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
  }

  const pdfBuffer = await generateInvoicePdfBuffer(invoice);
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="PropPayouts Dashboard-${invoice.invoiceNumber}.pdf"`,
    },
  });
}
