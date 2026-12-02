// Architect: SP
const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  customerEmail: {
    type: String,
    lowercase: true,
    trim: true
  },
  // New specification fields (relaxed schema-level validation for backwards compatibility)
  userid: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User'
  },
  items: [
    {
      productid: { 
        type: mongoose.Schema.Types.Mixed // Number or ObjectId
      },
      productName: { 
        type: String 
      },
      quantity: { 
        type: Number, 
        min: 1 
      },
      price: { 
        type: Number 
      },
      store: {
        type: String,
        trim: true
      },
      gstRate: {
        type: Number,
        default: 0
      },
      hsnCode: {
        type: String,
        trim: true
      },
      taxableAmount: {
        type: Number
      },
      cgst: {
        type: Number,
        default: 0
      },
      sgst: {
        type: Number,
        default: 0
      },
      igst: {
        type: Number,
        default: 0
      },
      totalGst: {
        type: Number,
        default: 0
      },
      totalWithTax: {
        type: Number
      },
      images: [{ 
        type: String 
      }]
    }
  ],
  shippingAddress: {
    name: String,
    address: String,
    city: String,
    state: String,
    postalCode: String,
    pincode: String,
    country: String,
    phone: String,
    
    // Legacy fields for compatibility
    fullName: String
  },
  billingAddress: {
    name: String,
    address: String,
    city: String,
    state: String,
    postalCode: String,
    pincode: String,
    country: String,
    phone: String,
    
    // Legacy fields for compatibility
    fullName: String
  },
  paymentMethod: { 
    type: String, 
    enum: ['Razorpay', 'Credit Card', 'Debit Card', 'UPI', 'COD']
  },
  paymentStatus: { 
    type: String, 
    enum: ['Pending', 'Paid', 'Failed', 'Refunded', 'Unpaid', 'COD', 'Completed'], 
    default: 'Pending' 
  },
  totalPrice: { 
    type: Number 
  },
  subtotal: {
    type: Number
  },
  taxableAmount: {
    type: Number,
    default: 0
  },
  gstRate: {
    type: Number,
    default: 0
  },
  totalGst: {
    type: Number,
    default: 0
  },
  cgst: {
    type: Number,
    default: 0
  },
  sgst: {
    type: Number,
    default: 0
  },
  igst: {
    type: Number,
    default: 0
  },
  isInterState: {
    type: Boolean,
    default: false
  },
  placeOfSupply: {
    type: String,
    default: 'Tamil Nadu'
  },
  sellerState: {
    type: String,
    default: 'Tamil Nadu'
  },
  sellerGstin: {
    type: String,
    default: ''
  },
  shippingFee: {
    type: Number,
    default: 0
  },
  platformFee: {
    type: Number,
    default: 0
  },
  discount: {
    type: Number,
    default: 0
  },
  taxBreakdown: {
    type: mongoose.Schema.Types.Mixed
  },
  cgstRateLabel: {
    type: String,
    trim: true
  },
  sgstRateLabel: {
    type: String,
    trim: true
  },
  igstRateLabel: {
    type: String,
    trim: true
  },
  store: {
    type: String,
    trim: true
  },
  stores: [{
    type: String,
    trim: true
  }],
  invoiceNumber: {
    type: String,
    trim: true
  },
  invoiceDate: {
    type: Date,
    default: Date.now
  },
  orderStatus: { 
    type: String, 
    enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Canceled'], 
    default: 'Pending' 
  },
  cancelReason: {
    type: String
  },
  razorpay_order_id: { 
    type: String 
  },
  orderedDate: { 
    type: Date, 
    default: Date.now 
  },
  orderDate: { 
    type: Date, 
    default: Date.now 
  },
  orderedTime: { 
    type: String, 
    default: () => new Date().toLocaleTimeString() 
  },

  // Legacy fields for backwards compatibility with Braintree and admin controllers
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },
  products: [{
    product: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Product' 
    },
    name: String,
    productName: String,
    quantity: { 
      type: Number 
    },
    price: { 
      type: Number 
    },
    store: {
      type: String,
      trim: true
    },
    gstRate: {
      type: Number,
      default: 0
    },
    hsnCode: {
      type: String,
      trim: true
    },
    taxableAmount: {
      type: Number
    },
    cgst: {
      type: Number,
      default: 0
    },
    sgst: {
      type: Number,
      default: 0
    },
    igst: {
      type: Number,
      default: 0
    },
    totalGst: {
      type: Number,
      default: 0
    },
    totalWithTax: {
      type: Number
    }
  }],
  totalAmount: { 
    type: Number 
  },
  orderNumber: { 
    type: String 
  },
  deliveryDate: { 
    type: Date 
  },
  coupon: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Coupon'
  },
  couponCode: {
    type: String,
    trim: true,
    uppercase: true
  },
  discountAmount: {
    type: Number,
    default: 0
  },
  subtotal: {
    type: Number
  }
}, {
  timestamps: true
});

