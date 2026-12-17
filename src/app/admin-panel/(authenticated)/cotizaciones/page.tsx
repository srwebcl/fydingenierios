import React from 'react';
import Link from 'next/link';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { Plus, FileText, ExternalLink, Pencil, Search, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DeleteQuotationButton } from './DeleteQuotationButton';
import { SendQuotationEmailButton } from '@/components/admin/SendQuotationEmailButton';
import { formatCLP } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

const formatDate = (date: Date) =>
  date.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Santiago' });

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function buildHref(page: number, q: string) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return `/admin-panel/cotizaciones${qs ? `?${qs}` : ''}`;
}

/** Números de página a mostrar, con "…" para los saltos: 1 … 4 5 6 … 12 */
function pageNumbers(current: number, total: number): (number | '…')[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter(p => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const result: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push('…');
    result.push(p);
  });
  return result;
}

export default async function CotizacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = await searchParams;
  const q = (first(query.q) ?? '').trim();
  const requestedPage = Math.max(1, Number.parseInt(first(query.page) ?? '1', 10) || 1);

  const where: Prisma.QuotationWhereInput = q
    ? {
        OR: (['quoteNumber', 'clientName', 'clientCompany', 'clientEmail', 'serviceName'] as const).map(field => ({
          [field]: { contains: q, mode: 'insensitive' },
        })),
      }
    : {};

  const totalCount = await prisma.quotation.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const cotizaciones = await prisma.quotation.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-brand-light">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-brand-dark font-heading">Cotizaciones Comerciales</h1>
          <p className="text-brand-grey mt-2">Gestione y envíe propuestas técnico-comerciales en formato PDF.</p>
        </div>
        <Link
          href="/admin-panel/cotizaciones/nueva"
          className="bg-brand-teal text-white px-6 py-3 rounded-xl font-bold hover:bg-brand-dark hover:-translate-y-0.5 transition-all shadow-md hover:shadow-lg flex items-center shrink-0"
        >
          <Plus size={20} className="mr-2" />
          Nueva Cotización
        </Link>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-brand-light overflow-hidden">
        {/* Barra de búsqueda y conteo */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-brand-light">
          <form action="/admin-panel/cotizaciones" method="get" className="relative w-full sm:max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-grey pointer-events-none" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Buscar por Nº, cliente, empresa, email o servicio"
              className="w-full pl-9 pr-9 py-2 text-sm rounded-lg border border-brand-light focus:outline-none focus:ring-2 focus:ring-brand-teal/40 focus:border-brand-teal"
            />
            {q && (
              <Link href="/admin-panel/cotizaciones" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-brand-grey hover:text-brand-dark" title="Limpiar búsqueda" aria-label="Limpiar búsqueda">
                <X size={14} />
              </Link>
            )}
          </form>
          <p className="text-sm text-brand-grey">
            {totalCount === 0
              ? 'Sin resultados'
              : <>Mostrando <strong className="text-brand-dark">{rangeStart}–{rangeEnd}</strong> de <strong className="text-brand-dark">{totalCount}</strong> cotizaciones</>}
          </p>
        </div>

        {cotizaciones.length === 0 ? (
          <div className="p-12 text-center text-brand-grey">
            <FileText size={48} className="mx-auto text-brand-light mb-4" />
            {q ? (
              <>
                <h3 className="text-xl font-bold text-brand-dark mb-2">Sin resultados</h3>
                <p>No hay cotizaciones que coincidan con “{q}”.</p>
              </>
            ) : (
              <>
                <h3 className="text-xl font-bold text-brand-dark mb-2">Sin Cotizaciones</h3>
                <p>Aún no se ha generado ninguna cotización.</p>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[880px]">
              <thead>
                <tr className="bg-brand-light/30 border-b border-brand-light text-brand-grey text-xs uppercase tracking-wide">
                  <th className="px-4 py-3 font-bold w-[130px]">Nº</th>
                  <th className="px-4 py-3 font-bold">Cliente</th>
                  <th className="px-4 py-3 font-bold">Servicio</th>
                  <th className="px-4 py-3 font-bold w-[130px]">Fecha</th>
                  <th className="px-4 py-3 font-bold text-right w-[130px]">Total</th>
                  <th className="px-4 py-3 font-bold text-right w-[190px]">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-light">
                {cotizaciones.map((cotizacion) => {
                  const date = new Date(cotizacion.date);
                  const validUntil = new Date(date.getTime() + cotizacion.validityDays * DAY_MS);
                  return (
                    <tr key={cotizacion.id} className="hover:bg-brand-light/20 transition align-top">
                      <td className="px-4 py-3">
                        <span className="inline-block font-mono font-bold text-brand-teal bg-brand-teal/10 px-2 py-1 rounded-md text-xs whitespace-nowrap">
                          {cotizacion.quoteNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-0">
                        <div className="font-bold text-brand-dark text-sm truncate max-w-[260px]" title={cotizacion.clientName}>
                          {cotizacion.clientName}
                        </div>
                        <div className="text-brand-grey text-xs truncate max-w-[260px]" title={cotizacion.clientCompany ?? undefined}>
                          {cotizacion.clientCompany || 'Persona natural'}
                        </div>
                        <a href={`mailto:${cotizacion.clientEmail}`} className="text-brand-teal text-xs truncate max-w-[260px] block hover:underline" title={cotizacion.clientEmail}>
                          {cotizacion.clientEmail}
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-brand-dark line-clamp-2 max-w-[280px]" title={cotizacion.serviceName}>
                          {cotizacion.serviceName}
                        </div>
                        <span className="text-[10px] font-bold text-brand-grey mt-1 px-1.5 py-0.5 rounded border border-brand-light inline-block uppercase">
                          {cotizacion.clientType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm whitespace-nowrap">
                        <div className="font-medium text-brand-dark">{formatDate(date)}</div>
                        <div className="text-brand-grey text-xs" title={`${cotizacion.validityDays} días de validez`}>
                          Vence {formatDate(validUntil)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-brand-dark">
                        ${formatCLP(cotizacion.total)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <SendQuotationEmailButton id={cotizacion.id} />
                          <Link
                            href={`/admin-panel/cotizaciones/${cotizacion.id}/editar`}
                            className="p-2 text-brand-dark hover:bg-brand-light hover:text-brand-teal rounded-md transition-colors border border-brand-light"
                            title="Editar cotización"
                            aria-label="Editar cotización"
                          >
                            <Pencil size={18} />
                          </Link>
                          <Link
                            href={`/admin-panel/cotizaciones/${cotizacion.id}`}
                            target="_blank"
                            className="p-2 text-brand-dark hover:bg-brand-light hover:text-brand-teal rounded-md transition-colors border border-brand-light"
                            title="Ver / Imprimir PDF"
                            aria-label="Ver / Imprimir PDF"
                          >
                            <ExternalLink size={18} />
                          </Link>
                          <DeleteQuotationButton id={cotizacion.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <nav className="flex items-center justify-between gap-3 px-4 py-3 border-t border-brand-light" aria-label="Paginación">
            <span className="text-xs text-brand-grey">Página {page} de {totalPages}</span>
            <div className="flex items-center gap-1">
              {page > 1 ? (
                <Link href={buildHref(page - 1, q)} className="p-2 rounded-md border border-brand-light text-brand-dark hover:bg-brand-light" aria-label="Página anterior">
                  <ChevronLeft size={16} />
                </Link>
              ) : (
                <span className="p-2 rounded-md border border-brand-light text-brand-light" aria-hidden="true"><ChevronLeft size={16} /></span>
              )}
              {pageNumbers(page, totalPages).map((p, i) =>
                p === '…' ? (
                  <span key={`gap-${i}`} className="px-2 text-sm text-brand-grey">…</span>
                ) : (
                  <Link
                    key={p}
                    href={buildHref(p, q)}
                    aria-current={p === page ? 'page' : undefined}
                    className={`min-w-[36px] text-center px-2 py-1.5 rounded-md text-sm font-bold border transition-colors ${p === page ? 'bg-brand-teal text-white border-brand-teal' : 'border-brand-light text-brand-dark hover:bg-brand-light'}`}
                  >
                    {p}
                  </Link>
                )
              )}
              {page < totalPages ? (
                <Link href={buildHref(page + 1, q)} className="p-2 rounded-md border border-brand-light text-brand-dark hover:bg-brand-light" aria-label="Página siguiente">
                  <ChevronRight size={16} />
                </Link>
              ) : (
                <span className="p-2 rounded-md border border-brand-light text-brand-light" aria-hidden="true"><ChevronRight size={16} /></span>
              )}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
