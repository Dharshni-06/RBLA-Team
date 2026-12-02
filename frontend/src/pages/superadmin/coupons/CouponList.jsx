// Architect: SP
import React, { useState, useEffect } from 'react';
import { 
  getAllCoupons, 
  toggleCouponStatus, 
  deleteCoupon,
  getCouponUsage 
} from '../../../services/superadmin/couponAPI';
import { toast } from 'react-toastify';
import { 
  FaEdit, 
  FaTrash, 
  FaToggleOn, 
  FaToggleOff, 
  FaHistory, 
  FaSearch, 
  FaTimes,
  FaTag
} from 'react-icons/fa';

const SuperAdminCouponList = ({ onEditCoupon }) => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [storeFilter, setStoreFilter] = useState('all');
  const [search, setSearch] = useState('');
  
  // Usage Modal state
  const [selectedCouponUsage, setSelectedCouponUsage] = useState(null);
  const [usageList, setUsageList] = useState([]);
  const [usageLoading, setUsageLoading] = useState(false);

  const fetchCoupons = async () => {
    try {
      setLoading(true);
      const res = await getAllCoupons({
        status: statusFilter,
        store: storeFilter,
        search
      });
      if (res.success && Array.isArray(res.data)) {
        setCoupons(res.data);
      } else {
        setCoupons([]);
      }
    } catch (err) {
      console.error('Failed to load superadmin coupons:', err);
      toast.error('Failed to load coupons.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, [statusFilter, storeFilter, search]);

  const handleToggleStatus = async (coupon) => {
    try {
      const res = await toggleCouponStatus(coupon._id);
      if (res.success) {
        toast.success(res.message);
        setCoupons(prev => 
          prev.map(c => c._id === coupon._id ? { ...c, isActive: !c.isActive } : c)
        );
      }
    } catch (err) {
      toast.error(err.message || 'Failed to toggle coupon status.');
    }
  };

  const handleDeleteCoupon = async (coupon) => {
    if (!window.confirm(`Are you sure you want to delete coupon '${coupon.code}'?`)) {
      return;
    }
    try {
      const res = await deleteCoupon(coupon._id);
      if (res.success) {
        toast.success(`Coupon '${coupon.code}' deleted successfully.`);
        setCoupons(prev => prev.filter(c => c._id !== coupon._id));
      }
    } catch (err) {
      toast.error(err.message || 'Failed to delete coupon.');
    }
  };

  const handleViewUsage = async (coupon) => {
    setSelectedCouponUsage(coupon);
    setUsageLoading(true);
    try {
      const res = await getCouponUsage(coupon._id);
      if (res.success) {
        setUsageList(res.data || []);
      }
    } catch (err) {
      toast.error('Failed to load coupon usage details.');
    } finally {
      setUsageLoading(false);
    }
  };

  const getStatusBadge = (coupon) => {
    const now = new Date();
    const expiry = new Date(coupon.expiryDate);
    const start = new Date(coupon.startDate);

    if (!coupon.isActive) {
      return <span className="status-badge inactive">Inactive</span>;
    }
    if (expiry <= now) {
      return <span className="status-badge expired">Expired</span>;
    }
    if (start > now) {
      return <span className="status-badge upcoming">Upcoming</span>;
    }
    return <span className="status-badge active">Active</span>;
  };

  const getStoreBadge = (coupon) => {
    if (coupon.appliesToAllProducts || coupon.store === 'all') {
      return <span className="store-badge all">Global (All Products)</span>;
    }
    const storeClass = coupon.store.replace(/\s+/g, '-');
    return <span className={`store-badge ${storeClass}`}>{coupon.store}</span>;
  };

  return (
    <div className="coupon-list-wrapper">
      
      {/* Filters and Search Bar */}
      <div className="superadmin-filters-bar">
        <div className="filter-controls-left">
          <select 
            className="superadmin-select"
            value={storeFilter} 
            onChange={e => setStoreFilter(e.target.value)}
          >
            <option value="all">All Stores / Scopes</option>
            <option value="entrepreneur 1">Entrepreneur 1</option>
            <option value="entrepreneur 2">Entrepreneur 2</option>
            <option value="entrepreneur 3">Entrepreneur 3</option>
          </select>

          <select 
            className="superadmin-select"
            value={statusFilter} 
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="expired">Expired</option>
            <option value="upcoming">Upcoming</option>
          </select>
        </div>

        <div className="superadmin-search-wrap">
          <FaSearch className="superadmin-search-icon" />
          <input
            type="text"
            placeholder="Search by coupon code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Coupons Table */}
      <div className="superadmin-table-card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Loading coupons...</div>
        ) : coupons.length === 0 ? (
          <div className="empty-state">
            <FaTag style={{ fontSize: '2.5rem', color: '#94a3b8', marginBottom: '1rem' }} />
            <p>No coupons found.</p>
          </div>
        ) : (
          <table className="superadmin-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Scope / Store</th>
                <th>Created By</th>
                <th>Discount</th>
                <th>Min Purchase</th>
                <th>Products</th>
                <th>Valid Until</th>
                <th>Usage</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map(coupon => (
                <tr key={coupon._id}>
                  <td>
                    <span className="coupon-code-badge">{coupon.code}</span>
                  </td>
                  <td>{getStoreBadge(coupon)}</td>
                  <td>
                    <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>
                      {coupon.createdByRole === 'superadmin' 
                        ? 'Super Admin' 
                        : (coupon.createdByAdmin?.name || coupon.store)}
                    </span>
                  </td>
                  <td>
                    <div className="discount-cell">
                      {coupon.discountType === 'percentage' 
                        ? `${coupon.discountValue}% OFF` 
                        : `₹${coupon.discountValue} OFF`}
                    </div>
                    {coupon.maximumDiscountAmount ? (
                      <span className="max-cap-info">Cap: ₹{coupon.maximumDiscountAmount}</span>
                    ) : null}
                  </td>
                  <td>
                    {coupon.minimumPurchaseAmount > 0 
                      ? `₹${coupon.minimumPurchaseAmount.toLocaleString()}` 
                      : 'None'}
                  </td>
                  <td>
                    <span style={{ fontWeight: '600' }}>
                      {coupon.appliesToAllProducts ? 'All Products' : `${coupon.applicableProducts?.length || 0} product(s)`}
                    </span>
                  </td>
                  <td>
                    {new Date(coupon.expiryDate).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    })}
                  </td>
                  <td>
                    <span style={{ fontWeight: '700' }}>{coupon.usageCount || 0}</span>
                    <span style={{ color: '#868e96' }}>
                      {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ' / ∞'}
                    </span>
                  </td>
                  <td>{getStatusBadge(coupon)}</td>
                  <td>
                    <div className="actions-cell">
                      <button
                        className={`action-icon-btn ${coupon.isActive ? 'toggle-on' : 'toggle-off'}`}
                        onClick={() => handleToggleStatus(coupon)}
                        title={coupon.isActive ? 'Click to Disable' : 'Click to Enable'}
                      >
                        {coupon.isActive ? <FaToggleOn size={20} /> : <FaToggleOff size={20} />}
                      </button>

                      <button
                        className="action-icon-btn edit"
                        onClick={() => onEditCoupon(coupon)}
                        title="Edit Coupon"
                      >
                        <FaEdit />
                      </button>

                      <button
                        className="action-icon-btn usage"
                        onClick={() => handleViewUsage(coupon)}
                        title="View Usage History"
                      >
                        <FaHistory />
                      </button>

                      <button
                        className="action-icon-btn delete"
                        onClick={() => handleDeleteCoupon(coupon)}
                        title="Delete Coupon"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Usage History Modal */}
      {selectedCouponUsage && (
        <div className="usage-modal-overlay">
          <div className="usage-modal-card">
            <div className="usage-modal-header">
              <h3>Usage History: {selectedCouponUsage.code}</h3>
              <button 
                onClick={() => setSelectedCouponUsage(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', color: '#64748b' }}
              >
                <FaTimes />
              </button>
            </div>
            <div className="usage-modal-body">
              {usageLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>Loading usage records...</div>
              ) : usageList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  No customer has used this coupon yet.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                      <th style={{ padding: '8px' }}>User</th>
                      <th style={{ padding: '8px' }}>Order #</th>
                      <th style={{ padding: '8px' }}>Discount</th>
                      <th style={{ padding: '8px' }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usageList.map(u => (
                      <tr key={u._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px' }}>{u.userId?.email || 'Customer'}</td>
                        <td style={{ padding: '8px' }}>{u.orderId?.orderNumber || 'N/A'}</td>
                        <td style={{ padding: '8px', color: '#16a34a', fontWeight: '700' }}>₹{u.discountAmount}</td>
                        <td style={{ padding: '8px' }}>{new Date(u.usedAt).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default SuperAdminCouponList;
