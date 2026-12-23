import { createRequire } from "node:module";
import { ServiceUnavailableError } from "@bizpilot/shared";
import type {
  TDocumentDefinitions,
  TFontDictionary,
  Content,
  TableCell,
} from "pdfmake/interfaces.js";

const require = createRequire(import.meta.url);
// pdfmake 0.2.x ships CommonJS PdfPrinter; loading via createRequire avoids ESM interop issues.
const PdfPrinter = require("pdfmake") as new (fonts: TFontDictionary) => {
  createPdfKitDocument(
    docDefinition: TDocumentDefinitions,
  ): NodeJS.ReadableStream & { end(): void };
};

const STANDARD_FONTS: TFontDictionary = {
  Helvetica: {
    normal: "Helvetica",
    bold: "Helvetica-Bold",
    italics: "Helvetica-Oblique",
    bolditalics: "Helvetica-BoldOblique",
  },
};

export interface PdfRenderSemaphoreOptions {
  maxConcurrent: number;
  renderTimeoutMs: number;
}

/**
 * Bounded concurrency semaphore for PDF rendering (`PDF_MAX_CONCURRENT_RENDERS`)
 * returning HTTP 503 Retry-After when saturated.
 */
export class PdfRenderSemaphore {
  private activeCount = 0;

  constructor(private readonly options: PdfRenderSemaphoreOptions) {}

  get activeRenders(): number {
    return this.activeCount;
  }

  async run<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.activeCount >= this.options.maxConcurrent) {
      throw new ServiceUnavailableError("PDF renderer is at capacity; please retry shortly", 5);
    }

    this.activeCount += 1;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, this.options.renderTimeoutMs);

    try {
      return await task(controller.signal);
    } finally {
      clearTimeout(timeout);
      this.activeCount -= 1;
    }
  }
}

export interface QuotationPdfLineItem {
  sku: string | null;
  name: string;
  description: string | null;
  unit: string;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
  taxRate: string;
  lineSubtotal: string;
  lineDiscount: string;
  lineTax: string;
  lineTotal: string;
}

export interface QuotationPdfPayload {
  organizationName: string;
  logoDataUrl?: string | null;
  quoteNumber: string;
  version: number;
  status: string;
  issuedAt: string;
  validUntil: string | null;
  currency: string;
  dealTitle: string;
  companyName: string | null;
  contactName: string | null;
  contactEmail: string | null;
  createdByName: string;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  paymentTerms: string | null;
  notes: string | null;
  lineItems: QuotationPdfLineItem[];
}

