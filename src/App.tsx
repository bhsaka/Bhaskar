import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BRAND_OPTIONS,
  GST_RATES,
  INDIAN_STATES,
  PAYMENT_MODES,
  PRODUCT_CATALOG,
  PRODUCT_OPTIONS,
  WARRANTY_OPTIONS,
  formatINR,
  numberToIndianWords,
  todayISODate,
  todayKey,
} from './data/catalog';
import { ConfirmNewModal } from './components/ConfirmNewModal';
import {
  downloadFullInvoicePdf,
  downloadProductsTablePdf,
  type PdfInvoicePayload,
} from './utils/pdfExport';

const SHOP_STORAGE_KEY = 'comp_invoice_shop_v1';
const SEQ_STORAGE_KEY = 'comp_invoice_seq_v1';

interface ShopProfile {
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  shopGst: string;
  notes: string;
}

interface InvoiceItem {
  id: string;
  product: string;
  brand: string;
  customBrand: string;
  details: string;
  hsn: string;
  warranty: string;
  qty: number;
  rate: number;
  gst: number;
}

type TaxType = 'intra' | 'inter';
type PrintOrientation = 'portrait' | 'landscape';

function createEmptyItem(): InvoiceItem {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    product: '',
    brand: '',
    customBrand: '',
    details: '',
    hsn: '',
    warranty: '-',
    qty: 1,
    rate: 0,
    gst: 18,
  };
}

function readNextInvoiceNo(increment: boolean): string {
  const key = todayKey();
  let seq = 1;
  try {
    const saved = JSON.parse(localStorage.getItem(SEQ_STORAGE_KEY) || '{}');
    if (saved.date === key && Number(saved.seq) >= 1) {
      seq = increment ? Number(saved.seq) + 1 : Number(saved.seq);
    }
    localStorage.setItem(SEQ_STORAGE_KEY, JSON.stringify({ date: key, seq }));
  } catch {
    // Ignore storage access errors in private contexts
  }
  return `INV-${key}-${String(seq).padStart(3, '0')}`;
}

function loadSavedShopProfile(): ShopProfile {
  const defaults: ShopProfile = {
    shopName: 'YOUR COMPUTER SHOP',
    shopAddress: '',
    shopPhone: '',
    shopGst: '',
    notes: 'Thank you for your business. Goods once sold will not be taken back.',
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SHOP_STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      shopName: raw.shopName || defaults.shopName,
      shopAddress: raw.shopAddress || '',
      shopPhone: raw.shopPhone || '',
      shopGst: raw.shopGst || '',
      notes: raw.notes || defaults.notes,
    };
  } catch {
    return defaults;
  }
}

