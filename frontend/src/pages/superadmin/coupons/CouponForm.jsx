// Architect: SP
import React, { useState, useEffect } from 'react';
import { createCoupon, updateCoupon } from '../../../services/superadmin/couponAPI';
import { getAllProducts } from '../../../services/superadmin/productAPI';
import { toast } from 'react-toastify';
import { FaMagic, FaSearch } from 'react-icons/fa';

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

const SuperAdminCouponForm = ({ couponToEdit = null, onSuccess, onCancel }) => {
  const isEditMode = Boolean(couponToEdit);

  // Form State
  const [code, setCode] = useState(couponToEdit ? couponToEdit.code : '');
  const [discountType, setDiscountType] = useState(couponToEdit ? couponToEdit.discountType : 'percentage');
  const [discountValue, setDiscountValue] = useState(couponToEdit ? couponToEdit.discountValue : '');
  const [minimumPurchaseAmount, setMinimumPurchaseAmount] = useState(couponToEdit ? couponToEdit.minimumPurchaseAmount : 0);
  const [maximumDiscountAmount, setMaximumDiscountAmount] = useState(
    couponToEdit && couponToEdit.maximumDiscountAmount !== null ? couponToEdit.maximumDiscountAmount : ''
  );
  
  // Scope: All products vs Specific products
  const [appliesToAllProducts, setAppliesToAllProducts] = useState(
    couponToEdit ? couponToEdit.appliesToAllProducts : true
  );

  // Dates
  const defaultStartDate = new Date(Date.now() + 5 * 60 * 1000);
  const defaultExpiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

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
  const [allProducts, setAllProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('all');
  const [loading, setLoading] = useState(false);

  // Fetch all products across all stores
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setProductsLoading(true);
        const data = await getAllProducts();
        setAllProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to load products for superadmin coupon form:', err);
        toast.error('Failed to load products list.');
      } finally {
        setProductsLoading(false);
      }
    };
    fetchProducts();
  }, []);

  const handleGenerateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const prefix = discountType === 'percentage' && discountValue ? `GLOBAL${discountValue}-` : 'SUPER-';
    setCode(`${prefix}${randomPart}`);
  };

  const handleToggleProduct = (productId) => {
    setSelectedProductIds(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      } else {
        return [...prev, productId];
      }
    });
  };

  const handleSelectAllProducts = () => {
    const idsToSelect = filteredProducts.map(p => p._id);
    setSelectedProductIds(prev => [...new Set([...prev, ...idsToSelect])]);
  };

  const handleDeselectAllProducts = () => {
    const idsToDeselect = new Set(filteredProducts.map(p => p._id));
    setSelectedProductIds(prev => prev.filter(id => !idsToDeselect.has(id)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) {
      toast.error('Please enter a valid coupon code.');
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(trimmedCode)) {
      toast.error('Coupon code can only contain letters, numbers, hyphens, and underscores.');
      return;
    }

    const numDiscount = Number(discountValue);
    if (isNaN(numDiscount) || numDiscount <= 0) {
      toast.error('Discount value must be greater than 0.');
      return;
    }
    if (discountType === 'percentage' && numDiscount > 100) {
      toast.error('Percentage discount cannot exceed 100%.');
      return;
    }

    const numMinPurchase = minimumPurchaseAmount !== '' ? Number(minimumPurchaseAmount) : 0;
    if (isNaN(numMinPurchase) || numMinPurchase < 0) {
      toast.error('Minimum purchase amount must be 0 or greater.');
      return;
    }

    let numMaxDiscount = null;
    if (maximumDiscountAmount !== '' && maximumDiscountAmount !== null) {
      numMaxDiscount = Number(maximumDiscountAmount);
      if (isNaN(numMaxDiscount) || numMaxDiscount < 0) {
        toast.error('Maximum discount amount must be 0 or greater.');
        return;
      }
    }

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

    const now = new Date();
    if (!isEditMode && startDateTime < new Date(now.getTime() - 3 * 60 * 1000)) {
      toast.error('Start date and time must be in the future.');
      return;
    }

    if (expiryDateTime <= startDateTime) {
      toast.error('Expiry date and time must be later than the start date and time.');
      return;
    }

    if (!appliesToAllProducts && selectedProductIds.length === 0) {
      toast.error('Please select at least one applicable product, or choose "All Products".');
      return;
    }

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
      appliesToAllProducts,
      applicableProducts: appliesToAllProducts ? [] : selectedProductIds,
      startDate: startDateTime.toISOString(),
      expiryDate: expiryDateTime.toISOString(),
      usageLimit: numUsageLimit,
      perUserLimit: numPerUserLimit,
      isActive,
      store: 'all'
    };

    setLoading(true);
    try {
      if (isEditMode) {
        await updateCoupon(couponToEdit._id, payload);
        toast.success(`Coupon '${trimmedCode}' updated successfully!`);
      } else {
        await createCoupon(payload);
        toast.success(`Global Coupon '${trimmedCode}' created successfully!`);
      }
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Superadmin coupon save error:', err);
      toast.error(err.message || 'Failed to save coupon.');
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = allProducts.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(productSearch.toLowerCase());
    const matchesStore = storeFilter === 'all' || p.store === storeFilter;
    return matchesSearch && matchesStore;
  });

  return (
    <div className="superadmin-form-card">
      <h2>{isEditMode ? `Edit Coupon: ${couponToEdit.code}` : 'Create Platform Coupon'}</h2>

      <form onSubmit={handleSubmit}>
        <div className="coupon-form-grid">
          
          {/* Scope Selection: All Products vs Specific Products */}
          <div className="form-group form-group-full">
            <label style={{ fontSize: '1rem', fontWeight: '700', color: '#0f172a' }}>
              Apply Coupon To: <span className="required">*</span>
            </label>
            <div className="scope-radio-group">
              <label className="scope-radio-item">
                <input
                  type="radio"
                  name="appliesToAllProducts"
                  checked={appliesToAllProducts === true}
                  onChange={() => setAppliesToAllProducts(true)}
                />
                All Products (Entire Store Platform-wide)
              </label>

              <label className="scope-radio-item">
                <input
                  type="radio"
                  name="appliesToAllProducts"
                  checked={appliesToAllProducts === false}
                  onChange={() => setAppliesToAllProducts(false)}
                />
                Specific Products
              </label>
            </div>
            <small style={{ color: '#64748b', fontSize: '0.82rem', marginTop: '4px' }}>
              {appliesToAllProducts 
                ? 'Valid for all products from any store across the entire platform.' 
                : 'Valid only for specifically selected products.'}
            </small>
          </div>

          {/* Promo Code Input & Generator */}
          <div className="form-group form-group-full">
            <label>Coupon Code <span className="required">*</span></label>
            <div className="code-input-group">
              <input
                type="text"
                className="form-control"
                placeholder="e.g. GLOBAL10, SUPER50"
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
          </div>

          {/* Discount Type */}
          <div className="form-group">
            <label>Discount Type <span className="required">*</span></label>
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
              placeholder={discountType === 'percentage' ? 'e.g. 15' : 'e.g. 150'}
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
              placeholder="e.g. 500 (Leave empty for unlimited)"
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
          </div>

          {/* Applicable Products (Shown only when appliesToAllProducts is false) */}
          {!appliesToAllProducts && (
            <div className="form-group form-group-full">
              <label>
                Select Applicable Products ({selectedProductIds.length} selected)
              </label>
              
              <div className="product-select-container">
                <div className="product-select-header">
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div style={{ position: 'relative', width: '180px' }}>
                      <input
                        type="text"
                        placeholder="Search product..."
                        value={productSearch}
                        onChange={e => setProductSearch(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '4px 8px 4px 24px',
                          fontSize: '0.85rem',
                          border: '1px solid #ced4da',
                          borderRadius: '4px'
                        }}
                      />
                      <FaSearch style={{ position: 'absolute', left: '8px', top: '8px', color: '#adb5bd', fontSize: '0.75rem' }} />
                    </div>

                    <select
                      value={storeFilter}
                      onChange={e => setStoreFilter(e.target.value)}
                      style={{ padding: '4px 8px', fontSize: '0.85rem', border: '1px solid #ced4da', borderRadius: '4px' }}
                    >
                      <option value="all">All Stores</option>
                      <option value="entrepreneur 1">Entrepreneur 1</option>
                      <option value="entrepreneur 2">Entrepreneur 2</option>
                      <option value="entrepreneur 3">Entrepreneur 3</option>
                    </select>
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
                  <div style={{ textAlign: 'center', padding: '1.5rem', color: '#6c757d' }}>Loading products...</div>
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
                            onChange={() => {}}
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
                            <span className="product-card-meta">
                              ₹{p.new_price} • <span style={{ textTransform: 'capitalize' }}>{p.store}</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Action Buttons */}
        <div className="form-actions-bar">
          {onCancel && (
            <button type="button" className="cancel-coupon-btn" onClick={onCancel} disabled={loading}>
              Cancel
            </button>
          )}
          <button 
            type="submit" 
            className="submit-coupon-btn" 
            style={{ background: '#2563eb' }}
            disabled={loading}
          >
            {loading ? 'Saving...' : (isEditMode ? 'Update Coupon' : 'Create Platform Coupon')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SuperAdminCouponForm;
