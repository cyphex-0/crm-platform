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
 * SSRF-safe, bounded-concurrency quotation PDF renderer using `pdfmake` pure data nodes.
 * Never fetches external URLs; logos must be passed as already-loaded private S3 data URIs.
 */
export class PdfEngineService {
  private readonly printer = new PdfPrinter(STANDARD_FONTS);
  private readonly semaphore: PdfRenderSemaphore;

  constructor(options: PdfRenderSemaphoreOptions) {
    this.semaphore = new PdfRenderSemaphore(options);
  }

  async renderQuotationPdf(payload: QuotationPdfPayload): Promise<Buffer> {
    return this.semaphore.run(async (signal) => {
      const docDefinition = buildQuotationDocDefinition(payload);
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
}