export default function App() {
  const [shop, setShop] = useState<ShopProfile>(() => loadSavedShopProfile());
  const [invoiceNo, setInvoiceNo] = useState<string>(() => readNextInvoiceNo(false));
  const [invoiceDate, setInvoiceDate] = useState<string>(() => todayISODate());

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGst, setCustomerGst] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');

  const [items, setItems] = useState<InvoiceItem[]>(() => [createEmptyItem()]);

  const [paymentMode, setPaymentMode] = useState('Cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [discount, setDiscount] = useState<string>('0');
  const [taxType, setTaxType] = useState<TaxType>('intra');
  const [inclusiveGst, setInclusiveGst] = useState(false);

  const [manualWords, setManualWords] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [printOrientation, setPrintOrientation] = useState<PrintOrientation>('landscape');
  const [isPrintPreview, setIsPrintPreview] = useState(false);

  // Persist shop profile changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(shop));
    } catch {
      // Ignore storage access errors
    }
  }, [shop]);

  // Calculate per-line taxable amount and invoice totals
  const computed = useMemo(() => {
    let subtotal = 0;
    let totalTax = 0;

    const lineAmounts = items.map((item) => {
      const q = Math.max(0, Number(item.qty) || 0);
      const r = Math.max(0, Number(item.rate) || 0);
      const g = Math.max(0, Number(item.gst) || 0);
      const total = q * r;

      let base = total;
      let lineTax = 0;

      if (inclusiveGst && g > 0) {
        base = total / (1 + g / 100);
        lineTax = total - base;
      } else {
        base = total;
        lineTax = (base * g) / 100;
      }

      subtotal += base;
      totalTax += lineTax;

      return base;
    });

    const isIntra = taxType === 'intra';
    const cgst = isIntra ? totalTax / 2 : 0;
    const sgst = isIntra ? totalTax / 2 : 0;
    const igst = isIntra ? 0 : totalTax;

    const discountVal = Math.max(0, Number(discount) || 0);
    const rawTotal = Math.max(0, subtotal + totalTax - discountVal);
    const grandTotal = Math.round(rawTotal);
    const roundOff = grandTotal - rawTotal;

    return {
      lineAmounts,
      subtotal,
      cgst,
      sgst,
      igst,
      roundOff,
      grandTotal,
      autoWords: numberToIndianWords(grandTotal),
    };
  }, [items, inclusiveGst, taxType, discount]);

  const displayedWords = manualWords !== null ? manualWords : computed.autoWords;

  const updateItem = (id: string, patch: Partial<InvoiceItem>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleProductChange = (id: string, product: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const catalogEntry = PRODUCT_CATALOG[product];
        if (!catalogEntry) return { ...item, product };
        return {
          ...item,
          product,
          hsn: !item.hsn.trim() && catalogEntry.hsn ? catalogEntry.hsn : item.hsn,
          gst: catalogEntry.gst,
        };
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const remaining = prev.filter((item) => item.id !== id);
      return remaining.length > 0 ? remaining : [createEmptyItem()];
    });
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, createEmptyItem()]);
  };

  const handleClearAndNew = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerGst('');
    setCustomerAddress('');
    setPlaceOfSupply('');
    setPaymentMode('Cash');
    setPaymentRef('');
    setDiscount('0');
    setTaxType('intra');
    setInclusiveGst(false);
    setManualWords(null);
    setItems([createEmptyItem()]);
    setInvoiceDate(todayISODate());
    setInvoiceNo(readNextInvoiceNo(true));
    setConfirmOpen(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const buildPdfPayload = (): PdfInvoicePayload => ({
    orientation: printOrientation,
    shopName: shop.shopName,
    shopAddress: shop.shopAddress,
    shopPhone: shop.shopPhone,
    shopGst: shop.shopGst,
    notes: shop.notes,
    invoiceNo,
    invoiceDate,
    customerName,
    customerPhone,
    customerGst,
    customerAddress,
    placeOfSupply,
    paymentMode,
    paymentRef,
    taxType,
    subtotal: computed.subtotal,
    cgst: computed.cgst,
    sgst: computed.sgst,
    igst: computed.igst,
    discount: Math.max(0, Number(discount) || 0),
    roundOff: computed.roundOff,
    grandTotal: computed.grandTotal,
    amountWords: displayedWords,
    items: items.map((item, idx) => ({
      product: item.product,
      brand: item.brand,
      customBrand: item.customBrand,
      details: item.details,
      hsn: item.hsn,
      warranty: item.warranty,
      qty: Math.max(0, Number(item.qty) || 0),
      rate: Math.max(0, Number(item.rate) || 0),
      gst: Math.max(0, Number(item.gst) || 0),
      amount: computed.lineAmounts[idx] || 0,
    })),
  });

  const displayBrand = (item: InvoiceItem) =>
    item.brand === 'Other' ? item.customBrand : item.brand;

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1756a9] focus:outline-none focus:ring-2 focus:ring-[#1756a9]/20';
  const labelClass = 'block text-xs font-semibold text-slate-600 mb-1';

  return (
    <div className="min-h-screen bg-[#f4f6fa] pb-10 print:bg-white print:pb-0">
      {/* Dynamic @page orientation for print */}
      <style>{`@media print { @page { size: A4 ${printOrientation}; margin: 8mm; } }`}</style>

      {/* Top Workspace Action Bar (hidden during print) */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <span className="font-['Plus_Jakarta_Sans'] text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Tax Invoice Builder
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Print Orientation Segmented Toggle */}
            <div
              className="hidden sm:inline-flex items-center rounded-lg bg-slate-100 p-1"
              role="group"
              aria-label="Paper orientation"
            >
              <button
                type="button"
                onClick={() => setPrintOrientation('portrait')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  printOrientation === 'portrait'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                A4 Portrait
              </button>
              <button
                type="button"
                onClick={() => setPrintOrientation('landscape')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  printOrientation === 'landscape'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                A4 Landscape
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsPrintPreview((prev) => !prev)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                isPrintPreview
                  ? 'border-[#1756a9] bg-[#eef4fc] text-[#1756a9]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isPrintPreview ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  <span>Exit Preview</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  <span className="hidden sm:inline">Print Preview</span>
                  <span className="sm:hidden">Preview</span>
                </>
              )}
            </button>

            {!isPrintPreview && (
              <>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Product</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <FilePlus2 className="h-4 w-4" />
                  <span className="hidden sm:inline">New Invoice</span>
                  <span className="sm:hidden">New</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => downloadFullInvoicePdf(buildPdfPayload())}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1756a9]/30 bg-[#eef4fc] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1756a9] transition-colors hover:bg-[#dce9fa] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1756a9] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#13478d] whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Invoice Container */}
      <div className="mx-auto mt-4 max-w-[1160px] px-3 sm:mt-6 sm:px-6 print:mt-0 print:max-w-none print:px-0">
        {isPrintPreview && (
          <div className="no-print mb-3 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            <span>
              Showing print layout ({printOrientation === 'portrait' ? 'A4 Portrait' : 'A4 Landscape'}). Form controls are simplified for paper output.
            </span>
            <button
              type="button"
              onClick={() => setIsPrintPreview(false)}
              className="font-semibold text-[#1756a9] hover:underline whitespace-nowrap ml-3"
            >
              Back to Edit
            </button>
          </div>
        )}

        <main
          className={`invoice-sheet rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7 ${
            isPrintPreview ? 'mx-auto max-w-[1040px]' : ''
          }`}
        >
          {/* Shop & Invoice Header */}
          <div className="print-avoid-break grid grid-cols-1 gap-5 border-b-[3px] border-[#1756a9] pb-5 md:grid-cols-[1.25fr_1fr] print:grid-cols-[1.25fr_1fr] print:gap-4 print:pb-3">
            {/* Shop Identity */}
            <div className="space-y-2 print:space-y-1">
              {isPrintPreview ? (
                <>
                  <h1 className="text-xl font-extrabold tracking-tight text-[#1756a9] sm:text-2xl">
                    {shop.shopName || 'YOUR COMPUTER SHOP'}
                  </h1>
                  {shop.shopAddress && (
                    <p className="text-xs text-slate-700">{shop.shopAddress}</p>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-700">
                    {shop.shopPhone && <span>Phone: {shop.shopPhone}</span>}
                    {shop.shopGst && <span className="font-mono-num">GSTIN: {shop.shopGst}</span>}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="shopNameInput" className="sr-only">
                      Shop Name
                    </label>
                    <input
                      id="shopNameInput"
                      type="text"
                      value={shop.shopName}
                      onChange={(e) =>
                        setShop((prev) => ({ ...prev, shopName: e.target.value }))
                      }
                      placeholder="YOUR COMPUTER SHOP"
                      className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 -ml-2 font-['Plus_Jakarta_Sans'] text-xl font-extrabold tracking-tight text-[#1756a9] transition-colors hover:border-slate-200 focus:border-[#1756a9] focus:bg-[#f8fbff] focus:outline-none sm:text-2xl print:m-0 print:p-0 print:text-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <input
                      type="text"
                      value={shop.shopAddress}
                      onChange={(e) =>
                        setShop((prev) => ({ ...prev, shopAddress: e.target.value }))
                      }
                      placeholder="Shop address, street, city, PIN"
                      aria-label="Shop address"
                      className={inputClass}
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="tel"
                        value={shop.shopPhone}
                        onChange={(e) =>
                          setShop((prev) => ({ ...prev, shopPhone: e.target.value }))
                        }
                        placeholder="Phone number"
                        aria-label="Shop phone number"
                        className={inputClass}
                      />
                      <input
                        type="text"
                        value={shop.shopGst}
                        onChange={(e) =>
                          setShop((prev) => ({
                            ...prev,
                            shopGst: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="Shop GSTIN (if registered)"
                        aria-label="Shop GSTIN"
                        className={`${inputClass} font-mono-num uppercase`}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Invoice Title & Number/Date */}
            <div className="flex flex-col justify-between">
              <div className="flex items-baseline justify-between md:justify-end">
                <h2 className="text-lg font-extrabold tracking-wide text-[#1756a9] sm:text-xl print:text-base">
                  TAX INVOICE
                </h2>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 print:mt-2 print:grid-cols-2 print:gap-2">
                <div>
                  <label htmlFor="invoiceNo" className={labelClass}>
                    Invoice Number
                  </label>
                  {isPrintPreview ? (
                    <p className="font-mono-num text-sm font-semibold text-slate-900">
                      {invoiceNo}
                    </p>
                  ) : (
                    <input
                      id="invoiceNo"
                      type="text"
                      value={invoiceNo}
                      onChange={(e) => setInvoiceNo(e.target.value)}
                      className={`${inputClass} font-mono-num font-semibold`}
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="invoiceDate" className={labelClass}>
                    Invoice Date
                  </label>
                  {isPrintPreview ? (
                    <p className="font-mono-num text-sm font-semibold text-slate-900">
                      {invoiceDate}
                    </p>
                  ) : (
                    <input
                      id="invoiceDate"
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className={`${inputClass} font-mono-num`}
                    />
                  )}
                </div>
              </div>

              <p className="mt-2.5 text-xs text-slate-500 md:text-right print:mt-1 print:text-right print:text-[10px]">
                Computer Spare Parts &amp; Accessories
              </p>
            </div>
          </div>

          {/* Customer & Supply Metadata */}
          <section
            aria-label="Customer details"
            className="print-avoid-break mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 print:mt-3 print:grid-cols-3 print:gap-2"
          >
            <div>
              <label htmlFor="customerName" className={labelClass}>
                Customer Name
              </label>
              {isPrintPreview ? (
                <p className="text-sm font-medium text-slate-900">
                  {customerName || '—'}
                </p>
              ) : (
                <input
                  id="customerName"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer or business name"
                  className={inputClass}
                />
              )}
            </div>

            <div>
              <label htmlFor="customerPhone" className={labelClass}>
                Mobile Number
              </label>
              {isPrintPreview ? (
                <p className="font-mono-num text-sm text-slate-900">
                  {customerPhone || '—'}
                </p>
              ) : (
                <input
                  id="customerPhone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Customer mobile"
                  className={`${inputClass} font-mono-num`}
                />
              )}
            </div>

            <div>
              <label htmlFor="customerGst" className={labelClass}>
                Customer GSTIN (Optional)
              </label>
              {isPrintPreview ? (
                <p className="font-mono-num text-sm text-slate-900">
                  {customerGst || '—'}
                </p>
              ) : (
                <input
                  id="customerGst"
                  type="text"
                  value={customerGst}
                  onChange={(e) => setCustomerGst(e.target.value.toUpperCase())}
                  placeholder="For B2B GST invoice"
                  className={`${inputClass} font-mono-num uppercase`}
                />
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="customerAddress" className={labelClass}>
                Customer Address
              </label>
              {isPrintPreview ? (
                <p className="text-xs text-slate-800 whitespace-pre-wrap">
                  {customerAddress || '—'}
                </p>
              ) : (
                <textarea
                  id="customerAddress"
                  rows={2}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Billing / delivery address"
                  className={inputClass}
                />
              )}
            </div>

            <div>
              <label htmlFor="placeOfSupply" className={labelClass}>
                Place of Supply / State
              </label>
              {isPrintPreview ? (
                <p className="text-sm text-slate-900">{placeOfSupply || '—'}</p>
              ) : (
                <>
                  <input
                    id="placeOfSupply"
                    type="text"
                    list="indian-states-list"
                    value={placeOfSupply}
                    onChange={(e) => setPlaceOfSupply(e.target.value)}
                    placeholder="e.g. Andhra Pradesh (37)"
                    className={inputClass}
                  />
                  <datalist id="indian-states-list">
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st} />
                    ))}
                  </datalist>
                </>
              )}
            </div>
          </section>

          {/* Product Details Section Header */}
          <div className="mt-6 mb-2.5 flex flex-wrap items-center justify-between gap-2 print:mt-3 print:mb-1.5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h3 className="text-sm font-bold text-slate-900 print:text-xs">
                Product Details
              </h3>
              {!isPrintPreview && (
                <span className="no-print text-xs text-slate-500">
                  <span className="lg:hidden">Scroll horizontally to view all columns</span>
                  <span className="hidden lg:inline">
                    Selecting a product auto-fills standard HSN code and GST rate
                  </span>
                </span>
              )}
            </div>

            {!isPrintPreview && (
              <button
                type="button"
                onClick={() => downloadProductsTablePdf(buildPdfPayload())}
                className="no-print inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1756a9]/40 hover:bg-[#eef4fc] hover:text-[#1756a9] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Table PDF</span>
              </button>
            )}
          </div>

          {/* SIDE-BY-SIDE PRODUCTS TABLE (Horizontally scrollable on mobile & narrow viewports) */}
          <div className="overflow-x-auto rounded-lg border border-slate-300 print:overflow-visible print:rounded-none print:border-0">
            <table className="invoice-table print-only-table w-full min-w-[960px] border-collapse text-left text-xs print:min-w-0">
              <thead>
                <tr className="bg-[#eef4fc] text-[#173d70]">
                  <th className="w-[4%] min-w-[44px] border-b border-r border-slate-300 px-2 py-2.5 font-bold print:border">
                    S.No
                  </th>
                  <th className="w-[15%] min-w-[145px] border-b border-r border-slate-300 px-2 py-2.5 font-bold print:border">
                    Product
                  </th>
                  <th className="w-[12%] min-w-[125px] border-b border-r border-slate-300 px-2 py-2.5 font-bold print:border">
                    Company / Brand
                  </th>
                  <th className="w-[19%] min-w-[160px] border-b border-r border-slate-300 px-2 py-2.5 font-bold print:border">
                    Model / S.N. / Spare Details
                  </th>
                  <th className="w-[7%] min-w-[74px] border-b border-r border-slate-300 px-2 py-2.5 font-bold print:border">
                    HSN
                  </th>
                  <th className="w-[7%] min-w-[72px] border-b border-r border-slate-300 px-2 py-2.5 font-bold print:border">
                    Warranty
                  </th>
                  <th className="w-[6%] min-w-[66px] border-b border-r border-slate-300 px-2 py-2.5 text-right font-bold print:border">
                    Qty
                  </th>
                  <th className="w-[10%] min-w-[92px] border-b border-r border-slate-300 px-2 py-2.5 text-right font-bold print:border">
                    Rate (₹)
                  </th>
                  <th className="w-[7%] min-w-[70px] border-b border-r border-slate-300 px-2 py-2.5 text-right font-bold print:border">
                    GST %
                  </th>
                  <th className="w-[10%] min-w-[100px] border-b border-slate-300 px-2 py-2.5 text-right font-bold print:border">
                    Amount (₹)
                  </th>
                  {!isPrintPreview && (
                    <th className="no-print w-[4%] min-w-[48px] border-b border-l border-slate-300 px-1.5 py-2.5 text-center font-bold">
                      Del
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const lineAmt = computed.lineAmounts[idx] || 0;
                  const brandText = displayBrand(item);
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/70 print:hover:bg-transparent"
                    >
                      <td className="font-mono-num border border-slate-300 px-2 py-1.5 text-slate-700">
                        {idx + 1}
                      </td>

                      {/* Product */}
                      <td className="border border-slate-300 px-1.5 py-1.5">
                        {isPrintPreview ? (
                          <span>{item.product || '—'}</span>
                        ) : (
                          <>
                            <select
                              value={item.product}
                              onChange={(e) =>
                                handleProductChange(item.id, e.target.value)
                              }
                              aria-label={`Product row ${idx + 1}`}
                              className="print-hide-input w-full rounded border border-slate-200 bg-white px-1.5 py-1 text-xs focus:border-[#1756a9] focus:outline-none"
                            >
                              <option value="">Select product</option>
                              {PRODUCT_OPTIONS.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                            <span className="print-only-inline hidden">
                              {item.product || '—'}
                            </span>
                          </>
                        )}
                      </td>

                      {/* Company / Brand */}
                      <td className="border border-slate-300 px-1.5 py-1.5">
                        {isPrintPreview ? (
                          <span>{brandText || '—'}</span>
                        ) : (
                          <>
                            <div className="print-hide-input space-y-1">
                              <select
                                value={item.brand}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    brand: e.target.value,
                                    customBrand:
                                      e.target.value === 'Other'
                                        ? item.customBrand
                                        : '',
                                  })
                                }
                                aria-label={`Brand row ${idx + 1}`}
                                className="w-full rounded border border-slate-200 bg-white px-1.5 py-1 text-xs focus:border-[#1756a9] focus:outline-none"
                              >
                                <option value="">Select</option>
                                {BRAND_OPTIONS.map((b) => (
                                  <option key={b} value={b}>
                                    {b}
                                  </option>
                                ))}
                              </select>
                              {item.brand === 'Other' && (
                                <input
                                  type="text"
                                  value={item.customBrand}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      customBrand: e.target.value,
                                    })
                                  }
                                  placeholder="Company name"
                                  className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-[#1756a9] focus:outline-none"
                                />
                              )}
                            </div>
                            <span className="print-only-inline hidden">
                              {brandText || '—'}
                            </span>
                          </>
                        )}
                      </td>

                      {/* Model / S.N. / Spare Details */}
                      <td className="border border-slate-300 px-1.5 py-1.5">
                        {isPrintPreview ? (
                          <span className="break-words">{item.details || '—'}</span>
                        ) : (
                          <>
                            <input
                              type="text"
                              value={item.details}
                              onChange={(e) =>
                                updateItem(item.id, { details: e.target.value })
                              }
                              placeholder="Model, S/N, specs"
                              aria-label={`Details row ${idx + 1}`}
                              className="print-hide-input w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-[#1756a9] focus:outline-none"
                            />
                            <span className="print-only-inline hidden break-words">
                              {item.details || ''}
                            </span>
                          </>
                        )}
                      </td>

                      {/* HSN */}
                      <td className="border border-slate-300 px-1.5 py-1.5">
                        {isPrintPreview ? (
                          <span className="font-mono-num">{item.hsn || '—'}</span>
                        ) : (
                          <>
                            <input
                              type="text"
                              value={item.hsn}
                              onChange={(e) =>
                                updateItem(item.id, { hsn: e.target.value })
                              }
                              placeholder="HSN"
                              aria-label={`HSN row ${idx + 1}`}
                              className="print-hide-input font-mono-num w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-[#1756a9] focus:outline-none"
                            />
                            <span className="print-only-inline font-mono-num hidden">
                              {item.hsn || ''}
                            </span>
                          </>
                        )}
                      </td>

                      {/* Warranty */}
                      <td className="border border-slate-300 px-1.5 py-1.5">
                        {isPrintPreview ? (
                          <span>{item.warranty}</span>
                        ) : (
                          <>
                            <select
                              value={item.warranty}
                              onChange={(e) =>
                                updateItem(item.id, { warranty: e.target.value })
                              }
                              aria-label={`Warranty row ${idx + 1}`}
                              className="print-hide-input w-full rounded border border-slate-200 bg-white px-1 py-1 text-xs focus:border-[#1756a9] focus:outline-none"
                            >
                              {WARRANTY_OPTIONS.map((w) => (
                                <option key={w} value={w}>
                                  {w}
                                </option>
                              ))}
                            </select>
                            <span className="print-only-inline hidden">
                              {item.warranty}
                            </span>
                          </>
                        )}
                      </td>

                      {/* Qty */}
                      <td className="border border-slate-300 px-1.5 py-1.5 text-right">
                        {isPrintPreview ? (
                          <span className="font-mono-num">{item.qty}</span>
                        ) : (
                          <>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={item.qty}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  qty: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`Quantity row ${idx + 1}`}
                              className="print-hide-input font-mono-num w-full rounded border border-slate-200 px-1.5 py-1 text-right text-xs focus:border-[#1756a9] focus:outline-none"
                            />
                            <span className="print-only-inline font-mono-num hidden">
                              {item.qty}
                            </span>
                          </>
                        )}
                      </td>

                      {/* Rate */}
                      <td className="border border-slate-300 px-1.5 py-1.5 text-right">
                        {isPrintPreview ? (
                          <span className="font-mono-num">
                            {Number(item.rate).toFixed(2)}
                          </span>
                        ) : (
                          <>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.rate}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  rate: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`Rate row ${idx + 1}`}
                              className="print-hide-input font-mono-num w-full rounded border border-slate-200 px-1.5 py-1 text-right text-xs focus:border-[#1756a9] focus:outline-none"
                            />
                            <span className="print-only-inline font-mono-num hidden">
                              {Number(item.rate).toFixed(2)}
                            </span>
                          </>
                        )}
                      </td>

                      {/* GST % */}
                      <td className="border border-slate-300 px-1.5 py-1.5 text-right">
                        {isPrintPreview ? (
                          <span className="font-mono-num">{item.gst}%</span>
                        ) : (
                          <>
                            <select
                              value={item.gst}
                              onChange={(e) =>
                                updateItem(item.id, { gst: Number(e.target.value) })
                              }
                              aria-label={`GST rate row ${idx + 1}`}
                              className="print-hide-input font-mono-num w-full rounded border border-slate-200 bg-white px-1 py-1 text-right text-xs focus:border-[#1756a9] focus:outline-none"
                            >
                              {GST_RATES.map((g) => (
                                <option key={g} value={g}>
                                  {g}%
                                </option>
                              ))}
                            </select>
                            <span className="print-only-inline font-mono-num hidden">
                              {item.gst}%
                            </span>
                          </>
                        )}
                      </td>

                      {/* Taxable Amount */}
                      <td className="font-mono-num border border-slate-300 px-2 py-1.5 text-right font-semibold text-slate-900">
                        {formatINR(lineAmt)}
                      </td>

                      {/* Remove */}
                      {!isPrintPreview && (
                        <td className="no-print border border-slate-300 px-1.5 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            title="Remove row"
                            aria-label={`Remove row ${idx + 1}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded bg-red-50 text-red-700 transition-colors hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!isPrintPreview && (
            <div className="no-print mt-3">
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-[#1756a9] hover:bg-[#eef4fc]/60 hover:text-[#1756a9] sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            </div>
          )}

          {/* Bottom Summary: Words, Payment, Notes + GST Totals */}
          <div className="print-avoid-break mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px] print:mt-4 print:grid-cols-[1fr_270px] print:gap-4">
            {/* Left Column: Amount in Words, Payment, Notes */}
            <div className="space-y-3.5 print:space-y-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="wordsInput" className="text-xs font-semibold text-slate-600">
                    Amount in Words
                  </label>
                  {manualWords !== null && !isPrintPreview && (
                    <button
                      type="button"
                      onClick={() => setManualWords(null)}
                      className="no-print inline-flex items-center gap-1 text-xs font-medium text-[#1756a9] hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset to auto</span>
                    </button>
                  )}
                </div>
                {isPrintPreview ? (
                  <p className="text-xs font-semibold text-slate-900">
                    {displayedWords}
                  </p>
                ) : (
                  <textarea
                    id="wordsInput"
                    rows={2}
                    value={displayedWords}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManualWords(val.trim().length === 0 ? null : val);
                    }}
                    placeholder="Auto-calculated from Grand Total"
                    className={`${inputClass} font-medium`}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2 print:gap-2">
                <div>
                  <label htmlFor="paymentMode" className={labelClass}>
                    Payment Mode
                  </label>
                  {isPrintPreview ? (
                    <p className="text-xs font-medium text-slate-900">
                      {PAYMENT_MODES.find((m) => m.value === paymentMode)?.label ||
                        paymentMode}
                    </p>
                  ) : (
                    <select
                      id="paymentMode"
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      className={inputClass}
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label htmlFor="paymentRef" className={labelClass}>
                    Payment Ref / UPI Note
                  </label>
                  {isPrintPreview ? (
                    <p className="font-mono-num text-xs text-slate-900">
                      {paymentRef || '—'}
                    </p>
                  ) : (
                    <input
                      id="paymentRef"
                      type="text"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="Txn ID or note (optional)"
                      className={inputClass}
                    />
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="notesInput" className={labelClass}>
                  Notes / Terms
                </label>
                {isPrintPreview ? (
                  <p className="text-xs text-slate-700 whitespace-pre-wrap">
                    {shop.notes}
                  </p>
                ) : (
                  <textarea
                    id="notesInput"
                    rows={2}
                    value={shop.notes}
                    onChange={(e) =>
                      setShop((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Thank you for your business. Goods once sold will not be taken back."
                    className={inputClass}
                  />
                )}
              </div>
            </div>

            {/* Right Column: Tax & Grand Total Box */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 print:rounded-none print:border-slate-300 print:bg-white print:p-2.5">
              <div className="divide-y divide-slate-200 text-sm print:text-xs">
                <div className="flex items-center justify-between py-2 print:py-1">
                  <span className="text-slate-600">Subtotal (Taxable)</span>
                  <strong className="font-mono-num text-slate-900">
                    {formatINR(computed.subtotal)}
                  </strong>
                </div>

                {taxType === 'intra' ? (
                  <>
                    <div className="flex items-center justify-between py-2 print:py-1">
                      <span className="text-slate-600">CGST</span>
                      <strong className="font-mono-num text-slate-900">
                        {formatINR(computed.cgst)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between py-2 print:py-1">
                      <span className="text-slate-600">SGST</span>
                      <strong className="font-mono-num text-slate-900">
                        {formatINR(computed.sgst)}
                      </strong>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between py-2 print:py-1">
                    <span className="text-slate-600">IGST</span>
                    <strong className="font-mono-num text-slate-900">
                      {formatINR(computed.igst)}
                    </strong>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 py-2 print:py-1">
                  <label htmlFor="discountInput" className="text-slate-600">
                    Discount (₹)
                  </label>
                  {isPrintPreview ? (
                    <strong className="font-mono-num text-slate-900">
                      {formatINR(Number(discount) || 0)}
                    </strong>
                  ) : (
                    <>
                      <input
                        id="discountInput"
                        type="number"
                        min={0}
                        step="0.01"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="print-hide-input font-mono-num w-28 rounded-md border border-slate-300 bg-white px-2 py-1 text-right text-sm text-slate-900 focus:border-[#1756a9] focus:outline-none"
                      />
                      <strong className="print-only-inline font-mono-num hidden text-slate-900">
                        {formatINR(Number(discount) || 0)}
                      </strong>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between py-2 print:py-1">
                  <span className="text-slate-600">Round Off</span>
                  <strong className="font-mono-num text-slate-900">
                    {(computed.roundOff < 0 ? '-' : '+') +
                      formatINR(Math.abs(computed.roundOff))}
                  </strong>
                </div>

                <div className="flex items-center justify-between pt-3 text-base font-extrabold text-[#1756a9] sm:text-lg print:pt-2 print:text-sm">
                  <span>Grand Total</span>
                  <strong className="font-mono-num">
                    {formatINR(computed.grandTotal)}
                  </strong>
                </div>
              </div>

              {!isPrintPreview && (
                <div className="no-print mt-4 space-y-3 border-t border-slate-200 pt-3">
                  <div>
                    <label htmlFor="taxType" className={labelClass}>
                      Tax Type
                    </label>
                    <select
                      id="taxType"
                      value={taxType}
                      onChange={(e) => setTaxType(e.target.value as TaxType)}
                      className={inputClass}
                    >
                      <option value="intra">CGST + SGST (Within State)</option>
                      <option value="inter">IGST (Other State)</option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={inclusiveGst}
                      onChange={(e) => setInclusiveGst(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#1756a9] focus:ring-[#1756a9]"
                    />
                    <span>Entered rates include GST</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Signature Footer */}
          <div className="print-avoid-break mt-10 flex flex-col justify-between gap-8 border-t border-slate-200 pt-6 text-xs text-slate-700 sm:flex-row sm:items-end print:mt-6 print:flex-row print:pt-4">
            <div>
              <p className="font-semibold text-slate-800">Customer Signature</p>
            </div>
            <div className="sm:text-right print:text-right">
              <p>
                For{' '}
                <strong className="text-slate-900">
                  {shop.shopName.trim() || 'YOUR COMPUTER SHOP'}
                </strong>
              </p>
              <p className="mt-8 font-semibold text-slate-800 print:mt-6">
                Authorized Signatory
              </p>
            </div>
          </div>
        </main>
      </div>

      <ConfirmNewModal
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleClearAndNew}
      />
    </div>
  );
}