function sanitizePdfText(value: string | null | undefined): string {
  if (!value) return "";
  // Pure text nodes in pdfmake never execute HTML/JS; strip non-printable control chars cleanly.
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

function buildQuotationDocDefinition(payload: QuotationPdfPayload): TDocumentDefinitions {
  const headerLeft: Content[] = [];
  if (payload.logoDataUrl) {
    headerLeft.push({
      image: payload.logoDataUrl,
      fit: [120, 44],
      margin: [0, 0, 0, 6],
    });
  }
  headerLeft.push({
    text: sanitizePdfText(payload.organizationName),
    style: "orgName",
  });

  const tableBody: TableCell[][] = [
    [
      { text: "Item", style: "tableHeader" },
      { text: "Qty", style: "tableHeader", alignment: "right" },
      { text: "Unit Price", style: "tableHeader", alignment: "right" },
      { text: "Disc %", style: "tableHeader", alignment: "right" },
      { text: "Tax %", style: "tableHeader", alignment: "right" },
      { text: "Total", style: "tableHeader", alignment: "right" },
    ],
  ];

  for (const item of payload.lineItems) {
    const labelStack: Content[] = [
      { text: sanitizePdfText(item.name), bold: true, fontSize: 9, color: "#0F172A" },
    ];
    if (item.sku) {
      labelStack.push({
        text: `SKU: ${sanitizePdfText(item.sku)}`,
        fontSize: 7.5,
        color: "#64748B",
      });
    }
    if (item.description) {
      labelStack.push({
        text: sanitizePdfText(item.description),
        fontSize: 8,
        color: "#475569",
        margin: [0, 1, 0, 0],
      });
    }

    tableBody.push([
      { stack: labelStack },
      {
        text: `${sanitizePdfText(item.quantity)} ${sanitizePdfText(item.unit)}`,
        alignment: "right",
        fontSize: 8.5,
      },
      { text: sanitizePdfText(item.unitPrice), alignment: "right", fontSize: 8.5 },
      { text: `${sanitizePdfText(item.discountPercent)}%`, alignment: "right", fontSize: 8.5 },
      { text: `${sanitizePdfText(item.taxRate)}%`, alignment: "right", fontSize: 8.5 },
      {
        text: `${sanitizePdfText(payload.currency)} ${sanitizePdfText(item.lineTotal)}`,
        alignment: "right",
        bold: true,
        fontSize: 8.5,
      },
    ]);
  }

  const content: Content[] = [
    {
      columns: [
        { width: "*", stack: headerLeft },
        {
          width: "auto",
          alignment: "right",
          stack: [
            { text: "QUOTATION", fontSize: 18, bold: true, color: "#1E293B" },
            {
              text: `${sanitizePdfText(payload.quoteNumber)} (v${payload.version})`,
              fontSize: 10,
              bold: true,
              color: "#334155",
              margin: [0, 2, 0, 0],
            },
            {
              text: `Status: ${sanitizePdfText(payload.status)}`,
              fontSize: 8.5,
              color: "#64748B",
              margin: [0, 2, 0, 0],
            },
          ],
        },
      ],
      margin: [0, 0, 0, 20],
    },
    {
      canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: "#E2E8F0" }],
      margin: [0, 0, 0, 14],
    },
    {
      columns: [
        {
          width: "*",
          stack: [
            { text: "PREPARED FOR", style: "sectionLabel" },
            {
              text: sanitizePdfText(
                payload.companyName ?? payload.contactName ?? payload.dealTitle,
              ),
              fontSize: 10.5,
              bold: true,
              color: "#0F172A",
            },
            ...(payload.contactName
              ? [{ text: sanitizePdfText(payload.contactName), fontSize: 9, color: "#334155" }]
              : []),
            ...(payload.contactEmail
              ? [{ text: sanitizePdfText(payload.contactEmail), fontSize: 8.5, color: "#64748B" }]
              : []),
          ],
        },
        {
          width: "auto",
          stack: [
            { text: "QUOTE DETAILS", style: "sectionLabel" },
            {
              text: `Deal: ${sanitizePdfText(payload.dealTitle)}`,
              fontSize: 8.5,
              color: "#334155",
            },
            {
              text: `Issued: ${sanitizePdfText(payload.issuedAt)}`,
              fontSize: 8.5,
              color: "#334155",
            },
            {
              text: `Valid Until: ${sanitizePdfText(payload.validUntil ?? "N/A")}`,
              fontSize: 8.5,
              color: "#334155",
            },
            {
              text: `Prepared By: ${sanitizePdfText(payload.createdByName)}`,
              fontSize: 8.5,
              color: "#334155",
            },
          ],
        },
      ],
      margin: [0, 0, 0, 18],
    },
    {
      table: {
        headerRows: 1,
        widths: ["*", 62, 62, 42, 40, 74],
        body: tableBody,
      },
      layout: {
        hLineWidth: (i: number, node: { table: { body: unknown[] } }) =>
          i === 0 || i === 1 || i === node.table.body.length ? 1 : 0.5,
        vLineWidth: () => 0,
        hLineColor: (i: number) => (i <= 1 ? "#CBD5E1" : "#E2E8F0"),
        paddingLeft: () => 6,
        paddingRight: () => 6,
        paddingTop: () => 6,
        paddingBottom: () => 6,
      },
      margin: [0, 0, 0, 16],
    },
    {
      columns: [
        { width: "*", text: "" },
        {
          width: 220,
          table: {
            widths: ["*", "auto"],
            body: [
              [
                { text: "Subtotal", fontSize: 9, color: "#475569" },
                {
                  text: `${sanitizePdfText(payload.currency)} ${sanitizePdfText(payload.subtotal)}`,
                  alignment: "right",
                  fontSize: 9,
                },
              ],
              [
                { text: "Discount", fontSize: 9, color: "#475569" },
                {
                  text: `-${sanitizePdfText(payload.currency)} ${sanitizePdfText(payload.discountTotal)}`,
                  alignment: "right",
                  fontSize: 9,
                },
              ],
              [
                { text: "Tax", fontSize: 9, color: "#475569" },
                {
                  text: `${sanitizePdfText(payload.currency)} ${sanitizePdfText(payload.taxTotal)}`,
                  alignment: "right",
                  fontSize: 9,
                },
              ],
              [
                { text: "Grand Total", fontSize: 10.5, bold: true, color: "#0F172A" },
                {
                  text: `${sanitizePdfText(payload.currency)} ${sanitizePdfText(payload.grandTotal)}`,
                  alignment: "right",
                  fontSize: 10.5,
                  bold: true,
                  color: "#0F172A",
                },
              ],
            ],
          },
          layout: {
            hLineWidth: (i: number) => (i === 3 ? 1 : 0),
            vLineWidth: () => 0,
            hLineColor: () => "#CBD5E1",
            paddingTop: () => 4,
            paddingBottom: () => 4,
          },
        },
      ],
      margin: [0, 0, 0, 20],
    },
  ];

  if (payload.paymentTerms) {
    content.push({ text: "PAYMENT TERMS", style: "sectionLabel", margin: [0, 4, 0, 2] });
    content.push({
      text: sanitizePdfText(payload.paymentTerms),
      fontSize: 8.5,
      color: "#334155",
      margin: [0, 0, 0, 10],
    });
  }

  if (payload.notes) {
    content.push({ text: "NOTES", style: "sectionLabel", margin: [0, 4, 0, 2] });
    content.push({
      text: sanitizePdfText(payload.notes),
      fontSize: 8.5,
      color: "#334155",
    });
  }

  return {
    pageSize: "A4",
    pageMargins: [40, 40, 40, 40],
    defaultStyle: {
      font: "Helvetica",
      color: "#1E293B",
    },
    styles: {
      orgName: { fontSize: 14, bold: true, color: "#0F172A" },
      sectionLabel: { fontSize: 7.5, bold: true, color: "#64748B", characterSpacing: 0.5 },
      tableHeader: {
        fontSize: 8,
        bold: true,
        color: "#334155",
        fillColor: "#F8FAFC",
      },
    },
    info: {
      title: `${sanitizePdfText(payload.quoteNumber)} v${payload.version}`,
      author: sanitizePdfText(payload.organizationName),
      creator: "BizPilot CRM",
    },
    content,
  };
}

