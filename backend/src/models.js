const mongoose = require('mongoose');
const { Schema } = mongoose;

/* ------------------------------------------------------------------ */
/* Counter — auto-incrementing document numbers (SAL-0001, PUR-0001)   */
/* ------------------------------------------------------------------ */
const counterSchema = new Schema({
  key: { type: String, unique: true },
  seq: { type: Number, default: 0 },
});
const Counter = mongoose.model('Counter', counterSchema);

async function nextNumber(key, prefix) {
  const c = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${String(c.seq).padStart(5, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Product                                                             */
/* ------------------------------------------------------------------ */
const productSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    vehicle: { type: String, trim: true, default: '' }, // fits which car model
    costPrice: { type: Number, required: true, min: 0 },
    sellPrice: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0 },
    reorderLevel: { type: Number, default: 3 },
    location: { type: String, trim: true, default: 'Main Store' },
    notes: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
productSchema.index({ name: 'text', code: 'text', vehicle: 'text' });
const Product = mongoose.model('Product', productSchema);

/* ------------------------------------------------------------------ */
/* Stock movement audit trail                                          */
/* ------------------------------------------------------------------ */
const stockMovementSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: String,
    type: {
      type: String,
      enum: ['initial', 'purchase', 'sale', 'adjustment', 'transfer', 'void'],
      required: true,
    },
    qty: { type: Number, required: true }, // signed: + adds stock, - removes
    fromLocation: String,
    toLocation: String,
    refNumber: String, // sale/purchase number
    note: String,
  },
  { timestamps: true }
);
const StockMovement = mongoose.model('StockMovement', stockMovementSchema);

/* ------------------------------------------------------------------ */
/* Customer / Supplier / Staff                                         */
/* ------------------------------------------------------------------ */
const customerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);
const Customer = mongoose.model('Customer', customerSchema);

const supplierSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    paymentTerms: { type: String, trim: true, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);
const Supplier = mongoose.model('Supplier', supplierSchema);

const staffSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    role: { type: String, trim: true, default: 'Sales' },
    commissionRate: { type: Number, default: 0 }, // % of sale total
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
const Staff = mongoose.model('Staff', staffSchema);

/* ------------------------------------------------------------------ */
/* Sale (also holds drafts)                                            */
/* ------------------------------------------------------------------ */
const saleItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    code: String,
    name: String,
    qty: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, default: 0 },
    discount: { type: Number, default: 0 }, // per-line discount amount
  },
  { _id: false }
);

const paymentSchema = new Schema(
  {
    method: {
      type: String,
      enum: ['Cash', 'Card', 'Mobile Wallet', 'PayPal', 'Bank Transfer', 'Other'],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleSchema = new Schema(
  {
    number: { type: String, unique: true },
    date: { type: Date, default: Date.now },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer' },
    customerName: { type: String, default: 'Walk-in' },
    staff: { type: Schema.Types.ObjectId, ref: 'Staff' },
    staffName: { type: String, default: '' },
    items: { type: [saleItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 }, // line discounts + order discount
    taxRate: { type: Number, default: 0.15 },
    tax: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    cogs: { type: Number, default: 0 },
    payments: { type: [paymentSchema], default: [] },
    paid: { type: Boolean, default: false },
    status: { type: String, enum: ['completed', 'draft', 'void'], default: 'completed' },
    notes: { type: String, default: '' },
    offlineId: { type: String, index: true, sparse: true }, // dedupe offline sync
  },
  { timestamps: true }
);
const Sale = mongoose.model('Sale', saleSchema);

/* ------------------------------------------------------------------ */
/* Purchase order                                                      */
/* ------------------------------------------------------------------ */
const purchaseItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    code: String,
    name: String,
    qty: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const purchaseSchema = new Schema(
  {
    number: { type: String, unique: true },
    date: { type: Date, default: Date.now },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    supplierName: { type: String, default: '' },
    items: { type: [purchaseItemSchema], default: [] },
    total: { type: Number, default: 0 },
    status: { type: String, enum: ['ordered', 'received', 'cancelled'], default: 'ordered' },
    receivedAt: Date,
    paid: { type: Boolean, default: false },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);
const Purchase = mongoose.model('Purchase', purchaseSchema);

/* ------------------------------------------------------------------ */
/* Expense                                                             */
/* ------------------------------------------------------------------ */
const expenseSchema = new Schema(
  {
    date: { type: Date, default: Date.now },
    category: {
      type: String,
      enum: ['Rent', 'Utilities', 'Wages', 'Transport', 'Marketing', 'Maintenance', 'Tax', 'Other'],
      default: 'Other',
    },
    description: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, default: 'Cash' },
  },
  { timestamps: true }
);
const Expense = mongoose.model('Expense', expenseSchema);

/* ------------------------------------------------------------------ */
/* Cash-drawer shift                                                   */
/* ------------------------------------------------------------------ */
const shiftSchema = new Schema(
  {
    staff: { type: Schema.Types.ObjectId, ref: 'Staff' },
    staffName: { type: String, default: '' },
    openedAt: { type: Date, default: Date.now },
    closedAt: Date,
    openingCash: { type: Number, required: true, min: 0 },
    closingCash: Number, // counted at close
    expectedCash: Number, // opening + cash payments during shift
    difference: Number,
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);
const Shift = mongoose.model('Shift', shiftSchema);

module.exports = {
  Counter,
  nextNumber,
  Product,
  StockMovement,
  Customer,
  Supplier,
  Staff,
  Sale,
  Purchase,
  Expense,
  Shift,
};
