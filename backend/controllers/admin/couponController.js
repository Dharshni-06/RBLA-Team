// Architect: SP
const Coupon = require('../../models/Coupon');
const CouponUsage = require('../../models/CouponUsage');
const Product = require('../../models/Product');
const mongoose = require('mongoose');

// Helper to format/validate dates
const parseDate = (d) => {
  if (!d) return null;
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * Get all coupons for the logged-in admin's store
 */
exports.getAllCoupons = async (req, res) => {
  try {
    const adminStore = req.adminStore;
    const { status, search } = req.query;

    const query = { store: adminStore };

    if (status === 'active') {
      query.isActive = true;
      query.expiryDate = { $gt: new Date() };
    } else if (status === 'inactive') {
      query.isActive = false;
    } else if (status === 'expired') {
      query.expiryDate = { $lte: new Date() };
    } else if (status === 'upcoming') {
      query.startDate = { $gt: new Date() };
    }

    if (search && search.trim()) {
      query.code = new RegExp(search.trim(), 'i');
    }

    const coupons = await Coupon.find(query)
      .populate('applicableProducts', 'name new_price store image_url images')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: coupons
    });
  } catch (error) {
    console.error('Admin getAllCoupons error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch coupons: ' + error.message
    });
  }
};

/**
 * Get a single coupon by ID for admin's store
 */
exports.getCouponById = async (req, res) => {
  try {
    const { id } = req.params;
    const adminStore = req.adminStore;

    const coupon = await Coupon.findOne({ _id: id, store: adminStore })
      .populate('applicableProducts', 'name new_price store image_url images');

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found or you do not have permission to view it'
      });
    }

    return res.status(200).json({
      success: true,
      data: coupon
    });
  } catch (error) {
    console.error('Admin getCouponById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch coupon details'
    });
  }
};

/**
 * Create a new coupon for admin's store
 */
