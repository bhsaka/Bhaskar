import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfInvoiceItem {
  product: string;
  brand: string;
  customBrand: string;
  details: string;
  hsn: string;
  warranty: string;
  qty: number;
  rate: number;
  gst: number;
  amount: number;
}

export interface PdfInvoicePayload {
  orientation: 'portrait' | 'landscape';
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  shopGst: string;
  notes: string;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  customerPhone: string;
  customerGst: string;
  customerAddress: string;
  placeOfSupply: string;
  paymentMode: string;
  paymentRef: string;
  taxType: 'intra' | 'inter';
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  discount: number;
  roundOff: number;
  grandTotal: number;
  amountWords: string;
  items: PdfInvoiceItem[];
}

function pdfMoney(value: number): string {
  return (
    'Rs. ' +
    (Number(value) || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function pdfNum(value: number): string {
  return (Number(value) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function buildTableRows(items: PdfInvoiceItem[]) {
  return items.map((item, idx) => {
    const brandName = item.brand === 'Other' ? item.customBrand : item.brand;
    return [
      String(idx + 1),
      item.product || '-',
      brandName || '-',
      item.details || '-',
      item.hsn || '-',
      item.warranty || '-',
      String(item.qty),
      pdfNum(item.rate),
      `${item.gst}%`,
      pdfNum(item.amount),
    ];
  });
}

export function downloadProductsTablePdf(data: PdfInvoicePayload): void {
  const doc = new jsPDF({
    orientation: data.orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(23, 86, 169);
  doc.text(data.shopName.trim() || 'YOUR COMPUTER SHOP', margin, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const subParts = [
    data.invoiceNo ? `Invoice: ${data.invoiceNo}` : '',
    data.invoiceDate ? `Date: ${data.invoiceDate}` : '',
    data.customerName ? `Customer: ${data.customerName}` : '',
  ].filter(Boolean);
  doc.text(subParts.join('  |  ') || 'Product Details Table', margin, 22);

  autoTable(doc, {
    startY: 27,
    margin: { left: margin, right: margin },
    head: [
      [
        'S.No',
        'Product',
        'Company / Brand',
        'Model / S.N. / Details',
        'HSN',
        'Warranty',
        'Qty',
        'Rate (Rs.)',
        'GST %',
        'Amount (Rs.)',
      ],
    ],
    body: buildTableRows(data.items),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [238, 244, 252],
      textColor: [23, 61, 112],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'center', cellWidth: 16 },
      6: { halign: 'right', cellWidth: 12 },
      7: { halign: 'right', cellWidth: 22 },
      8: { halign: 'right', cellWidth: 14 },
      9: { halign: 'right', cellWidth: 25, fontStyle: 'bold' },
    },
  });

  const finalY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 86, 169);
  doc.text(
    `Grand Total: ${pdfMoney(data.grandTotal)}`,
    pageWidth - margin,
    finalY + 8,
    { align: 'right' }
  );

  const safeInv = (data.invoiceNo || 'products').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeInv}_products_table.pdf`);
}

export function downloadFullInvoicePdf(data: PdfInvoicePayload): void {
  const doc = new jsPDF({
    orientation: data.orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  let y = 14;

  // Shop Name & Invoice Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(23, 86, 169);
  doc.text(data.shopName.trim() || 'YOUR COMPUTER SHOP', margin, y);

  doc.setFontSize(14);
  doc.text('TAX INVOICE', pageWidth - margin, y, { align: 'right' });

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);

  if (data.shopAddress) {
    const addrLines = doc.splitTextToSize(data.shopAddress, (pageWidth - margin * 2) * 0.55);
    doc.text(addrLines, margin, y);
    y += addrLines.length * 4;
  }
  const shopContact = [
    data.shopPhone ? `Phone: ${data.shopPhone}` : '',
    data.shopGst ? `GSTIN: ${data.shopGst}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  if (shopContact) {
    doc.text(shopContact, margin, y);
    y += 4;
  }

  // Right-side invoice meta
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Invoice No: ${data.invoiceNo || '-'}`, pageWidth - margin, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${data.invoiceDate || '-'}`, pageWidth - margin, 25, { align: 'right' });
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Computer Spare Parts & Accessories', pageWidth - margin, 30, { align: 'right' });

  const dividerY = Math.max(y + 2, 34);
  doc.setDrawColor(23, 86, 169);
  doc.setLineWidth(0.7);
  doc.line(margin, dividerY, pageWidth - margin, dividerY);

  // Customer Details
  let cy = dividerY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('BILL TO', margin, cy);
  cy += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.customerName || 'Walk-in Customer', margin, cy);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const rightMetaX = pageWidth * 0.56;
  if (data.customerPhone) {
    doc.text(`Mobile: ${data.customerPhone}`, rightMetaX, cy);
  }
  cy += 4.2;

  if (data.customerAddress) {
    const custAddr = doc.splitTextToSize(data.customerAddress, pageWidth * 0.48);
    doc.text(custAddr, margin, cy);
    cy += custAddr.length * 3.8;
  }
  if (data.customerGst) {
    doc.text(`Customer GSTIN: ${data.customerGst}`, rightMetaX, cy - 4.2);
  }
  if (data.placeOfSupply) {
    doc.text(`Place of Supply: ${data.placeOfSupply}`, rightMetaX, cy);
    cy += 4;
  }

  // Products Table
  autoTable(doc, {
    startY: cy + 3,
    margin: { left: margin, right: margin },
    head: [
      [
        'S.No',
        'Product',
        'Company / Brand',
        'Model / S.N. / Details',
        'HSN',
        'Warranty',
        'Qty',
        'Rate (Rs.)',
        'GST %',
        'Amount (Rs.)',
      ],
    ],
    body: buildTableRows(data.items),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [238, 244, 252],
      textColor: [23, 61, 112],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      4: { halign: 'center', cellWidth: 15 },
      5: { halign: 'center', cellWidth: 15 },
      6: { halign: 'right', cellWidth: 11 },
      7: { halign: 'right', cellWidth: 21 },
      8: { halign: 'right', cellWidth: 13 },
      9: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
    },
  });

  let afterTableY =
    ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cy + 30) +
    6;

  // Ensure bottom summary & signatures fit on page
  if (afterTableY + 52 > pageHeight - 10) {
    doc.addPage();
    afterTableY = 16;
  }

  const leftColWidth = pageWidth - margin * 2 - 74;
  const totalsX = pageWidth - margin - 68;
  const totalsW = 68;

  // Left: Words, Payment, Notes
  let ly = afterTableY;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Amount in Words:', margin, ly);
  ly += 4;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  const wordsLines = doc.splitTextToSize(data.amountWords, leftColWidth);
  doc.text(wordsLines, margin, ly);
  ly += wordsLines.length * 4 + 3;

  doc.setFont('helvetica', 'normal');
  doc.text(
    `Payment Mode: ${data.paymentMode}${data.paymentRef ? `  (${data.paymentRef})` : ''}`,
    margin,
    ly
  );
  ly += 5;

  if (data.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Notes / Terms:', margin, ly);
    ly += 4;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(data.notes, leftColWidth);
    doc.text(noteLines, margin, ly);
    ly += noteLines.length * 3.8;
  }

  // Right: Totals summary box
  const summaryRows: Array<[string, string, boolean?]> = [
    ['Subtotal (Taxable)', pdfMoney(data.subtotal)],
    ...(data.taxType === 'intra'
      ? ([
          ['CGST', pdfMoney(data.cgst)],
          ['SGST', pdfMoney(data.sgst)],
        ] as Array<[string, string]>)
      : ([['IGST', pdfMoney(data.igst)]] as Array<[string, string]>)),
    ['Discount', pdfMoney(data.discount)],
    [
      'Round Off',
      `${data.roundOff < 0 ? '-' : '+'}${pdfMoney(Math.abs(data.roundOff))}`,
    ],
    ['Grand Total', pdfMoney(data.grandTotal), true],
  ];

  let ry = afterTableY;
  const boxHeight = summaryRows.length * 6 + 4;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(totalsX, ry - 3, totalsW, boxHeight);

  summaryRows.forEach(([label, val, isGrand], idx) => {
    const rowY = ry + 1.5 + idx * 6;
    if (isGrand) {
      doc.setDrawColor(203, 213, 225);
      doc.line(totalsX + 2, rowY - 3.8, totalsX + totalsW - 2, rowY - 3.8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(23, 86, 169);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
    }
    doc.text(label, totalsX + 3, rowY);
    doc.setFont('helvetica', 'bold');
    doc.text(val, totalsX + totalsW - 3, rowY, { align: 'right' });
  });

  // Signatures
  const signY = Math.max(ly + 14, ry + boxHeight + 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Customer Signature', margin, signY);
  doc.text(
    `For ${data.shopName.trim() || 'YOUR COMPUTER SHOP'}`,
    pageWidth - margin,
    signY - 6,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'bold');
  doc.text('Authorized Signatory', pageWidth - margin, signY, { align: 'right' });

  const safeInv = (data.invoiceNo || 'tax_invoice').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeInv}.pdf`);
}
