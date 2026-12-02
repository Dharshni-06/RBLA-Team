// Architect: SP
const Coupon = require('../models/Coupon');
const CouponUsage = require('../models/CouponUsage');
const Product = require('../models/Product');
const mongoose = require('mongoose');

/**
 * Validates a coupon against cart items and an optional user,
 * re-fetches product prices from DB to prevent client manipulation,
 * and calculates the authoritative discount amount.
 * 
 * @param {Object} params
 * @param {string} params.couponCode - The coupon code to check
 * @param {Array} params.cartItems - Items in the cart [{ product/productId/productid, quantity, ... }]
 * @param {string} [params.userId] - Optional user ID for per-user usage limit checks
 * @returns {Promise<Object>} Result object with validation status, calculated discount and totals
 */
const validateAndCalculateCoupon = async ({ couponCode, cartItems, userId }) => {
  if (!couponCode || typeof couponCode !== 'string' || !couponCode.trim()) {
    return {
      valid: false,
      message: 'Please enter a valid coupon code.'
    };
  }

  const normalizedCode = couponCode.trim().toUpperCase();

  // 1. Fetch coupon by uppercase code
  const coupon = await Coupon.findOne({ code: normalizedCode });
  if (!coupon) {
    return {
      valid: false,
      message: 'Invalid coupon code.'
    };
  }

  // 2. Check active status
  if (!coupon.isActive) {
    return {
      valid: false,
      message: 'This coupon is currently inactive.'
    };
  }

  const now = new Date();

  // 3. Check start date/time
  if (coupon.startDate && new Date(coupon.startDate) > now) {
    return {
      valid: false,
      message: 'This coupon is not active yet.'
    };
  }

  // 4. Check expiry date/time
  if (coupon.expiryDate && new Date(coupon.expiryDate) <= now) {
    return {
      valid: false,
      message: 'This coupon has expired.'
    };
  }

  // 5. Check overall usage limit
  if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usageCount >= coupon.usageLimit) {
    return {
      valid: false,
      message: 'This coupon has reached its usage limit.'
    };
  }

  // 6. Check per-user usage limit if user is authenticated
  if (userId && coupon.perUserLimit) {
    const userUsageCount = await CouponUsage.countDocuments({
      couponId: coupon._id,
      userId: userId
    });

    if (userUsageCount >= coupon.perUserLimit) {
      return {
        valid: false,
        message: 'You have already used this coupon.'
      };
    }
  }

  // 7. Validate cart items and fetch authoritative product prices and store ownership from database
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return {
      valid: false,
      message: 'Your cart is empty.'
    };
  }

  // Extract valid product ObjectIds
  const productIds = [];
  const normalizedCart = [];

  for (const item of cartItems) {
    const rawId = item.productId || item.productid || item.product || item._id;
    if (rawId && mongoose.isValidObjectId(rawId)) {
      productIds.push(new mongoose.Types.ObjectId(rawId));
      normalizedCart.push({
        productId: rawId.toString(),
        quantity: Math.max(1, parseInt(item.quantity) || 1)
      });
    }
  }

  if (productIds.length === 0) {
    return {
      valid: false,
      message: 'Invalid cart products.'
    };
  }

  const dbProducts = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map();
  dbProducts.forEach(p => productMap.set(p._id.toString(), p));

  let fullCartSubtotal = 0;
  let eligibleSubtotal = 0;
  const eligibleItemIds = [];

  // Determine applicable product IDs set for the coupon if configured
  const applicableSet = new Set(
    (coupon.applicableProducts || []).map(p => p.toString())
  );

  for (const cartItem of normalizedCart) {
    const dbProduct = productMap.get(cartItem.productId);
    if (!dbProduct) continue;

    const itemTotal = Number(dbProduct.new_price) * cartItem.quantity;
    fullCartSubtotal += itemTotal;

    // Check product eligibility based on coupon rules
    let isEligible = false;

    if (coupon.createdByRole === 'superadmin') {
      if (coupon.appliesToAllProducts) {
        isEligible = true;
      } else {
        isEligible = applicableSet.has(dbProduct._id.toString());
      }
    } else {
      // Normal admin coupon: MUST belong to the admin's assigned store
      if (dbProduct.store === coupon.store) {
        if (coupon.applicableProducts && coupon.applicableProducts.length > 0) {
          isEligible = applicableSet.has(dbProduct._id.toString());
        } else {
          isEligible = true;
        }
      }
    }

    if (isEligible) {
      eligibleSubtotal += itemTotal;
      eligibleItemIds.push(dbProduct._id.toString());
    }
  }

  // 8. If no eligible products in the cart
  if (eligibleItemIds.length === 0 || eligibleSubtotal <= 0) {
    return {
      valid: false,
      message: 'This coupon is not applicable to the selected product(s).'
    };
  }

  // 9. Minimum purchase amount verification (based STRICTLY on eligible products)
  if (coupon.minimumPurchaseAmount && coupon.minimumPurchaseAmount > 0) {
    if (eligibleSubtotal < coupon.minimumPurchaseAmount) {
      return {
        valid: false,
        message: `Minimum purchase of ₹${coupon.minimumPurchaseAmount.toLocaleString()} is required to use this coupon.`
      };
    }
  }

  // 10. Calculate discount
  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = (eligibleSubtotal * coupon.discountValue) / 100;
    if (coupon.maximumDiscountAmount !== null && coupon.maximumDiscountAmount !== undefined && coupon.maximumDiscountAmount > 0) {
      discount = Math.min(discount, coupon.maximumDiscountAmount);
    }
  } else if (coupon.discountType === 'fixed') {
    discount = Math.min(coupon.discountValue, eligibleSubtotal);
  }

  // Cap discount at eligibleSubtotal and fullCartSubtotal
  discount = Math.min(discount, eligibleSubtotal, fullCartSubtotal);
  discount = Math.round(discount * 100) / 100;

  const deliveryFee = 75;
  const platformFee = 19;
  const finalTotal = Math.max(0, Math.round((fullCartSubtotal - discount + deliveryFee + platformFee) * 100) / 100);

  return {
    valid: true,
    coupon: {
      _id: coupon._id,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minimumPurchaseAmount: coupon.minimumPurchaseAmount,
      maximumDiscountAmount: coupon.maximumDiscountAmount,
      expiryDate: coupon.expiryDate,
      store: coupon.store,
      createdByRole: coupon.createdByRole
    },
    eligibleSubtotal: Math.round(eligibleSubtotal * 100) / 100,
    discountAmount: discount,
    cartSubtotal: Math.round(fullCartSubtotal * 100) / 100,
    deliveryFee,
    platformFee,
    finalTotal,
    message: 'Coupon applied successfully'
  };
};