/**
 * Payload for SSRF-safe Executive Sales Analytics PDF report generation.
 */
export interface ExecutiveReportPdfPayload {
  organizationName: string;
  logoDataUrl?: string | null;
  generatedAt: string;
  dateFrom: string;
  dateTo: string;
  timezone: string;
  currency: string;
  kpis: {
    openPipelineBase: string;
    weightedForecastBase: string;
    wonRevenueBase: string;
    winRatePercent: string;
    avgDealSizeBase: string;
    openDealsCount: number;
    wonDealsCount: number;
    lostDealsCount: number;
    excludedUnconvertedCount: number;
  };
  cycleVelocity: {
    sampleSize: number;
    meanDays: string;
    medianDays: string;
  };
  weightedForecastByStage: Array<{
    stageName: string;
    winProbability: string;
    dealCount: number;
    nominalAmountBase: string;
    weightedAmountBase: string;
  }>;
  funnelConversions: Array<{
    stageName: string;
    enteredDealCount: number;
    progressedDealCount: number;
    conversionRatePercent: string;
    nextStageName: string | null;
  }>;
  winLossBreakdown: Array<{
    reasonType: string;
    reasonLabel: string;
    dealCount: number;
    totalAmountBase: string;
    sharePercent: string;
  }>;
  leadSourceRoi: Array<{
    source: string;
    leadsCount: number;
    convertedLeadsCount: number;
    wonDealsCount: number;
    conversionRatePercent: string;
    wonRevenueBase: string;
  }>;
}

