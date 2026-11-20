/**
 * PRO-Shorts-Studio — Official Dummy Data Standard (scenes/_lib/dummy-data.js)
 *
 * Sumber tunggal: production-spec.md §3.5
 * Seluruh visual UI, tabel, invoice, chat bot, log, dan dokumen WAJIB 100%
 * menggunakan entitas fiktif PT. ONE PIECE INDONESIA. Dilarang memakai data asli.
 */
(function initDummyData(global) {
  'use strict';

  const DummyData = {
    company: {
      name: 'PT. ONE PIECE INDONESIA',
      shortName: 'ONE PIECE ID',
      npwp: '01.999.888.7-054.000',
      address: 'Jl. Grand Line Raya No. 56, East Blue',
      domain: 'onepiece-indonesia.example',
    },

    areas: [
      { code: 'EBL', name: 'East Blue' },
      { code: 'GRL', name: 'Grand Line' },
      { code: 'ALB', name: 'Alabasta' },
      { code: 'WNO', name: 'Wano' },
      { code: 'W7N', name: 'Water Seven' },
    ],

    customers: [
      { id: 'CUST-001', name: 'CV. Grand Line Jaya', area: 'GRL', creditLimit: 250_000_000, outstanding: 112_500_000, status: 'ACTIVE' },
      { id: 'CUST-002', name: 'UD. Alabasta Makmur', area: 'ALB', creditLimit: 150_000_000, outstanding: 164_200_000, status: 'OVER_LIMIT' },
      { id: 'CUST-003', name: 'PT. Wano Sejahtera', area: 'WNO', creditLimit: 320_000_000, outstanding: 88_000_000, status: 'ACTIVE' },
      { id: 'CUST-004', name: 'Toko Water Seven', area: 'W7N', creditLimit: 95_000_000, outstanding: 41_750_000, status: 'ACTIVE' },
      { id: 'CUST-005', name: 'CV. Dressrosa Sentosa', area: 'GRL', creditLimit: 180_000_000, outstanding: 92_400_000, status: 'WARNING' },
      { id: 'CUST-006', name: 'PT. Egghead Teknologi', area: 'EBL', creditLimit: 400_000_000, outstanding: 125_000_000, status: 'ACTIVE' },
    ],

    staff: [
      { id: 'STF-01', name: 'Monkey D. Luffy', role: 'Area Manager', area: 'EBL' },
      { id: 'STF-02', name: 'Nami', role: 'Keuangan', area: 'GRL' },
      { id: 'STF-03', name: 'Roronoa Zoro', role: 'Sales', area: 'WNO' },
      { id: 'STF-04', name: 'Vinsmoke Sanji', role: 'Sales', area: 'ALB' },
      { id: 'STF-05', name: 'Usopp', role: 'Operator', area: 'W7N' },
      { id: 'STF-06', name: 'Nico Robin', role: 'Admin Analitik', area: 'GRL' },
      { id: 'STF-07', name: 'Franky', role: 'Server/IT', area: 'W7N' },
    ],

    products: [
      { sku: 'PRD-001', name: 'Gomu Agro Plus 1L', unit: 'Botol', price: 145_000 },
      { sku: 'PRD-002', name: 'Mera Nutrisi Max 500ml', unit: 'Botol', price: 98_500 },
      { sku: 'PRD-003', name: 'Haki Booster Granular 25kg', unit: 'Sak', price: 425_000 },
      { sku: 'PRD-004', name: 'Sunny Grow Konsentrat', unit: 'Jerigen', price: 310_000 },
      { sku: 'PRD-005', name: 'Log Pose Module', unit: 'Unit', price: 780_000 },
      { sku: 'PRD-006', name: 'Thousand Sunny Kit', unit: 'Paket', price: 1_250_000 },
    ],

    documents: {
      salesOrders: [
        { number: '048/XI/26/EBL', customer: 'PT. Egghead Teknologi', sales: 'Roronoa Zoro', total: 42_800_000, status: 'PAID' },
        { number: '049/XI/26/GRL', customer: 'CV. Grand Line Jaya', sales: 'Vinsmoke Sanji', total: 38_500_000, status: 'SYNCED' },
        { number: '050/XI/26/ALB', customer: 'UD. Alabasta Makmur', sales: 'Vinsmoke Sanji', total: 27_400_000, status: 'BLOCKED' },
      ],
      invoices: [
        { number: 'INV-048', so: '048/XI/26/EBL', customer: 'PT. Egghead Teknologi', amount: 42_800_000, taxFile: 'FP_010-26-8812.pdf', status: 'MATCHED' },
        { number: 'INV-049', so: '049/XI/26/GRL', customer: 'CV. Grand Line Jaya', amount: 38_500_000, taxFile: 'FP_010-26-8813.pdf', status: 'PARTIAL' },
      ],
      taxInvoices: ['FP_010-26-8812.pdf', 'FP_010-26-8813.pdf'],
    },
  };

  global.DummyData = DummyData;
})(window);