/**
 * Atomically increments coupon usage count and creates a usage record.
 * Uses atomic concurrency check to prevent race conditions.
 */
const recordCouponUsageAtomic = async ({ couponId, userId, orderId, discountAmount }) => {
  if (!couponId) return null;

  // Atomic condition: usageLimit is null OR usageCount < usageLimit
  const filter = {
    _id: couponId,
    $or: [
      { usageLimit: null },
      { $expr: { $lt: ['$usageCount', '$usageLimit'] } }
    ]
  };

  const updatedCoupon = await Coupon.findOneAndUpdate(
    filter,
    { $inc: { usageCount: 1 } },
    { new: true }
  );

  if (!updatedCoupon) {
    throw new Error('This coupon has reached its usage limit.');
  }

  const usageRecord = new CouponUsage({
    couponId: updatedCoupon._id,
    couponCode: updatedCoupon.code,
    userId: userId,
    orderId: orderId,
    discountAmount: discountAmount || 0,
    usedAt: new Date()
  });

  await usageRecord.save();
  return { updatedCoupon, usageRecord };
};

/**
 * Reverts atomic usage increment if order placement fails.
 */
const rollbackCouponUsageAtomic = async ({ couponId, usageRecordId }) => {
  try {
    if (couponId) {
      await Coupon.findByIdAndUpdate(couponId, { $inc: { usageCount: -1 } });
    }
    if (usageRecordId) {
      await CouponUsage.findByIdAndDelete(usageRecordId);
    }
  } catch (err) {
    console.error('Failed to rollback coupon usage:', err);
  }
};

module.exports = {
  validateAndCalculateCoupon,
  recordCouponUsageAtomic,
  rollbackCouponUsageAtomic
};
