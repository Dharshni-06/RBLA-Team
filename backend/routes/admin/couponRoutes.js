// Architect: SP
const express = require('express');
const router = express.Router();
const adminMiddleware = require('../../middleware/admin/adminMiddleware');
const {
  getAllCoupons,
  getCouponById,
  createCoupon,
  updateCoupon,
  toggleCouponStatus,
  deleteCoupon,
  getCouponUsage
} = require('../../controllers/admin/couponController');

// All routes are protected by adminMiddleware
router.use(adminMiddleware);

router.get('/', getAllCoupons);
router.get('/:id', getCouponById);
router.post('/', createCoupon);
router.put('/:id', updateCoupon);
router.patch('/:id/status', toggleCouponStatus);
router.delete('/:id', deleteCoupon);
router.get('/:id/usage', getCouponUsage);

module.exports = router;