function buildExecutiveReportDocDefinition(
  payload: ExecutiveReportPdfPayload,
): TDocumentDefinitions {
  const headerLeft: Content[] = [];
  if (payload.logoDataUrl) {
    headerLeft.push({ image: payload.logoDataUrl, fit: [110, 40], margin: [0, 0, 0, 6] });
  }
  headerLeft.push({ text: sanitizePdfText(payload.organizationName), style: "orgName" });

  const tableLayout = {
    hLineWidth: (i: number, node: { table: { body: unknown[] } }) =>
      i === 0 || i === 1 || i === node.table.body.length ? 1 : 0.5,
    vLineWidth: () => 0,
    hLineColor: (i: number) => (i <= 1 ? "#CBD5E1" : "#E2E8F0"),
    paddingLeft: () => 5,
    paddingRight: () => 5,
    paddingTop: () => 4,
    paddingBottom: () => 4,
  };

  const ccy = sanitizePdfText(payload.currency);

  const stageRows: TableCell[][] = [
    [
      { text: "Stage", style: "tableHeader" },
      { text: "Deals", style: "tableHeader", alignment: "right" },
      { text: "Prob %", style: "tableHeader", alignment: "right" },
      { text: "Nominal", style: "tableHeader", alignment: "right" },
      { text: "Weighted", style: "tableHeader", alignment: "right" },
    ],
    ...payload.weightedForecastByStage.map((r) => [
      { text: sanitizePdfText(r.stageName), fontSize: 8.5 },
      { text: String(r.dealCount), fontSize: 8.5, alignment: "right" as const },
      { text: `${sanitizePdfText(r.winProbability)}%`, fontSize: 8.5, alignment: "right" as const },
      {
        text: `${ccy} ${sanitizePdfText(r.nominalAmountBase)}`,
        fontSize: 8.5,
        alignment: "right" as const,
      },
      {
        text: `${ccy} ${sanitizePdfText(r.weightedAmountBase)}`,
        fontSize: 8.5,
        bold: true,
        alignment: "right" as const,
      },
    ]),
  ];

  const funnelRows: TableCell[][] = [
    [
      { text: "Stage", style: "tableHeader" },
      { text: "Entered", style: "tableHeader", alignment: "right" },
      { text: "Progressed", style: "tableHeader", alignment: "right" },
      { text: "Next Stage", style: "tableHeader" },
      { text: "Conv %", style: "tableHeader", alignment: "right" },
    ],
    ...payload.funnelConversions.map((r) => [
      { text: sanitizePdfText(r.stageName), fontSize: 8.5 },
      { text: String(r.enteredDealCount), fontSize: 8.5, alignment: "right" as const },
      { text: String(r.progressedDealCount), fontSize: 8.5, alignment: "right" as const },
      { text: sanitizePdfText(r.nextStageName ?? "Terminal"), fontSize: 8.5 },
      {
        text: `${sanitizePdfText(r.conversionRatePercent)}%`,
        fontSize: 8.5,
        bold: true,
        alignment: "right" as const,
      },
    ]),
  ];

  const winLossRows: TableCell[][] = [
    [
      { text: "Type", style: "tableHeader" },
      { text: "Reason", style: "tableHeader" },
      { text: "Deals", style: "tableHeader", alignment: "right" },
      { text: "Amount", style: "tableHeader", alignment: "right" },
      { text: "Share %", style: "tableHeader", alignment: "right" },
    ],
    ...(payload.winLossBreakdown.length > 0
      ? payload.winLossBreakdown.map((r) => [
          { text: sanitizePdfText(r.reasonType), fontSize: 8.5 },
          { text: sanitizePdfText(r.reasonLabel), fontSize: 8.5 },
          { text: String(r.dealCount), fontSize: 8.5, alignment: "right" as const },
          {
            text: `${ccy} ${sanitizePdfText(r.totalAmountBase)}`,
            fontSize: 8.5,
            alignment: "right" as const,
          },
          {
            text: `${sanitizePdfText(r.sharePercent)}%`,
            fontSize: 8.5,
            alignment: "right" as const,
          },
        ])
      : [
          [
            { text: "No closed deals in range", colSpan: 5, fontSize: 8.5, color: "#64748B" },
            {},
            {},
            {},
            {},
          ],
        ]),
  ];

  const sourceRows: TableCell[][] = [
    [
      { text: "Lead Source", style: "tableHeader" },
      { text: "Leads", style: "tableHeader", alignment: "right" },
      { text: "Converted", style: "tableHeader", alignment: "right" },
      { text: "Conv %", style: "tableHeader", alignment: "right" },
      { text: "Won Revenue", style: "tableHeader", alignment: "right" },
    ],
    ...(payload.leadSourceRoi.length > 0
      ? payload.leadSourceRoi.map((r) => [
          { text: sanitizePdfText(r.source), fontSize: 8.5 },
          { text: String(r.leadsCount), fontSize: 8.5, alignment: "right" as const },
          { text: String(r.convertedLeadsCount), fontSize: 8.5, alignment: "right" as const },
          {
            text: `${sanitizePdfText(r.conversionRatePercent)}%`,
            fontSize: 8.5,
            alignment: "right" as const,
          },
          {
            text: `${ccy} ${sanitizePdfText(r.wonRevenueBase)}`,
            fontSize: 8.5,
            bold: true,
            alignment: "right" as const,
          },
        ])
      : [
          [
            { text: "No leads in range", colSpan: 5, fontSize: 8.5, color: "#64748B" },
            {},
            {},
            {},
            {},
          ],
        ]),
  ];

  return {
    pageSize: "A4",
    pageMargins: [36, 36, 36, 36],
    defaultStyle: { font: "Helvetica", color: "#1E293B" },
    styles: {
      orgName: { fontSize: 13, bold: true, color: "#0F172A" },
      sectionLabel: { fontSize: 8, bold: true, color: "#334155", margin: [0, 12, 0, 4] },
      tableHeader: { fontSize: 7.5, bold: true, color: "#334155", fillColor: "#F1F5F9" },
    },
    info: {
      title: `Sales Analytics Report ${payload.dateFrom} to ${payload.dateTo}`,
      author: sanitizePdfText(payload.organizationName),
      creator: "BizPilot CRM",
    },
    content: [
      {
        columns: [
          { width: "*", stack: headerLeft },
          {
            width: "auto",
            alignment: "right",
            stack: [
              { text: "EXECUTIVE SALES REPORT", fontSize: 14, bold: true, color: "#0F172A" },
              {
                text: `${sanitizePdfText(payload.dateFrom)} to ${sanitizePdfText(payload.dateTo)} (${sanitizePdfText(payload.timezone)})`,
                fontSize: 8,
                color: "#475569",
              },
              {
                text: `Generated: ${sanitizePdfText(payload.generatedAt)}`,
                fontSize: 7.5,
                color: "#64748B",
              },
            ],
          },
        ],
        margin: [0, 0, 0, 14],
      },
      {
        canvas: [
          { type: "line", x1: 0, y1: 0, x2: 523, y2: 0, lineWidth: 1, lineColor: "#CBD5E1" },
        ],
        margin: [0, 0, 0, 12],
      },
      {
        table: {
          widths: ["*", "*", "*", "*"],
          body: [
            [
              {
                stack: [
                  { text: "OPEN PIPELINE", fontSize: 7, color: "#64748B", bold: true },
                  {
                    text: `${ccy} ${sanitizePdfText(payload.kpis.openPipelineBase)}`,
                    fontSize: 11,
                    bold: true,
                    color: "#0F172A",
                  },
                  {
                    text: `${payload.kpis.openDealsCount} open deals`,
                    fontSize: 7.5,
                    color: "#64748B",
                  },
                ],
              },
              {
                stack: [
                  { text: "WEIGHTED FORECAST", fontSize: 7, color: "#64748B", bold: true },
                  {
                    text: `${ccy} ${sanitizePdfText(payload.kpis.weightedForecastBase)}`,
                    fontSize: 11,
                    bold: true,
                    color: "#1D4ED8",
                  },
                  { text: "Probability-adjusted", fontSize: 7.5, color: "#64748B" },
                ],
              },
              {
                stack: [
                  { text: "WON REVENUE", fontSize: 7, color: "#64748B", bold: true },
                  {
                    text: `${ccy} ${sanitizePdfText(payload.kpis.wonRevenueBase)}`,
                    fontSize: 11,
                    bold: true,
                    color: "#0F766E",
                  },
                  {
                    text: `${payload.kpis.wonDealsCount} won / ${payload.kpis.lostDealsCount} lost`,
                    fontSize: 7.5,
                    color: "#64748B",
                  },
                ],
              },
              {
                stack: [
                  { text: "WIN RATE / CYCLE", fontSize: 7, color: "#64748B", bold: true },
                  {
                    text: `${sanitizePdfText(payload.kpis.winRatePercent)}%`,
                    fontSize: 11,
                    bold: true,
                    color: "#0F172A",
                  },
                  {
                    text: `Avg ${sanitizePdfText(payload.cycleVelocity.meanDays)}d / Med ${sanitizePdfText(payload.cycleVelocity.medianDays)}d`,
                    fontSize: 7.5,
                    color: "#64748B",
                  },
                ],
              },
            ],
          ],
        },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => "#E2E8F0",
          vLineColor: () => "#E2E8F0",
          paddingLeft: () => 6,
          paddingRight: () => 6,
          paddingTop: () => 6,
          paddingBottom: () => 6,
        },
      },
      { text: "WEIGHTED FORECAST BY STAGE", style: "sectionLabel" },
      {
        table: { headerRows: 1, widths: ["*", 45, 50, 95, 95], body: stageRows },
        layout: tableLayout,
      },
      { text: "FUNNEL CONVERSIONS", style: "sectionLabel" },
      {
        table: { headerRows: 1, widths: ["*", 55, 65, 110, 60], body: funnelRows },
        layout: tableLayout,
      },
      { text: "WIN / LOSS BREAKDOWN", style: "sectionLabel" },
      {
        table: { headerRows: 1, widths: [55, "*", 45, 95, 55], body: winLossRows },
        layout: tableLayout,
      },
      { text: "LEAD SOURCE ROI", style: "sectionLabel" },
      {
        table: { headerRows: 1, widths: ["*", 50, 60, 55, 95], body: sourceRows },
        layout: tableLayout,
      },
    ],
  };
}

