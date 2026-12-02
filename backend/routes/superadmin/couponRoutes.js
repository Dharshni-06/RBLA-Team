// Architect: SP
const express = require('express');
const router = express.Router();
const protectSuperadmin = require('../../middleware/superadminmiddleware');
const {
  getAllCoupons,
  getCouponById,
  createCoupon,
  updateCoupon,
  toggleCouponStatus,
  deleteCoupon,
  getCouponUsage
} = require('../../controllers/superadmin/couponController');

// All routes are protected by protectSuperadmin
router.use(protectSuperadmin);

router.get('/', getAllCoupons);
router.get('/:id', getCouponById);
router.post('/', createCoupon);
router.put('/:id', updateCoupon);
router.patch('/:id/status', toggleCouponStatus);
router.delete('/:id', deleteCoupon);
router.get('/:id/usage', getCouponUsage);

module.exports = router;
