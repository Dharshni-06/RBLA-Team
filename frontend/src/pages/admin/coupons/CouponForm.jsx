// Architect: SP
import React, { useState, useEffect } from 'react';
import { createCoupon, updateCoupon } from '../../../services/adminapi/couponAPI';
import { getAllProducts } from '../../../services/adminapi/productAPI';
import { toast } from 'react-toastify';
import { FaMagic, FaCheck, FaTimes, FaSearch } from 'react-icons/fa';

// Helper to format date for input fields (YYYY-MM-DD)
const formatDateForInput = (dateObj) => {
  if (!dateObj) return '';
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Helper to format time for input fields (HH:MM)
const formatTimeForInput = (dateObj) => {
  if (!dateObj) return '';
  const d = new Date(dateObj);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
};

const CouponForm = ({ couponToEdit = null, onSuccess, onCancel }) => {
  const isEditMode = Boolean(couponToEdit);

  // Form State
  const [code, setCode] = useState(couponToEdit ? couponToEdit.code : '');
  const [discountType, setDiscountType] = useState(couponToEdit ? couponToEdit.discountType : 'percentage');
  const [discountValue, setDiscountValue] = useState(couponToEdit ? couponToEdit.discountValue : '');
  const [minimumPurchaseAmount, setMinimumPurchaseAmount] = useState(couponToEdit ? couponToEdit.minimumPurchaseAmount : 0);
  const [maximumDiscountAmount, setMaximumDiscountAmount] = useState(
    couponToEdit && couponToEdit.maximumDiscountAmount !== null ? couponToEdit.maximumDiscountAmount : ''
  );
  
  // Dates
  const defaultStartDate = new Date(Date.now() + 5 * 60 * 1000); // 5 mins in future
  const defaultExpiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days in future

  const [startDate, setStartDate] = useState(
    couponToEdit ? formatDateForInput(couponToEdit.startDate) : formatDateForInput(defaultStartDate)
  );
  const [startTime, setStartTime] = useState(
    couponToEdit ? formatTimeForInput(couponToEdit.startDate) : formatTimeForInput(defaultStartDate)
  );
  const [expiryDate, setExpiryDate] = useState(
    couponToEdit ? formatDateForInput(couponToEdit.expiryDate) : formatDateForInput(defaultExpiryDate)
  );
  const [expiryTime, setExpiryTime] = useState(
    couponToEdit ? formatTimeForInput(couponToEdit.expiryDate) : '23:59'
  );

  const [usageLimit, setUsageLimit] = useState(
    couponToEdit && couponToEdit.usageLimit !== null ? couponToEdit.usageLimit : ''
  );
  const [perUserLimit, setPerUserLimit] = useState(
    couponToEdit && couponToEdit.perUserLimit !== null ? couponToEdit.perUserLimit : 1
  );
  const [isActive, setIsActive] = useState(couponToEdit ? couponToEdit.isActive : true);

  // Applicable Products state
  const [selectedProductIds, setSelectedProductIds] = useState(
    couponToEdit && couponToEdit.applicableProducts 
      ? couponToEdit.applicableProducts.map(p => typeof p === 'object' ? p._id : p) 
      : []
  );
  const [adminProducts, setAdminProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Fetch this admin's products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setProductsLoading(true);
        const data = await getAllProducts();
        setAdminProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to load products for coupon form:', err);
        toast.error('Failed to load your store products.');
      } finally {
        setProductsLoading(false);
      }
    };
    fetchProducts();
  }, []);

  // Generate random unique coupon code
  const handleGenerateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const prefix = discountType === 'percentage' && discountValue ? `SAVE${discountValue}-` : 'PROMO-';
    setCode(`${prefix}${randomPart}`);
  };

  // Toggle single product selection
  const handleToggleProduct = (productId) => {
    setSelectedProductIds(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      } else {
        return [...prev, productId];
      }
    });
  };

  // Select all / Deselect all
  const handleSelectAllProducts = () => {
    setSelectedProductIds(adminProducts.map(p => p._id));
  };

  const handleDeselectAllProducts = () => {
    setSelectedProductIds([]);
  };

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    // 1. Validate Code
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) {
      toast.error('Please enter a valid coupon code.');
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(trimmedCode)) {
      toast.error('Coupon code can only contain letters, numbers, hyphens, and underscores.');
      return;
    }

    // 2. Validate Discount Value
    const numDiscount = Number(discountValue);
    if (isNaN(numDiscount) || numDiscount <= 0) {
      toast.error('Discount value must be greater than 0.');
      return;
    }
    if (discountType === 'percentage' && numDiscount > 100) {
      toast.error('Percentage discount cannot exceed 100%.');
      return;
    }

    // 3. Validate Minimum Purchase
    const numMinPurchase = minimumPurchaseAmount !== '' ? Number(minimumPurchaseAmount) : 0;
    if (isNaN(numMinPurchase) || numMinPurchase < 0) {
      toast.error('Minimum purchase amount must be 0 or greater.');
      return;
    }

    // 4. Validate Maximum Discount
    let numMaxDiscount = null;
    if (maximumDiscountAmount !== '' && maximumDiscountAmount !== null) {
      numMaxDiscount = Number(maximumDiscountAmount);
      if (isNaN(numMaxDiscount) || numMaxDiscount < 0) {
        toast.error('Maximum discount amount must be 0 or greater.');
        return;
      }
    }

    // 5. Combine and validate Dates
    if (!startDate || !startTime) {
      toast.error('Please provide both start date and time.');
      return;
    }
    if (!expiryDate || !expiryTime) {
      toast.error('Please provide both expiry date and time.');
      return;
    }

    const startDateTime = new Date(`${startDate}T${startTime}:00`);
    const expiryDateTime = new Date(`${expiryDate}T${expiryTime}:00`);

    if (isNaN(startDateTime.getTime()) || isNaN(expiryDateTime.getTime())) {
      toast.error('Invalid date or time provided.');
      return;
    }

    // Start date check (only validate future check for new coupons or modified start date)
    const now = new Date();
    if (!isEditMode && startDateTime < new Date(now.getTime() - 3 * 60 * 1000)) {
      toast.error('Start date and time must be in the future.');
      return;
    }

    if (expiryDateTime <= startDateTime) {
      toast.error('Expiry date and time must be later than the start date and time.');
      return;
    }

    // 6. Validate Applicable Products
    if (selectedProductIds.length === 0) {
      toast.error('Please select at least one applicable product for this coupon.');
      return;
    }

    // 7. Validate Usage Limits
    let numUsageLimit = null;
    if (usageLimit !== '' && usageLimit !== null) {
      numUsageLimit = Number(usageLimit);
      if (isNaN(numUsageLimit) || numUsageLimit < 1) {
        toast.error('Total usage limit must be at least 1.');
        return;
      }
    }

    let numPerUserLimit = 1;
    if (perUserLimit !== '' && perUserLimit !== null) {
      numPerUserLimit = Number(perUserLimit);
      if (isNaN(numPerUserLimit) || numPerUserLimit < 1) {
        toast.error('Per-user limit must be at least 1.');
        return;
      }
    }

    const payload = {
      code: trimmedCode,
      discountType,
      discountValue: numDiscount,
      minimumPurchaseAmount: numMinPurchase,
      maximumDiscountAmount: numMaxDiscount,
      applicableProducts: selectedProductIds,
      startDate: startDateTime.toISOString(),
      expiryDate: expiryDateTime.toISOString(),
      usageLimit: numUsageLimit,
      perUserLimit: numPerUserLimit,
      isActive
    };

    setLoading(true);
    try {
      if (isEditMode) {
        await updateCoupon(couponToEdit._id, payload);
        toast.success(`Coupon '${trimmedCode}' updated successfully!`);
      } else {
        await createCoupon(payload);
        toast.success(`Coupon '${trimmedCode}' created successfully!`);
      }
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Coupon save error:', err);
      toast.error(err.message || 'Failed to save coupon.');
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = adminProducts.filter(p => 
    p.name.toLowerCase().includes(productSearch.toLowerCase())
  );

  return (
    <div className="coupon-form-card">
      <h2 className="form-header-title">
        {isEditMode ? `Edit Coupon: ${couponToEdit.code}` : 'Create New Promo / Coupon Code'}
      </h2>

      <form onSubmit={handleSubmit}>
        <div className="coupon-form-grid">
          
          {/* Promo Code Input & Generator */}
          <div className="form-group form-group-full">
            <label>
              Coupon / Promo Code <span className="required">*</span>
            </label>
            <div className="code-input-group">
              <input
                type="text"
                className="form-control"
                placeholder="e.g. FESTIVAL25, SAVE20"
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase())}
                required
              />
              <button
                type="button"
                className="generate-code-btn"
                onClick={handleGenerateCode}
                title="Generate unique random code"
              >
                <FaMagic /> Generate Code
              </button>
            </div>
            <small style={{ color: '#6c757d', fontSize: '0.8rem' }}>
              Normalized to uppercase. Must be unique.
            </small>
          </div>

          {/* Discount Type */}
          <div className="form-group">
            <label>
              Discount Type <span className="required">*</span>
            </label>
            <select
              className="form-control"
              value={discountType}
              onChange={e => setDiscountType(e.target.value)}
            >
              <option value="percentage">Percentage Discount (%)</option>
              <option value="fixed">Fixed Amount Discount (₹)</option>
            </select>
          </div>

          {/* Discount Value */}
          <div className="form-group">
            <label>
              {discountType === 'percentage' ? 'Discount Percentage (%)' : 'Discount Amount (₹)'} <span className="required">*</span>
            </label>
            <input
              type="number"
              className="form-control"
              placeholder={discountType === 'percentage' ? 'e.g. 20' : 'e.g. 200'}
              value={discountValue}
              onChange={e => setDiscountValue(e.target.value)}
              min="0.01"
              max={discountType === 'percentage' ? '100' : undefined}
              step="any"
              required
            />
          </div>

          {/* Minimum Purchase Amount */}
          <div className="form-group">
            <label>Minimum Purchase Amount (₹)</label>
            <input
              type="number"
              className="form-control"
              placeholder="e.g. 1000 (0 for no minimum)"
              value={minimumPurchaseAmount}
              onChange={e => setMinimumPurchaseAmount(e.target.value)}
              min="0"
            />
            <small style={{ color: '#6c757d', fontSize: '0.8rem' }}>
              Calculated strictly on eligible products for this coupon.
            </small>
          </div>

          {/* Maximum Discount Amount */}
          <div className="form-group">
            <label>Maximum Discount Cap (₹)</label>
            <input
              type="number"
              className="form-control"
              placeholder="e.g. 500 (Leave empty for no cap)"
              value={maximumDiscountAmount}
              onChange={e => setMaximumDiscountAmount(e.target.value)}
              min="0"
            />
            <small style={{ color: '#6c757d', fontSize: '0.8rem' }}>
              Limits total discount amount for large purchases.
            </small>
          </div>

          {/* Start Date & Time */}
          <div className="form-group">
            <label>Start Date <span className="required">*</span></label>
            <input
              type="date"
              className="form-control"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Start Time <span className="required">*</span></label>
            <input
              type="time"
              className="form-control"
              value={startTime}
              onChange={e => setStartTime(e.target.value)}
              required
            />
          </div>

          {/* Expiry Date & Time */}
          <div className="form-group">
            <label>Expiry Date <span className="required">*</span></label>
            <input
              type="date"
              className="form-control"
              value={expiryDate}
              onChange={e => setExpiryDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Expiry Time <span className="required">*</span></label>
            <input
              type="time"
              className="form-control"
              value={expiryTime}
              onChange={e => setExpiryTime(e.target.value)}
              required
            />
          </div>

          {/* Usage Limit & Per-User Limit */}
          <div className="form-group">
            <label>Total Usage Limit</label>
            <input
              type="number"
              className="form-control"
              placeholder="e.g. 100 (Leave empty for unlimited)"
              value={usageLimit}
              onChange={e => setUsageLimit(e.target.value)}
              min="1"
            />
          </div>

          <div className="form-group">
            <label>Per-User Limit</label>
            <input
              type="number"
              className="form-control"
              placeholder="e.g. 1"
              value={perUserLimit}
              onChange={e => setPerUserLimit(e.target.value)}
              min="1"
            />
          </div>

          {/* Active Status */}
          <div className="form-group form-group-full">
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={e => setIsActive(e.target.checked)}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.95rem', fontWeight: '600' }}>Active Status</span>
            </label>
            <small style={{ color: '#6c757d', fontSize: '0.8rem' }}>
              If unchecked, this coupon will be immediately inactive and cannot be used at checkout.
            </small>
          </div>

          {/* Applicable Products Selection (Admin's own products ONLY) */}
          <div className="form-group form-group-full">
            <label>
              Applicable Store Products <span className="required">*</span> ({selectedProductIds.length} selected)
            </label>
            
            <div className="product-select-container">
              <div className="product-select-header">
                <div style={{ position: 'relative', width: '220px' }}>
                  <input
                    type="text"
                    placeholder="Filter products..."
                    value={productSearch}
                    onChange={e => setProductSearch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '4px 8px 4px 26px',
                      fontSize: '0.85rem',
                      border: '1px solid #ced4da',
                      borderRadius: '4px'
                    }}
                  />
                  <FaSearch style={{ position: 'absolute', left: '8px', top: '8px', color: '#adb5bd', fontSize: '0.75rem' }} />
                </div>

                <div className="select-actions">
                  <button type="button" className="link-btn" onClick={handleSelectAllProducts}>
                    Select All
                  </button>
                  <button type="button" className="link-btn" onClick={handleDeselectAllProducts}>
                    Deselect All
                  </button>
                </div>
              </div>

              {productsLoading ? (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: '#6c757d' }}>Loading store products...</div>
              ) : filteredProducts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: '#6c757d' }}>No products found.</div>
              ) : (
                <div className="product-select-grid">
                  {filteredProducts.map(p => {
                    const isSelected = selectedProductIds.includes(p._id);
                    return (
                      <div
                        key={p._id}
                        className={`product-select-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => handleToggleProduct(p._id)}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}} // handled by parent onClick
                          style={{ cursor: 'pointer' }}
                        />
                        <img
                          src={p.image_url || (p.images && p.images[0]) || '/placeholder.png'}
                          alt={p.name}
                          className="product-thumb"
                          onError={e => { e.target.src = '/placeholder.png'; }}
                        />
                        <div className="product-card-info">
                          <span className="product-card-name" title={p.name}>{p.name}</span>
                          <span className="product-card-meta">₹{p.new_price} • Stock: {p.stock}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <small style={{ color: '#6c757d', fontSize: '0.8rem', marginTop: '4px' }}>
              Backend strictly ensures you can only create coupons for your own store products.
            </small>
          </div>

        </div>

        {/* Action Buttons */}
        <div className="form-actions-bar">
          {onCancel && (
            <button type="button" className="cancel-coupon-btn" onClick={onCancel} disabled={loading}>
              Cancel
            </button>
          )}
          <button type="submit" className="submit-coupon-btn" disabled={loading}>
            {loading ? 'Saving...' : (isEditMode ? 'Update Coupon' : 'Create Coupon')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CouponForm;