exports.createCoupon = async (req, res) => {
  try {
    const adminStore = req.adminStore;
    const adminId = req.admin._id;

    const {
      code,
      discountType,
      discountValue,
      minimumPurchaseAmount,
      maximumDiscountAmount,
      applicableProducts,
      startDate,
      expiryDate,
      usageLimit,
      perUserLimit,
      isActive
    } = req.body;

    // 1. Code validation
    if (!code || typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid coupon code.'
      });
    }

    const normalizedCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code can only contain letters, numbers, hyphens, and underscores.'
      });
    }

    const existing = await Coupon.findOne({ code: normalizedCode });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code already exists. Please choose another code.'
      });
    }

    // 2. Discount validation
    const numDiscountValue = Number(discountValue);
    if (isNaN(numDiscountValue) || numDiscountValue <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Discount value must be greater than 0.'
      });
    }

    if (discountType === 'percentage') {
      if (numDiscountValue > 100) {
        return res.status(400).json({
          success: false,
          message: 'Percentage discount cannot exceed 100%.'
        });
      }
    } else if (discountType !== 'fixed') {
      return res.status(400).json({
        success: false,
        message: 'Discount type must be either percentage or fixed.'
      });
    }

    // 3. Minimum purchase validation
    const numMinPurchase = minimumPurchaseAmount !== undefined && minimumPurchaseAmount !== '' ? Number(minimumPurchaseAmount) : 0;
    if (isNaN(numMinPurchase) || numMinPurchase < 0) {
      return res.status(400).json({
        success: false,
        message: 'Minimum purchase amount must be 0 or greater.'
      });
    }

    // 4. Maximum discount validation
    let numMaxDiscount = null;
    if (maximumDiscountAmount !== undefined && maximumDiscountAmount !== '' && maximumDiscountAmount !== null) {
      numMaxDiscount = Number(maximumDiscountAmount);
      if (isNaN(numMaxDiscount) || numMaxDiscount < 0) {
        return res.status(400).json({
          success: false,
          message: 'Maximum discount amount must be 0 or greater.'
        });
      }
    }

    // 5. Date validation
    const parsedStart = parseDate(startDate) || new Date();
    const parsedExpiry = parseDate(expiryDate);

    if (!parsedExpiry) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid expiry date and time.'
      });
    }

    const now = new Date();
    // Allow up to 3 minutes leeway for clock differences
    if (parsedStart < new Date(now.getTime() - 3 * 60 * 1000)) {
      return res.status(400).json({
        success: false,
        message: 'Start date and time must be in the future.'
      });
    }

    if (parsedExpiry <= parsedStart) {
      return res.status(400).json({
        success: false,
        message: 'Expiry date and time must be later than the start date and time.'
      });
    }

    // 6. Validate product ownership (CRITICAL SECURITY CHECK)
    const productIds = Array.isArray(applicableProducts) ? applicableProducts : [];
    if (productIds.length > 0) {
      // Validate all IDs are valid
      for (const pid of productIds) {
        if (!mongoose.isValidObjectId(pid)) {
          return res.status(400).json({
            success: false,
            message: `Invalid product ID format: ${pid}`
          });
        }
      }

      // Check product store ownership in database
      const productsInDB = await Product.find({ _id: { $in: productIds } });
      if (productsInDB.length !== productIds.length) {
        return res.status(400).json({
          success: false,
          message: 'One or more selected products do not exist.'
        });
      }

      const foreignProduct = productsInDB.find(p => p.store !== adminStore);
      if (foreignProduct) {
        return res.status(403).json({
          success: false,
          message: `Access denied: Product '${foreignProduct.name}' belongs to ${foreignProduct.store}. You can only assign coupons to products in your store (${adminStore}).`
        });
      }
    }

    // 7. Limits validation
    let numUsageLimit = null;
    if (usageLimit !== undefined && usageLimit !== '' && usageLimit !== null) {
      numUsageLimit = Number(usageLimit);
      if (isNaN(numUsageLimit) || numUsageLimit < 1) {
        return res.status(400).json({
          success: false,
          message: 'Usage limit must be at least 1.'
        });
      }
    }

    let numPerUserLimit = 1;
    if (perUserLimit !== undefined && perUserLimit !== '' && perUserLimit !== null) {
      numPerUserLimit = Number(perUserLimit);
      if (isNaN(numPerUserLimit) || numPerUserLimit < 1) {
        return res.status(400).json({
          success: false,
          message: 'Per-user limit must be at least 1.'
        });
      }
    }

    // Create coupon
    const newCoupon = new Coupon({
      code: normalizedCode,
      discountType,
      discountValue: numDiscountValue,
      minimumPurchaseAmount: numMinPurchase,
      maximumDiscountAmount: numMaxDiscount,
      appliesToAllProducts: false,
      applicableProducts: productIds,
      startDate: parsedStart,
      expiryDate: parsedExpiry,
      usageLimit: numUsageLimit,
      perUserLimit: numPerUserLimit,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      createdByRole: 'admin',
      createdByAdmin: adminId,
      store: adminStore
    });

    const savedCoupon = await newCoupon.save();

    return res.status(201).json({
      success: true,
      message: 'Coupon created successfully',
      data: savedCoupon
    });
  } catch (error) {
    console.error('Admin createCoupon error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code already exists. Please choose another code.'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to create coupon: ' + error.message
    });
  }
};

/**
 * Update an existing coupon for admin's store
 */
