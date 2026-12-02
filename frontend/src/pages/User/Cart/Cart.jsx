// Architect: SP
import React, { useState, useEffect, useCallback } from 'react';
import CheckoutModal from '../../../components/CheckoutModal';
import { useNavigate, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrash, faMinus, faPlus, faTag, faCheckCircle, faTimesCircle } from '@fortawesome/free-solid-svg-icons';
import { useCart } from '../../../Context/CartContext';
import { validateCoupon } from '../../../services/couponService';
import './Cart.css';

const Cart = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Coupon state
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  
  const { 
    cartItems, 
    cartTotal, 
    loading, 
    error,
    updateQuantity,
    removeFromCart,
    clearCart 
  } = useCart();

  useEffect(() => {
    if (location.state?.openCheckout) {
      setIsCheckoutOpen(true);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  // Re-validate applied coupon when cart items change
  const revalidateAppliedCoupon = useCallback(async (couponToValidate, currentCart) => {
    if (!couponToValidate || !currentCart || currentCart.length === 0) {
      setAppliedCoupon(null);
      setCouponSuccess('');
      return;
    }

    try {
      const res = await validateCoupon(couponToValidate.code, currentCart);
      if (res.success && res.data) {
        setAppliedCoupon({
          code: res.data.coupon.code,
          discountAmount: res.data.discountAmount,
          discountType: res.data.coupon.discountType,
          discountValue: res.data.coupon.discountValue,
          eligibleSubtotal: res.data.eligibleSubtotal,
          minimumPurchaseAmount: res.data.coupon.minimumPurchaseAmount,
          maximumDiscountAmount: res.data.coupon.maximumDiscountAmount
        });
      } else {
        setAppliedCoupon(null);
        setCouponSuccess('');
        setCouponError(res.message || 'Coupon removed as cart requirements are no longer met.');
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponSuccess('');
      setCouponError(err.message || 'Coupon removed as cart requirements are no longer met.');
    }
  }, []);

  useEffect(() => {
    if (appliedCoupon && cartItems.length > 0) {
      revalidateAppliedCoupon(appliedCoupon, cartItems);
    } else if (cartItems.length === 0 && appliedCoupon) {
      setAppliedCoupon(null);
      setCouponSuccess('');
    }
  }, [cartItems, revalidateAppliedCoupon]);

  const handleApplyCoupon = async (e) => {
    if (e) e.preventDefault();
    if (!couponCodeInput.trim()) {
      setCouponError('Please enter a valid coupon code.');
      setCouponSuccess('');
      return;
    }

    setCouponLoading(true);
    setCouponError('');
    setCouponSuccess('');

    try {
      const res = await validateCoupon(couponCodeInput.trim(), cartItems);
      if (res.success && res.data) {
        setAppliedCoupon({
          code: res.data.coupon.code,
          discountAmount: res.data.discountAmount,
          discountType: res.data.coupon.discountType,
          discountValue: res.data.coupon.discountValue,
          eligibleSubtotal: res.data.eligibleSubtotal,
          minimumPurchaseAmount: res.data.coupon.minimumPurchaseAmount,
          maximumDiscountAmount: res.data.coupon.maximumDiscountAmount
        });
        setCouponSuccess('✓ Coupon applied successfully');
        setCouponCodeInput('');
      } else {
        setCouponError(res.message || 'Invalid coupon code.');
        setAppliedCoupon(null);
      }
    } catch (err) {
      setCouponError(err.message || 'Failed to apply coupon.');
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCodeInput('');
    setCouponSuccess('');
    setCouponError('');
  };

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  // Free shipping on orders above ₹1199
  const deliveryFee = cartTotal > 1199 ? 0 : 75;
  const platformFee = 19;
  const estGst = cartItems.reduce((acc, it) => {
    const r = it.productDetails?.gstRate !== undefined ? it.productDetails.gstRate : 5;
    return acc + (it.price * it.quantity * (r / 100));
  }, 0);
  const totalAmount = Math.max(0, cartTotal + estGst - discountAmount + deliveryFee + platformFee);

  if (loading) {
    return (
      <div className="cart-loading">
        <div className="loading-spinner"></div>
        <p>Loading your cart...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cart-error">
        <h2>Error</h2>
        <p>{error}</p>
        <button onClick={() => navigate('/')} className="continue-shopping">
          Continue Shopping
        </button>
      </div>
    );
  }

  if (!cartItems.length) {
    return (
      <div className="cart-empty">
        <h2>Your Cart is Empty</h2>
        <p>Add some products to your cart and they will show up here!</p>
        <button onClick={() => navigate('/')} className="continue-shopping">
          Start Shopping
        </button>
      </div>
    );
  }

  return (
    <div className="cart-container">
      <h1>Shopping Cart</h1>
      
      <div className="cart-content">
        <div className="cart-items">
          {cartItems.map((item) => (
            <div key={item._id} className="cart-item">
              <div className="item-image">
                <img src={item.productDetails.image} alt={item.productDetails.name} />
              </div>
              
              <div className="item-details">
                <h3>{item.productDetails.name}</h3>
                {item.productDetails.size && (
                  <p className="item-size">Size: {item.productDetails.size}</p>
                )}
                {item.productDetails.printedSide && (
                  <p className="item-print">Print: {item.productDetails.printedSide}</p>
                )}
                <p style={{ color: '#0055ff', fontSize: '0.82rem', fontWeight: '600', margin: '4px 0 0 0' }}>
                  GST Rate: {item.productDetails?.gstRate !== undefined ? item.productDetails.gstRate : 5}% (CGST {((item.productDetails?.gstRate !== undefined ? item.productDetails.gstRate : 5) / 2)}% + SGST {((item.productDetails?.gstRate !== undefined ? item.productDetails.gstRate : 5) / 2)}%)
                </p>
              </div>

              <div className="item-quantity">
                <button 
                  onClick={() => updateQuantity(item._id, Math.max(1, item.quantity - 1))}
                  disabled={item.quantity <= 1}
                  className="quantity-btn"
                >
                  <FontAwesomeIcon icon={faMinus} />
                </button>
                <span>{item.quantity}</span>
                <button 
                  onClick={() => updateQuantity(item._id, item.quantity + 1)}
                  className="quantity-btn"
                >
                  <FontAwesomeIcon icon={faPlus} />
                </button>
              </div>

              <div className="item-price">
                <p className="price">₹{(item.price * item.quantity).toFixed(2)}</p>
                <p className="unit-price">₹{item.price.toFixed(2)} each</p>
              </div>

              <button 
                onClick={() => removeFromCart(item._id)}
                className="remove-item"
                title="Remove item"
              >
                <FontAwesomeIcon icon={faTrash} />
              </button>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <h2>Order Summary</h2>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>₹{cartTotal.toFixed(2)}</span>
          </div>

          {/* Estimated CGST and SGST Breakdown with Percentages */}
          {(() => {
            const rates = [...new Set(cartItems.map(i => (i.productDetails?.gstRate !== undefined ? i.productDetails.gstRate : 5)))].sort((a,b) => a-b);
            const rateStr = rates.map(r => `${r}%`).join(', ');
            const cgstStr = rates.map(r => `${r/2}%`).join(', ');
            const sgstStr = rates.map(r => `${r/2}%`).join(', ');
            return (
              <>
                <div className="summary-row" style={{ color: '#0055ff', fontSize: '0.92rem' }}>
                  <span>Est. CGST ({cgstStr})</span>
                  <span>₹{(estGst / 2).toFixed(2)}</span>
                </div>
                <div className="summary-row" style={{ color: '#0055ff', fontSize: '0.92rem' }}>
                  <span>Est. SGST ({sgstStr})</span>
                  <span>₹{(estGst / 2).toFixed(2)}</span>
                </div>
                <div className="summary-row" style={{ fontSize: '0.86rem', color: '#666' }}>
                  <span>Est. Total GST ({rateStr})</span>
                  <span>₹{estGst.toFixed(2)}</span>
                </div>
              </>
            );
          })()}

          {/* Coupon Discount Row if applied */}
          {appliedCoupon && (
            <div className="summary-row discount-row">
              <span>
                Discount ({appliedCoupon.code})
                <small className="discount-tag">
                  {appliedCoupon.discountType === 'percentage' ? `${appliedCoupon.discountValue}% OFF` : `₹${appliedCoupon.discountValue} OFF`}
                </small>
              </span>
              <span className="discount-val">-₹{discountAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="summary-row">
            <span>Delivery Fee</span>
            <span>{deliveryFee > 0 ? `₹${deliveryFee.toFixed(2)}` : <strong style={{ color: '#27ae60' }}>FREE</strong>}</span>
          </div>
          <div className="summary-row">
            <span>Platform Fee</span>
            <span>₹{platformFee.toFixed(2)}</span>
          </div>
          <div className="summary-row total">
            <span>Estimated Total</span>
            <span>₹{totalAmount.toFixed(2)}</span>
          </div>

          {/* Promo Code Section */}
          <div className="cart-promo-section">
            <label className="promo-label">
              <FontAwesomeIcon icon={faTag} style={{ marginRight: '6px', color: '#800080' }} />
              Have a Promo Code?
            </label>
            
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="promo-form">
                <input
                  type="text"
                  placeholder="Enter coupon code"
                  value={couponCodeInput}
                  onChange={(e) => {
                    setCouponCodeInput(e.target.value.toUpperCase());
                    setCouponError('');
                  }}
                  className="promo-input"
                  disabled={couponLoading}
                />
                <button 
                  type="submit"
                  disabled={couponLoading || !couponCodeInput.trim()}
                  className="promo-apply-btn"
                >
                  {couponLoading ? '...' : 'Apply'}
                </button>
              </form>
            ) : (
              <div className="promo-applied-badge">
                <div className="applied-left">
                  <FontAwesomeIcon icon={faCheckCircle} className="applied-icon" />
                  <div className="applied-details">
                    <span className="applied-code">{appliedCoupon.code}</span>
                    <span className="applied-discount-text">
                      {appliedCoupon.discountType === 'percentage' 
                        ? `${appliedCoupon.discountValue}% OFF` 
                        : `₹${appliedCoupon.discountValue} OFF`} (-₹{discountAmount.toFixed(2)})
                    </span>
                  </div>
                </div>
                <button 
                  onClick={handleRemoveCoupon} 
                  className="remove-coupon-action-btn"
                  title="Remove coupon"
                >
                  <FontAwesomeIcon icon={faTimesCircle} /> Remove
                </button>
              </div>
            )}

            {couponSuccess && <div className="promo-msg success">{couponSuccess}</div>}
            {couponError && <div className="promo-msg error">{couponError}</div>}
          </div>
          
          {cartTotal > 1199 ? (
            <div style={{ background: '#e8f5e9', color: '#2e7d32', padding: '10px', borderRadius: '6px', fontSize: '13px', margin: '12px 0 6px', textAlign: 'center', fontWeight: '500' }}>
              🎉 You've unlocked <strong>FREE Shipping</strong>!
            </div>
          ) : (
            <div style={{ background: '#fdf6e2', color: '#8a6d3b', padding: '10px', borderRadius: '6px', fontSize: '13px', margin: '12px 0 6px', textAlign: 'center' }}>
              Add ₹{((1199.01 - cartTotal) > 0 ? Math.ceil(1199.01 - cartTotal) : 1)} more for <strong>FREE Shipping</strong>!
            </div>
          )}
          
          <button 
            onClick={() => setIsCheckoutOpen(true)} 
            className="checkout-btn"
          >
            Proceed to Checkout
          </button>
          
          <button 
            onClick={() => navigate('/')} 
            className="continue-shopping"
          >
            Continue Shopping
          </button>

          <button 
            onClick={clearCart} 
            className="clear-cart"
          >
            Clear Cart
          </button>
        </div>
      </div>
      {isCheckoutOpen && (
        <CheckoutModal
          cart={cartItems}
          subtotal={cartTotal}
          total={totalAmount}
          appliedCoupon={appliedCoupon}
          onCouponChange={(newCoupon) => setAppliedCoupon(newCoupon)}
          handleCheckoutSuccess={() => {
            setAppliedCoupon(null);
            clearCart();
          }}
          onClose={() => setIsCheckoutOpen(false)}
        />
      )}
    </div>
  );
};

export default Cart;
