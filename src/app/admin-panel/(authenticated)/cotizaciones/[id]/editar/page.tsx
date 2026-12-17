import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { QuotationWizard } from '@/components/admin/QuotationWizard';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

type QuotationItem = { detail: string; unit: string; quantity: number; unitPrice: number; total: number };

export default async function EditarCotizacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [quote, courses, services] = await Promise.all([
    prisma.quotation.findUnique({ where: { id } }),
    prisma.course.findMany({ select: { id: true, title: true, shortDescription: true }, orderBy: { title: 'asc' } }),
    prisma.service.findMany({ select: { id: true, title: true, shortDescription: true }, orderBy: { title: 'asc' } }),
  ]);

  if (!quote) notFound();

  const catalogItems = [
    ...courses.map(c => ({ ...c, type: 'CAPACITACION' as const })),
    ...services.map(s => ({ ...s, type: 'SERVICIO' as const })),
  ];

  const items = Array.isArray(quote.items)
    ? (quote.items as unknown as QuotationItem[]).map(i => ({
        detail: String(i.detail ?? ''),
        unit: String(i.unit ?? ''),
        quantity: Number(i.quantity) || 0,
        unitPrice: Number(i.unitPrice) || 0,
        total: Number(i.total) || 0,
      }))
    : [];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <Link
          href="/admin-panel/cotizaciones"
          className="inline-flex items-center text-brand-grey hover:text-brand-teal transition-colors font-medium mb-4"
        >
          <ArrowLeft size={20} className="mr-2" />
          Volver a Cotizaciones
        </Link>
        <h1 className="text-3xl font-bold text-brand-dark">Editar Cotización {quote.quoteNumber}</h1>
        <p className="text-brand-grey mt-1">Se conservan el número y la fecha de emisión. El PDF se regenera con los nuevos datos.</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-brand-light p-6 md:p-8">
        <QuotationWizard
          catalogItems={catalogItems}
          initial={{
            id: quote.id,
            clientType: quote.clientType === 'CAPACITACION' ? 'CAPACITACION' : 'SERVICIO',
            clientName: quote.clientName,
            clientPhone: quote.clientPhone,
            clientCompany: quote.clientCompany,
            clientEmail: quote.clientEmail,
            serviceName: quote.serviceName,
            requirements: quote.requirements,
            validityDays: quote.validityDays,
            paymentTerms: quote.paymentTerms,
            items,
            discountPercent: quote.discountPercent,
          }}
        />
      </div>
    </div>
  );
}
