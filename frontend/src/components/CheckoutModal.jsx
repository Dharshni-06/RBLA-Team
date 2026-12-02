// Architect: SP
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../Context/UserContext';
import { createRazorpayOrder, verifyRazorpayPayment, finalizeCheckout } from '../services/razorpayService';
import { validateCoupon } from '../services/couponService';
import { X, ShieldCheck, Lock, AlertCircle, Tag, CheckCircle, Trash2 } from 'lucide-react';
import './CheckoutModal.css';

const CheckoutModal = ({ 
    cart, 
    subtotal, 
    appliedCoupon: initialCoupon = null, 
    onCouponChange, 
    handleCheckoutSuccess, 
    onClose 
}) => {
    const navigate = useNavigate();
    const { user } = useUser();
    
    // Delivery & platform fees
    const deliveryFee = 75;
    const platformFee = 19;

    // Coupon state inside modal
    const [appliedCoupon, setAppliedCoupon] = useState(initialCoupon);
    const [couponCodeInput, setCouponCodeInput] = useState('');
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponError, setCouponError] = useState('');
    const [couponSuccess, setCouponSuccess] = useState('');

    const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
    const finalTotal = Math.max(0, subtotal - discountAmount + deliveryFee + platformFee);

    // Address state
    const [shippingAddress, setShippingAddress] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
        postalCode: '',
        country: 'India'
    });

    const [billingAddress, setBillingAddress] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
        postalCode: '',
        country: 'India'
    });

    const [billingOption, setBillingOption] = useState('same');
    const [paymentMethod, setPaymentMethod] = useState('Razorpay');
    const [isTermsAccepted, setIsTermsAccepted] = useState(false);
    
    // UI Feedback state
    const [error, setError] = useState('');
    const [processing, setProcessing] = useState(false);
    const [scriptLoaded, setScriptLoaded] = useState(false);

    // Sync with initial coupon if prop changes
    useEffect(() => {
        if (initialCoupon !== undefined) {
            setAppliedCoupon(initialCoupon);
        }
    }, [initialCoupon]);

    // Pre-fill user data if available
    useEffect(() => {
        if (user) {
            setShippingAddress(prev => ({
                ...prev,
                name: user.name || prev.name,
                phone: user.phoneNumber || prev.phone
            }));
            setBillingAddress(prev => ({
                ...prev,
                name: user.name || prev.name,
                phone: user.phoneNumber || prev.phone
            }));
        }
    }, [user]);

    // Load Razorpay Script dynamically
    useEffect(() => {
        const loadScript = () => {
            if (window.Razorpay) {
                setScriptLoaded(true);
                return;
            }
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.async = true;
            script.onload = () => setScriptLoaded(true);
            script.onerror = () => setError("Failed to load Razorpay payment gateway.");
            document.body.appendChild(script);
        };
        
        loadScript();
    }, []);

    // Handle Promo Code in Modal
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
            const res = await validateCoupon(couponCodeInput.trim(), cart);
            if (res.success && res.data) {
                const newCoupon = {
                    code: res.data.coupon.code,
                    discountAmount: res.data.discountAmount,
                    discountType: res.data.coupon.discountType,
                    discountValue: res.data.coupon.discountValue,
                    eligibleSubtotal: res.data.eligibleSubtotal,
                    minimumPurchaseAmount: res.data.coupon.minimumPurchaseAmount,
                    maximumDiscountAmount: res.data.coupon.maximumDiscountAmount
                };
                setAppliedCoupon(newCoupon);
                if (onCouponChange) onCouponChange(newCoupon);
                setCouponSuccess('✓ Coupon applied successfully');
                setCouponCodeInput('');
            } else {
                setCouponError(res.message || 'Invalid coupon code.');
            }
        } catch (err) {
            setCouponError(err.message || 'Failed to apply coupon.');
        } finally {
            setCouponLoading(false);
        }
    };

    const handleRemoveCoupon = () => {
        setAppliedCoupon(null);
        if (onCouponChange) onCouponChange(null);
        setCouponCodeInput('');
        setCouponSuccess('');
        setCouponError('');
    };

    // Form Validations
    const validateAddress = (addr) => {
        return (
            addr.name.trim() !== '' &&
            addr.phone.trim() !== '' &&
            addr.address.trim() !== '' &&
            addr.city.trim() !== '' &&
            addr.postalCode.trim() !== '' &&
            addr.country.trim() !== ''
        );
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const finalBilling = billingOption === 'same' ? shippingAddress : billingAddress;

        // Validation checks
        if (!validateAddress(shippingAddress)) {
            setError('Please fill in all required shipping address fields.');
            return;
        }
        if (!/^\d{10}$/.test(shippingAddress.phone)) {
            setError('Shipping phone number must contain exactly 10 digits.');
            return;
        }

        if (billingOption === 'different') {
            if (!validateAddress(billingAddress)) {
                setError('Please fill in all required billing address fields.');
                return;
            }
            if (!/^\d{10}$/.test(billingAddress.phone)) {
                setError('Billing phone number must contain exactly 10 digits.');
                return;
            }
        }

        if (!isTermsAccepted) {
            setError('You must agree to the Terms and Conditions and Privacy Policy.');
            return;
        }

        if (paymentMethod !== 'COD' && !scriptLoaded) {
            setError('Payment gateway library is loading. Please try again.');
            return;
        }

        setProcessing(true);

        const cartItemsPayload = cart.map(item => ({
            productid: item.productId || item._id,
            productName: item.productDetails?.name || 'Product',
            quantity: item.quantity,
            price: item.price,
            images: item.productDetails?.image ? [item.productDetails.image] : []
        }));

        try {
            // If paymentMethod is COD, skip Razorpay order generation and trigger checkout directly
            if (paymentMethod === 'COD') {
                const checkoutPayload = {
                    items: cartItemsPayload,
                    shippingAddress,
                    billingAddress: finalBilling,
                    paymentMethod: 'COD',
                    totalPrice: finalTotal,
                    userEmail: user?.email || '',
                    couponCode: appliedCoupon ? appliedCoupon.code : undefined,
                    razorpay_order_id: 'COD',
                    razorpay_payment_id: 'COD'
                };

                const checkoutResponse = await finalizeCheckout(checkoutPayload);

                if (checkoutResponse.success) {
                    setProcessing(false);
                    handleCheckoutSuccess();
                    onClose();
                    navigate(`/order/${checkoutResponse.orderId}`);
                } else {
                    throw new Error(checkoutResponse.message || 'Checkout finalization failed.');
                }
                return;
            }

            // Step 1: Call backend to create Razorpay order (authoritative price calculated on server)
            const rzpOrder = await createRazorpayOrder(
                finalTotal, 
                'INR', 
                cartItemsPayload, 
                appliedCoupon ? appliedCoupon.code : undefined
            );

            // Step 2: Configure options for the Razorpay widget
            const options = {
                key: rzpOrder.key || process.env.REACT_APP_RAZORPAY_KEY || 'rzp_test_TB2CyJmCWIEMYX',
                amount: rzpOrder.amount,
                currency: rzpOrder.currency,
                name: 'RBLA Store',
                description: 'Order Checkout Payment',
                order_id: rzpOrder.id.startsWith('order_mock_') ? undefined : rzpOrder.id,
                prefill: {
                    name: shippingAddress.name,
                    contact: shippingAddress.phone,
                    email: user?.email || ''
                },
                theme: {
                    color: '#0055ff'
                },
                handler: async (response) => {
                    try {
                        setProcessing(true);
                        // Step 3: Verify signature in backend
                        const verificationData = {
                            razorpay_order_id: response.razorpay_order_id || rzpOrder.id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature || 'mock_signature_value',
                            paymentMethod,
                            amount: finalTotal,
                            billingAddress: finalBilling
                        };

                        await verifyRazorpayPayment(verificationData);

                        // Step 4: Finalize checkout, save order, clear cart, email receipt
                        const checkoutPayload = {
                            items: cartItemsPayload,
                            shippingAddress,
                            billingAddress: finalBilling,
                            paymentMethod,
                            totalPrice: finalTotal,
                            userEmail: user?.email || '',
                            couponCode: appliedCoupon ? appliedCoupon.code : undefined,
                            razorpay_order_id: response.razorpay_order_id || rzpOrder.id,
                            razorpay_payment_id: response.razorpay_payment_id
                        };

                        const checkoutResponse = await finalizeCheckout(checkoutPayload);

                        if (checkoutResponse.success) {
                            setProcessing(false);
                            handleCheckoutSuccess();
                            onClose();
                            navigate(`/order/${checkoutResponse.orderId}`);
                        } else {
                            throw new Error(checkoutResponse.message || 'Checkout finalization failed.');
                        }
                    } catch (err) {
                        console.error('Checkout error:', err);
                        setError(err.message || 'Error occurred while finalizing order.');
                        setProcessing(false);
                    }
                },
                modal: {
                    ondismiss: () => {
                        setProcessing(false);
                        setError('Payment process was cancelled by the user.');
                    }
                }
            };

            // Step 3: Open Razorpay modal
            const razorpayWidget = new window.Razorpay(options);
            razorpayWidget.open();

        } catch (err) {
            console.error('Order creation error:', err);
            setError(err.message || 'Could not initiate Razorpay order. Please try again.');
            setProcessing(false);
        }
    };

    return createPortal(
        <div className="checkout-modal-overlay">
            <div className="checkout-modal-container">
                {/* Header */}
                <div className="checkout-modal-header">
                    <h2>Checkout</h2>
                    <button className="close-modal-btn" onClick={onClose} disabled={processing}>
                        <X size={20} />
                    </button>
                </div>

                {/* Scrollable Body */}
                <form className="checkout-modal-form" onSubmit={handleFormSubmit}>
                    
                    {error && (
                        <div className="checkout-modal-error">
                            <AlertCircle size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Order Summary Section */}
                    <div className="checkout-section-box">
                        <div className="section-title-row">
                            <h3>Order Summary</h3>
                            <div className="items-list-right">
                                {cart.map((item, idx) => (
                                    <div key={idx} className="summary-item-line">
                                        {item.productDetails?.name || 'Product'} {item.quantity} × ₹{item.price.toFixed(0)}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Promo Code section inside checkout modal */}
                        <div className="modal-promo-code-box">
                            {!appliedCoupon ? (
                                <div className="modal-promo-form">
                                    <div className="modal-promo-input-wrap">
                                        <Tag size={14} className="modal-promo-icon" />
                                        <input
                                            type="text"
                                            placeholder="Have a promo code?"
                                            value={couponCodeInput}
                                            onChange={e => {
                                                setCouponCodeInput(e.target.value.toUpperCase());
                                                setCouponError('');
                                            }}
                                            disabled={couponLoading}
                                        />
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={handleApplyCoupon}
                                        disabled={couponLoading || !couponCodeInput.trim()}
                                        className="modal-promo-apply-btn"
                                    >
                                        {couponLoading ? '...' : 'Apply'}
                                    </button>
                                </div>
                            ) : (
                                <div className="modal-promo-applied-badge">
                                    <div className="modal-applied-left">
                                        <CheckCircle size={16} color="#16a34a" />
                                        <span>
                                            <strong>{appliedCoupon.code}</strong> (
                                            {appliedCoupon.discountType === 'percentage' 
                                                ? `${appliedCoupon.discountValue}% OFF` 
                                                : `₹${appliedCoupon.discountValue} OFF`} - saved ₹{discountAmount.toFixed(2)})
                                        </span>
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={handleRemoveCoupon} 
                                        className="modal-promo-remove-btn"
                                        title="Remove Coupon"
                                    >
                                        <Trash2 size={14} /> Remove
                                    </button>
                                </div>
                            )}

                            {couponSuccess && <div className="modal-promo-msg success">{couponSuccess}</div>}
                            {couponError && <div className="modal-promo-msg error">{couponError}</div>}
                        </div>

                        <div className="checkout-summary-breakdown">
                            <div className="summary-breakdown-row">
                                <span>Subtotal:</span>
                                <span>₹{subtotal.toFixed(2)}</span>
                            </div>

                            {appliedCoupon && (
                                <div className="summary-breakdown-row discount-row" style={{ color: '#16a34a', fontWeight: '600' }}>
                                    <span>Coupon Discount ({appliedCoupon.code}):</span>
                                    <span>-₹{discountAmount.toFixed(2)}</span>
                                </div>
                            )}

                            <div className="summary-breakdown-row">
                                <span>Delivery Fee:</span>
                                <span>{deliveryFee > 0 ? `₹${deliveryFee.toFixed(2)}` : 'FREE'}</span>
                            </div>
                            <div className="summary-breakdown-row">
                                <span>Platform Fee:</span>
                                <span>₹{platformFee.toFixed(2)}</span>
                            </div>
                            <div className="summary-breakdown-row total-highlight-row">
                                <span>Total:</span>
                                <span>₹{finalTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Shipping Information Section */}
                    <div className="checkout-section-box">
                        <h3>Shipping Information</h3>
                        
                        <div className="checkout-form-group">
                            <label>Full Name *</label>
                            <input
                                type="text"
                                placeholder="Enter full name"
                                value={shippingAddress.name}
                                onChange={e => setShippingAddress({ ...shippingAddress, name: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Phone Number *</label>
                            <input
                                type="tel"
                                placeholder="Enter 10-digit phone number"
                                value={shippingAddress.phone}
                                onChange={e => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Address *</label>
                            <input
                                type="text"
                                placeholder="Enter address details"
                                value={shippingAddress.address}
                                onChange={e => setShippingAddress({ ...shippingAddress, address: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>City *</label>
                            <input
                                type="text"
                                placeholder="Enter city"
                                value={shippingAddress.city}
                                onChange={e => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Postal Code *</label>
                            <input
                                type="text"
                                placeholder="Enter postal code"
                                value={shippingAddress.postalCode}
                                onChange={e => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Country *</label>
                            <input
                                type="text"
                                placeholder="Enter country"
                                value={shippingAddress.country}
                                onChange={e => setShippingAddress({ ...shippingAddress, country: e.target.value })}
                                required
                            />
                        </div>
                    </div>

                    {/* Billing Information Section */}
                    <div className="checkout-section-box">
                        <h3>Billing Information</h3>
                        <div className="billing-radio-group">
                            <label className="checkout-radio-container">
                                <input
                                    type="radio"
                                    name="billingOption"
                                    value="same"
                                    checked={billingOption === 'same'}
                                    onChange={() => setBillingOption('same')}
                                />
                                <span className="radio-custom"></span>
                                Same as Shipping Address
                            </label>

                            <label className="checkout-radio-container">
                                <input
                                    type="radio"
                                    name="billingOption"
                                    value="different"
                                    checked={billingOption === 'different'}
                                    onChange={() => setBillingOption('different')}
                                />
                                <span className="radio-custom"></span>
                                Use Different Billing Address
                            </label>
                        </div>

                        {billingOption === 'different' && (
                            <div className="nested-billing-fields animate-slide-in">
                                <div className="checkout-form-group">
                                    <label>Billing Name *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter full name"
                                        value={billingAddress.name}
                                        onChange={e => setBillingAddress({ ...billingAddress, name: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Phone Number *</label>
                                    <input
                                        type="tel"
                                        placeholder="Enter 10-digit phone number"
                                        value={billingAddress.phone}
                                        onChange={e => setBillingAddress({ ...billingAddress, phone: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Billing Address *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter address details"
                                        value={billingAddress.address}
                                        onChange={e => setBillingAddress({ ...billingAddress, address: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>City *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter city"
                                        value={billingAddress.city}
                                        onChange={e => setBillingAddress({ ...billingAddress, city: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Postal Code *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter postal code"
                                        value={billingAddress.postalCode}
                                        onChange={e => setBillingAddress({ ...billingAddress, postalCode: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Country *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter country"
                                        value={billingAddress.country}
                                        onChange={e => setBillingAddress({ ...billingAddress, country: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Payment Information Section */}
                    <div className="checkout-section-box">
                        <h3>Payment Information</h3>
                        <div className="checkout-form-group">
                            <label>Payment Method</label>
                            <select 
                                className="checkout-select"
                                value={paymentMethod}
                                onChange={e => setPaymentMethod(e.target.value)}
                            >
                                <option value="Razorpay">Razorpay</option>
                                <option value="COD">Cash on Delivery (COD)</option>
                                <option value="UPI">Direct UPI Transfer</option>
                                <option value="Credit Card">Credit Card</option>
                                <option value="Debit Card">Debit Card</option>
                            </select>
                        </div>
                    </div>

                    {/* Terms Agreement Checkbox */}
                    <div className="terms-checkbox-section">
                        <label className="checkout-checkbox-container">
                            <input
                                type="checkbox"
                                checked={isTermsAccepted}
                                onChange={e => setIsTermsAccepted(e.target.checked)}
                                required
                            />
                            <span className="checkbox-custom"></span>
                            I agree to the <span className="text-blue-link">Terms and Conditions</span> and <span className="text-blue-link">Privacy Policy</span> *
                        </label>
                    </div>

                    {/* Pay Action Button */}
                    <div className="checkout-modal-footer-btn-container">
                        <button
                            type="submit"
                            className="checkout-pay-submit-btn"
                            disabled={processing}
                        >
                            {processing ? (
                                <span className="btn-spinner-text">
                                    <span className="spinner"></span> Processing...
                                </span>
                            ) : (
                                <>
                                    <Lock size={16} /> Pay ₹{finalTotal.toFixed(2)}
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {/* Secure Trust Badges */}
                <div className="checkout-trust-section">
                    <ShieldCheck size={14} className="text-success" />
                    <span>256-bit SSL encrypted connection. All details are kept safe.</span>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default CheckoutModal;
