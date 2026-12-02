// Architect: SP
const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
  code: {
    type: String,
    required: [true, 'Coupon code is required'],
    unique: true,
    trim: true,
    uppercase: true
  },
  discountType: {
    type: String,
    enum: {
      values: ['percentage', 'fixed'],
      message: 'Discount type must be either percentage or fixed'
    },
    default: 'percentage',
    required: [true, 'Discount type is required']
  },
  discountValue: {
    type: Number,
    required: [true, 'Discount value is required'],
    min: [0.01, 'Discount value must be greater than 0']
  },
  minimumPurchaseAmount: {
    type: Number,
    default: 0,
    min: [0, 'Minimum purchase amount cannot be negative']
  },
  maximumDiscountAmount: {
    type: Number,
    default: null,
    validate: {
      validator: function(v) {
        return v === null || v === undefined || v >= 0;
      },
      message: 'Maximum discount amount must be non-negative'
    }
  },
  appliesToAllProducts: {
    type: Boolean,
    default: false
  },
  applicableProducts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  startDate: {
    type: Date,
    required: [true, 'Start date and time is required'],
    default: Date.now
  },
  expiryDate: {
    type: Date,
    required: [true, 'Expiry date and time is required']
  },
  usageLimit: {
    type: Number,
    default: null,
    validate: {
      validator: function(v) {
        return v === null || v === undefined || v >= 1;
      },
      message: 'Usage limit must be at least 1'
    }
  },
  usageCount: {
    type: Number,
    default: 0,
    min: 0
  },
  perUserLimit: {
    type: Number,
    default: 1,
    min: [1, 'Per-user limit must be at least 1']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdByRole: {
    type: String,
    enum: ['superadmin', 'admin'],
    required: true
  },
  createdByAdmin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null
  },
  createdBySuperadmin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Superadmin',
    default: null
  },
  store: {
    type: String, // Store name e.g. 'entrepreneur 1' or 'all' for superadmin global
    required: true
  }
}, {
  timestamps: true
});

// Ensure code is stored trimmed and uppercase
couponSchema.pre('save', function(next) {
  if (this.code) {
    this.code = this.code.trim().toUpperCase();
  }
  next();
});

const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);
module.exports = Coupon;