// Pre-save hook to populate compatibility fields automatically and validate IDs
orderSchema.pre('save', async function(next) {
  // Enforce that user identity is present
  if (!this.userid && !this.user) {
    return next(new Error('Path `userid` or `user` is required.'));
  }

  // Sync user IDs
  if (this.userid && !this.user) {
    this.user = this.userid;
  } else if (this.user && !this.userid) {
    this.userid = this.user;
  }

  // Populate customerEmail from user if missing
  if (!this.customerEmail && (this.user || this.userid)) {
    try {
      const User = mongoose.models.User || require('./user/User');
      const u = await User.findById(this.user || this.userid).select('email');
      if (u && u.email) {
        this.customerEmail = u.email.trim().toLowerCase();
      }
    } catch (e) {
      // ignore
    }
  }

  // Sync totals
  if (this.totalPrice !== undefined && this.totalAmount === undefined) {
    this.totalAmount = this.totalPrice;
  } else if (this.totalAmount !== undefined && this.totalPrice === undefined) {
    this.totalPrice = this.totalAmount;
  }

  // Sync dates
  if (this.orderedDate && !this.orderDate) {
    this.orderDate = this.orderedDate;
  } else if (this.orderDate && !this.orderedDate) {
    this.orderedDate = this.orderDate;
  }

  // Enforce that a total price exists
  if (this.totalPrice === undefined && this.totalAmount === undefined) {
    return next(new Error('Path `totalPrice` or `totalAmount` is required.'));
  }

  // Sync paymentMethod
  if (!this.paymentMethod) {
    if (this.paymentStatus === 'COD') {
      this.paymentMethod = 'COD';
    } else if (this.paymentStatus === 'Paid') {
      this.paymentMethod = 'Credit Card'; // Default fallback for successful payments
    } else {
      this.paymentMethod = 'Razorpay';
    }
  }

  // Sync items array <-> products array with store and tax data
  if (this.items && this.items.length > 0 && (!this.products || this.products.length === 0)) {
    this.products = this.items
      .filter(item => mongoose.isValidObjectId(item.productid))
      .map(item => ({
        product: item.productid,
        name: item.productName || 'Product',
        productName: item.productName || 'Product',
        quantity: item.quantity,
        price: item.price,
        store: item.store || '',
        gstRate: item.gstRate || 0,
        hsnCode: item.hsnCode || '',
        taxableAmount: item.taxableAmount || (item.price * item.quantity),
        cgst: item.cgst || 0,
        sgst: item.sgst || 0,
        igst: item.igst || 0,
        totalGst: item.totalGst || 0,
        totalWithTax: item.totalWithTax || (item.price * item.quantity)
      }));
  } else if (this.products && this.products.length > 0 && (!this.items || this.items.length === 0)) {
    this.items = this.products.map(p => ({
      productid: p.product,
      productName: p.name || p.productName || 'Product',
      quantity: p.quantity,
      price: p.price,
      store: p.store || '',
      gstRate: p.gstRate || 0,
      hsnCode: p.hsnCode || '',
      taxableAmount: p.taxableAmount || (p.price * p.quantity),
      cgst: p.cgst || 0,
      sgst: p.sgst || 0,
      igst: p.igst || 0,
      totalGst: p.totalGst || 0,
      totalWithTax: p.totalWithTax || (p.price * p.quantity),
      images: []
    }));
  }

  // Sync store / stores if present in items or products
  const collectedStores = new Set();
  if (this.items && this.items.length > 0) {
    this.items.forEach(it => { if (it.store) collectedStores.add(it.store); });
  }
  if (this.products && this.products.length > 0) {
    this.products.forEach(p => { if (p.store) collectedStores.add(p.store); });
  }
  if (collectedStores.size > 0) {
    this.stores = Array.from(collectedStores);
    if (!this.store) {
      this.store = this.stores[0];
    }
  }

  // Sync address fields between old (fullName/pincode/state) and new formats (name/postalCode/country)
  const syncAddress = (addr) => {
    if (addr) {
      if (addr.fullName && !addr.name) addr.name = addr.fullName;
      if (addr.name && !addr.fullName) addr.fullName = addr.name;
      
      if (addr.pincode && !addr.postalCode) addr.postalCode = addr.pincode;
      if (addr.postalCode && !addr.pincode) addr.pincode = addr.postalCode;
      
      if (!addr.country) addr.country = 'India';
      if (!addr.state && addr.city) {
        // Fallback for well known cities
        if (/chennai|coimbatore|madurai|salem|tiruchirappalli/i.test(addr.city)) addr.state = 'Tamil Nadu';
        else if (/bangalore|bengaluru/i.test(addr.city)) addr.state = 'Karnataka';
        else if (/mumbai|pune/i.test(addr.city)) addr.state = 'Maharashtra';
        else if (/delhi/i.test(addr.city)) addr.state = 'Delhi';
      }
    }
  };

  syncAddress(this.shippingAddress);
  syncAddress(this.billingAddress);

  // Generate orderNumber if missing
  if (!this.orderNumber) {
    const latestOrder = await this.constructor.findOne({}, {}, { sort: { 'createdAt': -1 } });
    let nextNumber = '000001';
    if (latestOrder && latestOrder.orderNumber) {
      const lastNumber = parseInt(latestOrder.orderNumber.slice(-6));
      if (!isNaN(lastNumber)) {
        nextNumber = String(lastNumber + 1).padStart(6, '0');
      }
    }
    this.orderNumber = `RBLA${nextNumber}`;
  }

  // Ensure invoiceNumber is synced with orderNumber
  if (!this.invoiceNumber) {
    this.invoiceNumber = `INV-${this.orderNumber}`;
  }
  if (!this.invoiceDate) {
    this.invoiceDate = this.orderDate || this.orderedDate || new Date();
  }

  next();
});

const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
module.exports = Order;
