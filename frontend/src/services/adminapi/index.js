// Architect: SP
export { 
    getAllProducts,
    getProduct,
    createProduct,
    updateProduct,
    deleteProduct,
    updateProductStock,
    updateAllProductStocks,
    toggleProductActive
} from './productAPI';

export {
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory
} from './categoryAPI';

export {
    getAllCoupons,
    getCoupon,
    createCoupon,
    updateCoupon,
    toggleCouponStatus,
    deleteCoupon,
    getCouponUsage
} from './couponAPI';

