export interface CatalogEntry {
  hsn: string;
  gst: number;
}

export const PRODUCT_CATALOG: Record<string, CatalogEntry> = {
  Keyboard: { hsn: '8471', gst: 18 },
  Mouse: { hsn: '8471', gst: 18 },
  Monitor: { hsn: '8528', gst: 18 },
  Motherboard: { hsn: '8473', gst: 18 },
  'Processor / CPU': { hsn: '8473', gst: 18 },
  RAM: { hsn: '8473', gst: 18 },
  'HDD (Hard Disk)': { hsn: '8471', gst: 18 },
  SSD: { hsn: '8471', gst: 18 },
  'Pen Drive': { hsn: '8523', gst: 18 },
  'Memory Card': { hsn: '8523', gst: 18 },
  Cabinet: { hsn: '8473', gst: 18 },
  'SMPS / Power Supply': { hsn: '8504', gst: 18 },
  'CPU Fan / Cooler': { hsn: '8414', gst: 18 },
  'Graphics Card': { hsn: '8473', gst: 18 },
  'Sound Card': { hsn: '8473', gst: 18 },
  'Network Card / LAN Card': { hsn: '8517', gst: 18 },
  'Wi-Fi Adapter': { hsn: '8517', gst: 18 },
  Webcam: { hsn: '8525', gst: 18 },
  Headphones: { hsn: '8518', gst: 18 },
  Speakers: { hsn: '8518', gst: 18 },
  Microphone: { hsn: '8518', gst: 18 },
  UPS: { hsn: '8504', gst: 18 },
  Inverter: { hsn: '8504', gst: 18 },
  Laptop: { hsn: '8471', gst: 18 },
  'Desktop Computer': { hsn: '8471', gst: 18 },
  'All-in-One Computer': { hsn: '8471', gst: 18 },
  'Laptop Battery': { hsn: '8507', gst: 18 },
  'Laptop Charger / Adapter': { hsn: '8504', gst: 18 },
  'Laptop Keyboard': { hsn: '8473', gst: 18 },
  'Laptop Screen / Display': { hsn: '8528', gst: 18 },
  'Laptop Hinges': { hsn: '8473', gst: 18 },
  'Laptop Body / Case': { hsn: '8473', gst: 18 },
  Printer: { hsn: '8443', gst: 18 },
  'Inkjet Printer': { hsn: '8443', gst: 18 },
  'Laser Printer': { hsn: '8443', gst: 18 },
  'Dot Matrix Printer': { hsn: '8443', gst: 18 },
  'Printer Cartridge': { hsn: '8443', gst: 18 },
  Toner: { hsn: '8443', gst: 18 },
  'Ink Bottle': { hsn: '3215', gst: 18 },
  'Drum Unit': { hsn: '8443', gst: 18 },
  Scanner: { hsn: '8471', gst: 18 },
  Photocopier: { hsn: '8443', gst: 18 },
  Projector: { hsn: '8528', gst: 18 },
  'HDMI Cable': { hsn: '8544', gst: 18 },
  'VGA Cable': { hsn: '8544', gst: 18 },
  'USB Cable': { hsn: '8544', gst: 18 },
  'LAN Cable': { hsn: '8544', gst: 18 },
  'Power Cable': { hsn: '8544', gst: 18 },
  'SATA Cable': { hsn: '8544', gst: 18 },
  'DisplayPort Cable': { hsn: '8544', gst: 18 },
  'Audio Cable': { hsn: '8544', gst: 18 },
  'Converter / Adapter': { hsn: '8544', gst: 18 },
  'USB Hub': { hsn: '8471', gst: 18 },
  Router: { hsn: '8517', gst: 18 },
  Switch: { hsn: '8517', gst: 18 },
  Modem: { hsn: '8517', gst: 18 },
  Connector: { hsn: '8536', gst: 18 },
  'Cooling Pad': { hsn: '8473', gst: 18 },
  'Mouse Pad': { hsn: '3926', gst: 18 },
  'Computer Table': { hsn: '9403', gst: 18 },
  'Service / Repair Charge': { hsn: '9987', gst: 18 },
  Other: { hsn: '', gst: 18 },
};

export const PRODUCT_OPTIONS = Object.keys(PRODUCT_CATALOG);

export const BRAND_OPTIONS = [
  'HP',
  'Dell',
  'Lenovo',
  'Acer',
  'ASUS',
  'Samsung',
  'LG',
  'Logitech',
  'Intel',
  'AMD',
  'Canon',
  'Epson',
  'Zebronics',
  'Ant Esports',
  'Corsair',
  'Kingston',
  'Western Digital',
  'Seagate',
  'TP-Link',
  'D-Link',
  'Brother',
  'Crucial',
  'Gigabyte',
  'MSI',
  'APC',
  'Other',
];

export const WARRANTY_OPTIONS = ['-', '3M', '6M', '1Y', '2Y', '3Y', '5Y'];

export const GST_RATES = [0, 5, 12, 18, 28];

export const PAYMENT_MODES = [
  { value: 'Cash', label: 'Cash' },
  { value: 'UPI', label: 'UPI / QR' },
  { value: 'Card', label: 'Card' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Credit', label: 'Credit / Pending' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh (37)',
  'Assam (18)',
  'Bihar (10)',
  'Chandigarh (04)',
  'Chhattisgarh (22)',
  'Delhi (07)',
  'Goa (30)',
  'Gujarat (24)',
  'Haryana (06)',
  'Himachal Pradesh (02)',
  'Jammu & Kashmir (01)',
  'Jharkhand (20)',
  'Karnataka (29)',
  'Kerala (32)',
  'Madhya Pradesh (23)',
  'Maharashtra (27)',
  'Odisha (21)',
  'Punjab (03)',
  'Rajasthan (08)',
  'Tamil Nadu (33)',
  'Telangana (36)',
  'Uttar Pradesh (09)',
  'Uttarakhand (05)',
  'West Bengal (19)',
];

export function formatINR(value: number): string {
  return (
    '₹' +
    (Number(value) || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function numberToIndianWords(numInput: number): string {
  let num = Math.round(Number(numInput) || 0);
  if (num === 0) return 'Rupees Zero Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  const two = (n: number) =>
    n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');

  const three = (n: number) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : '');
  };

  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;

  if (crore) parts.push(three(crore) + ' Crore');
  if (lakh) parts.push(two(lakh) + ' Lakh');
  if (thousand) parts.push(two(thousand) + ' Thousand');
  if (num) parts.push(three(num));

  return 'Rupees ' + parts.join(' ') + ' Only';
}

export function todayKey(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('');
}

export function todayISODate(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
