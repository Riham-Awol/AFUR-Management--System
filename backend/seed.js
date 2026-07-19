/* Seeds sample windshield inventory so the app isn't empty on first run. */
require('dotenv').config();
const mongoose = require('mongoose');
const { Product, StockMovement, Supplier, Staff, Customer } = require('./src/models');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/afur';

const products = [
  { code: 'FW-COR-01', name: 'Front Windshield — Toyota Corolla', category: 'Front Windshield', vehicle: 'Toyota Corolla', costPrice: 3500, sellPrice: 5200, stock: 12, reorderLevel: 4 },
  { code: 'FW-VIT-01', name: 'Front Windshield — Toyota Vitz', category: 'Front Windshield', vehicle: 'Toyota Vitz', costPrice: 3200, sellPrice: 4800, stock: 8, reorderLevel: 4 },
  { code: 'RW-COR-01', name: 'Rear Windshield — Toyota Corolla', category: 'Rear Windshield', vehicle: 'Toyota Corolla', costPrice: 2800, sellPrice: 4200, stock: 6, reorderLevel: 3 },
  { code: 'SLF-COR-01', name: 'Side Glass Left Front (Driver) — Corolla', category: 'Side Left (Front)', vehicle: 'Toyota Corolla', costPrice: 900, sellPrice: 1500, stock: 15, reorderLevel: 5 },
  { code: 'SRF-COR-01', name: 'Side Glass Right Front — Corolla', category: 'Side Right (Front)', vehicle: 'Toyota Corolla', costPrice: 900, sellPrice: 1500, stock: 14, reorderLevel: 5 },
  { code: 'SLR-COR-01', name: 'Side Glass Left Rear — Corolla', category: 'Side Left (Rear)', vehicle: 'Toyota Corolla', costPrice: 850, sellPrice: 1400, stock: 10, reorderLevel: 5 },
  { code: 'SRR-COR-01', name: 'Side Glass Right Rear — Corolla', category: 'Side Right (Rear)', vehicle: 'Toyota Corolla', costPrice: 850, sellPrice: 1400, stock: 2, reorderLevel: 5 },
  { code: 'WF-HIA-01', name: 'Windshield With Frame — Toyota Hiace', category: 'With Frame', vehicle: 'Toyota Hiace', costPrice: 6500, sellPrice: 9500, stock: 4, reorderLevel: 2 },
  { code: 'SM-UNI-01', name: 'Small Glass (Quarter/Vent) — Universal', category: 'Small Glass', vehicle: 'Universal', costPrice: 350, sellPrice: 700, stock: 25, reorderLevel: 8 },
  { code: 'MC-UNI-01', name: 'Mica — Universal Sheet', category: 'Mica', vehicle: 'Universal', costPrice: 200, sellPrice: 450, stock: 40, reorderLevel: 10 },
];

async function run() {
  await mongoose.connect(MONGO_URI);
  const count = await Product.countDocuments();
  if (count > 0) {
    console.log(`Database already has ${count} products — skipping seed.`);
    process.exit(0);
  }
  const created = await Product.insertMany(products);
  await StockMovement.insertMany(
    created.map((p) => ({
      product: p._id,
      productName: p.name,
      type: 'initial',
      qty: p.stock,
      note: 'Opening stock (seed)',
    }))
  );
  await Supplier.create({
    name: 'Dubai Auto Glass Trading',
    contactPerson: 'Ahmed',
    phone: '+971-50-0000000',
    paymentTerms: 'Net 30',
  });
  await Staff.create({ name: 'Shop Admin', role: 'Manager', commissionRate: 0 });
  await Customer.create({ name: 'Walk-in Garage (Bole)', phone: '0911-000000' });
  console.log(`Seeded ${created.length} products + 1 supplier, 1 staff, 1 customer.`);
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
