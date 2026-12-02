// Architect: SP
import React, { useState, useEffect } from 'react';
import { 
  getAllCoupons, 
  toggleCouponStatus, 
  deleteCoupon,
  getCouponUsage 
} from '../../../services/adminapi/couponAPI';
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

const CouponList = ({ onEditCoupon }) => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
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
        search
      });
      if (res.success && Array.isArray(res.data)) {
        setCoupons(res.data);
      } else {
        setCoupons([]);
      }
    } catch (err) {
      console.error('Failed to load admin coupons:', err);
      toast.error('Failed to load coupons.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, [statusFilter, search]);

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

  return (
    <div className="coupon-list-wrapper">
      
      {/* Filters and Search Bar */}
      <div className="coupons-filters-bar">
        <div className="filter-group">
          {['all', 'active', 'inactive', 'expired', 'upcoming'].map(f => (
            <button
              key={f}
              className={`filter-btn ${statusFilter === f ? 'active' : ''}`}
              onClick={() => setStatusFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        <div className="search-input-wrap">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search coupon code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Coupons Table */}
      <div className="coupons-table-card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#6c757d' }}>Loading coupons...</div>
        ) : coupons.length === 0 ? (
          <div className="empty-state">
            <FaTag style={{ fontSize: '2.5rem', color: '#adb5bd', marginBottom: '1rem' }} />
            <p>No coupons found matching your criteria.</p>
          </div>
        ) : (
          <table className="coupons-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Min Purchase</th>
                <th>Products</th>
                <th>Start Date & Time</th>
                <th>Expiry Date & Time</th>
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
                  <td>
                    <div className="discount-cell">
                      {coupon.discountType === 'percentage' 
                        ? `${coupon.discountValue}% OFF` 
                        : `₹${coupon.discountValue} OFF`}
                    </div>
                    {coupon.maximumDiscountAmount ? (
                      <span className="max-cap-info">Max: ₹{coupon.maximumDiscountAmount}</span>
                    ) : null}
                  </td>
                  <td>
                    {coupon.minimumPurchaseAmount > 0 
                      ? `₹${coupon.minimumPurchaseAmount.toLocaleString()}` 
                      : 'None'}
                  </td>
                  <td>
                    <span style={{ fontWeight: '600' }}>
                      {coupon.applicableProducts?.length || 0} product(s)
                    </span>
                  </td>
                  <td>
                    {new Date(coupon.startDate).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    })}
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
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', color: '#6c757d' }}
              >
                <FaTimes />
              </button>
            </div>
            <div className="usage-modal-body">
              {usageLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>Loading usage records...</div>
              ) : usageList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#6c757d' }}>
                  No customer has used this coupon yet.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                      <th style={{ padding: '8px' }}>User</th>
                      <th style={{ padding: '8px' }}>Order #</th>
                      <th style={{ padding: '8px' }}>Discount</th>
                      <th style={{ padding: '8px' }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usageList.map(u => (
                      <tr key={u._id} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '8px' }}>{u.userId?.email || 'Customer'}</td>
                        <td style={{ padding: '8px' }}>{u.orderId?.orderNumber || 'N/A'}</td>
                        <td style={{ padding: '8px', color: '#2b8a3e', fontWeight: '700' }}>₹{u.discountAmount}</td>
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

export default CouponList;
