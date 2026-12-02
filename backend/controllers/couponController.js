// Architect: SP
const jwt = require('jsonwebtoken');
const User = require('../models/user/User');
const { validateAndCalculateCoupon } = require('../services/couponService');

/**
 * Public/User API to validate a coupon code and calculate real discount and totals.
 */
const validateCoupon = async (req, res) => {
  try {
    const { couponCode, cartItems } = req.body;

    // Optional user identification from token if provided
    let userId = null;
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded?.email) {
          const user = await User.findOne({ email: decoded.email }).select('_id');
          if (user) userId = user._id;
        } else if (decoded?.id) {
          userId = decoded.id;
        }
      } catch (err) {
        // Token invalid or expired - proceed without user ID
      }
    } else if (req.user?._id) {
      userId = req.user._id;
    }

    const result = await validateAndCalculateCoupon({
      couponCode,
      cartItems,
      userId
    });

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result
    });
  } catch (error) {
    console.error('Validate Coupon Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to validate coupon: ' + error.message
    });
  }
};

module.exports = {
  validateCoupon
};