/**
 * SSRF-safe, bounded-concurrency quotation & executive report PDF renderer using `pdfmake` pure data nodes.
 * Never fetches external URLs; logos must be passed as already-loaded private S3 data URIs.
 */
export class PdfEngineService {
  private readonly printer = new PdfPrinter(STANDARD_FONTS);
  private readonly semaphore: PdfRenderSemaphore;

  constructor(options: PdfRenderSemaphoreOptions) {
    this.semaphore = new PdfRenderSemaphore(options);
  }

  private async renderDoc(docDefinition: TDocumentDefinitions): Promise<Buffer> {
    return this.semaphore.run(async (signal) => {
      return new Promise<Buffer>((resolve, reject) => {
        if (signal.aborted) {
          reject(new ServiceUnavailableError("PDF rendering timed out; please retry shortly", 5));
          return;
        }

        const chunks: Buffer[] = [];
        let settled = false;

        const onAbort = () => {
          if (!settled) {
            settled = true;
            reject(new ServiceUnavailableError("PDF rendering timed out; please retry shortly", 5));
          }
        };
        signal.addEventListener("abort", onAbort, { once: true });

        try {
          const pdfDoc = this.printer.createPdfKitDocument(docDefinition);
          pdfDoc.on("data", (chunk: Buffer) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          pdfDoc.on("end", () => {
            signal.removeEventListener("abort", onAbort);
            if (!settled) {
              settled = true;
              resolve(Buffer.concat(chunks));
            }
          });
          pdfDoc.on("error", (err: unknown) => {
            signal.removeEventListener("abort", onAbort);
            if (!settled) {
              settled = true;
              reject(err);
            }
          });
          pdfDoc.end();
        } catch (err) {
          signal.removeEventListener("abort", onAbort);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      });
    });
  }

  async renderQuotationPdf(payload: QuotationPdfPayload): Promise<Buffer> {
    return this.renderDoc(buildQuotationDocDefinition(payload));
  }

  async renderExecutiveReportPdf(payload: ExecutiveReportPdfPayload): Promise<Buffer> {
    return this.renderDoc(buildExecutiveReportDocDefinition(payload));
  }
}