exports.updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const adminStore = req.adminStore;

    const coupon = await Coupon.findOne({ _id: id, store: adminStore });
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found or access denied'
      });
    }

    const {
      code,
      discountType,
      discountValue,
      minimumPurchaseAmount,
      maximumDiscountAmount,
      applicableProducts,
      startDate,
      expiryDate,
      usageLimit,
      perUserLimit,
      isActive
    } = req.body;

    // Check code uniqueness if changed
    if (code) {
      const normalizedCode = code.trim().toUpperCase();
      if (normalizedCode !== coupon.code) {
        if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
          return res.status(400).json({
            success: false,
            message: 'Coupon code can only contain letters, numbers, hyphens, and underscores.'
          });
        }
        const existing = await Coupon.findOne({ code: normalizedCode, _id: { $ne: id } });
        if (existing) {
          return res.status(400).json({
            success: false,
            message: 'Coupon code already exists. Please choose another code.'
          });
        }
        coupon.code = normalizedCode;
      }
    }

    if (discountType !== undefined) {
      if (!['percentage', 'fixed'].includes(discountType)) {
        return res.status(400).json({
          success: false,
          message: 'Discount type must be either percentage or fixed.'
        });
      }
      coupon.discountType = discountType;
    }

    if (discountValue !== undefined) {
      const numVal = Number(discountValue);
      if (isNaN(numVal) || numVal <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Discount value must be greater than 0.'
        });
      }
      if (coupon.discountType === 'percentage' && numVal > 100) {
        return res.status(400).json({
          success: false,
          message: 'Percentage discount cannot exceed 100%.'
        });
      }
      coupon.discountValue = numVal;
    }

    if (minimumPurchaseAmount !== undefined) {
      const numMin = Number(minimumPurchaseAmount);
      if (isNaN(numMin) || numMin < 0) {
        return res.status(400).json({
          success: false,
          message: 'Minimum purchase amount must be 0 or greater.'
        });
      }
      coupon.minimumPurchaseAmount = numMin;
    }

    if (maximumDiscountAmount !== undefined) {
      if (maximumDiscountAmount === '' || maximumDiscountAmount === null) {
        coupon.maximumDiscountAmount = null;
      } else {
        const numMax = Number(maximumDiscountAmount);
        if (isNaN(numMax) || numMax < 0) {
          return res.status(400).json({
            success: false,
            message: 'Maximum discount amount must be 0 or greater.'
          });
        }
        coupon.maximumDiscountAmount = numMax;
      }
    }

    if (startDate) {
      const parsedStart = parseDate(startDate);
      if (parsedStart) coupon.startDate = parsedStart;
    }

    if (expiryDate) {
      const parsedExpiry = parseDate(expiryDate);
      if (!parsedExpiry) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid expiry date and time.'
        });
      }
      if (parsedExpiry <= coupon.startDate) {
        return res.status(400).json({
          success: false,
          message: 'Expiry date and time must be later than the start date and time.'
        });
      }
      coupon.expiryDate = parsedExpiry;
    }

    // Ownership check for applicable products
    if (applicableProducts !== undefined) {
      const productIds = Array.isArray(applicableProducts) ? applicableProducts : [];
      if (productIds.length > 0) {
        const productsInDB = await Product.find({ _id: { $in: productIds } });
        const foreignProduct = productsInDB.find(p => p.store !== adminStore);
        if (foreignProduct) {
          return res.status(403).json({
            success: false,
            message: `Access denied: Product '${foreignProduct.name}' belongs to ${foreignProduct.store}. You can only assign coupons to your own products.`
          });
        }
      }
      coupon.applicableProducts = productIds;
    }

    if (usageLimit !== undefined) {
      if (usageLimit === '' || usageLimit === null) {
        coupon.usageLimit = null;
      } else {
        const numLimit = Number(usageLimit);
        if (isNaN(numLimit) || numLimit < 1) {
          return res.status(400).json({
            success: false,
            message: 'Usage limit must be at least 1.'
          });
        }
        coupon.usageLimit = numLimit;
      }
    }

    if (perUserLimit !== undefined) {
      const numUserLimit = Number(perUserLimit);
      if (isNaN(numUserLimit) || numUserLimit < 1) {
        return res.status(400).json({
          success: false,
          message: 'Per-user limit must be at least 1.'
        });
      }
      coupon.perUserLimit = numUserLimit;
    }

    if (isActive !== undefined) {
      coupon.isActive = Boolean(isActive);
    }

    const updatedCoupon = await coupon.save();

    return res.status(200).json({
      success: true,
      message: 'Coupon updated successfully',
      data: updatedCoupon
    });
  } catch (error) {
    console.error('Admin updateCoupon error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update coupon: ' + error.message
    });
  }
};

/**
 * Toggle active / inactive status of a coupon
 */
exports.toggleCouponStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const adminStore = req.adminStore;

    const coupon = await Coupon.findOne({ _id: id, store: adminStore });
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found or access denied'
      });
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    return res.status(200).json({
      success: true,
      message: `Coupon is now ${coupon.isActive ? 'active' : 'inactive'}`,
      data: coupon
    });
  } catch (error) {
    console.error('Admin toggleCouponStatus error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to toggle coupon status'
    });
  }
};

/**
 * Delete a coupon
 */
exports.deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const adminStore = req.adminStore;

    const coupon = await Coupon.findOneAndDelete({ _id: id, store: adminStore });
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found or access denied'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Coupon deleted successfully'
    });
  } catch (error) {
    console.error('Admin deleteCoupon error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete coupon'
    });
  }
};

/**
 * Get usage history of a coupon
 */
exports.getCouponUsage = async (req, res) => {
  try {
    const { id } = req.params;
    const adminStore = req.adminStore;

    const coupon = await Coupon.findOne({ _id: id, store: adminStore });
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found or access denied'
      });
    }

    const usages = await CouponUsage.find({ couponId: id })
      .populate('userId', 'name email')
      .populate('orderId', 'orderNumber totalPrice createdAt')
      .sort({ usedAt: -1 });

    return res.status(200).json({
      success: true,
      data: usages
    });
  } catch (error) {
    console.error('Admin getCouponUsage error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch coupon usage'
    });
  }
};
