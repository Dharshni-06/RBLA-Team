// Architect: SP
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getOrderDetails } from '../../../../services/userapi/orderAPI';
import { useUser } from '../../../../Context/UserContext';
import { downloadInvoice } from '../../../../utils/invoiceGenerator';
import './OrderDetails.css';

const OrderDetails = () => {
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const { orderId } = useParams();
    const navigate = useNavigate();
    const { isAuthenticated, user } = useUser();

    const getFullImageUrl = (imagePath) => {
        if (!imagePath) return '';
        if (imagePath.startsWith('http')) return imagePath;
        const path = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
        return `http://localhost:5000${path}`;
    };

    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }
        fetchOrderDetails();
    }, [isAuthenticated, orderId, navigate]);

    const fetchOrderDetails = async () => {
        try {
            setLoading(true);
            const response = await getOrderDetails(orderId);
            if (response.success) {
                setOrder(response.data);
            } else {
                setError('Failed to fetch order details');
            }
        } catch (error) {
            setError(error.message || 'Failed to fetch order details');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="order-details-loading">Loading order details...</div>;
    }

    if (error) {
        return <div className="order-details-error">{error}</div>;
    }

    if (!order) {
        return <div className="order-details-not-found">Order not found</div>;
    }

    return (
        <div className="order-details-container">
            <div className="order-details-header">
                <h1>Order Details</h1>
                <div className="order-meta">
                    <p>Order #{order.orderNumber || order._id.slice(-8)}</p>
                    <p>Placed on: {new Date(order.orderDate || order.orderedDate || order.createdAt).toLocaleDateString()}</p>
                </div>
            </div>

            <div className="order-details-content">
                <div className="order-status-section">
                    <h2>Order Status</h2>
                    <div className={`status-badge ${order.orderStatus.toLowerCase()}`}>
                        {order.orderStatus}
                    </div>
                    <div className={`payment-status ${order.paymentStatus.toLowerCase()}`}>
                        Payment: {order.paymentStatus}
                    </div>
                </div>

                <div className="shipping-details">
                    <h2>Shipping Details</h2>
                    <div className="address-card">
                        <p><strong>{order.shippingAddress?.fullName || order.shippingAddress?.name || 'Customer'}</strong></p>
                        <p>{order.shippingAddress?.address}</p>
                        <p>{order.shippingAddress?.city}{order.shippingAddress?.state ? `, ${order.shippingAddress.state}` : ''}</p>
                        <p>PIN: {order.shippingAddress?.pincode || order.shippingAddress?.postalCode}</p>
                        <p>Phone: {order.shippingAddress?.phone}</p>
                        {order.placeOfSupply && <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '4px' }}>Place of Supply: {order.placeOfSupply}</p>}
                    </div>
                </div>

                <div className="order-items">
                    <h2>Order Items</h2>
                    {order.products.map((item) => {
                        // Get the image URL from either images array or image_url
                        let imageUrl = getFullImageUrl(
                            item.product.image_url ||
                            (item.product.images && item.product.images.length > 0 ? item.product.images[0] : null)
                        );

                        return (
                            <div key={item._id} className="order-item">
                                <div className="item-image">
                                    <img 
                                        src={imageUrl || '/images/placeholder.png'} 
                                        alt={item.product.name}
                                        onError={(e) => {
                                            e.target.src = '/images/placeholder.png';
                                            e.target.onerror = null;
                                        }}
                                    />
                                </div>
                                <div className="item-details">
                                    <h3>{item.product.name}</h3>
                                    <p className="item-description">{item.product.description}</p>
                                    <div className="item-meta">
                                        <p>Quantity: {item.quantity}</p>
                                        <p>Price: ₹{item.price}</p>
                                        <p>Total: ₹{item.price * item.quantity}</p>
                                        {(item.product?.gstRate || item.gstRate) && (
                                            <p style={{ color: '#0055ff', fontWeight: '600', fontSize: '0.88rem' }}>
                                                GST Rate: {item.product?.gstRate || item.gstRate}% (CGST {((item.product?.gstRate || item.gstRate) / 2)}% + SGST {((item.product?.gstRate || item.gstRate) / 2)}%)
                                            </p>
                                        )}
                                    </div>
                                    {(() => {
                                        const productReturn = Array.isArray(order.returnRequests) ? order.returnRequests.find(r => {
                                            const rProdId = typeof r.product === 'object' ? r.product?._id?.toString() : r.product?.toString();
                                            const itemProdId = typeof item.product === 'object' ? item.product?._id?.toString() : item.product?.toString();
                                            return rProdId && itemProdId && rProdId === itemProdId;
                                        }) : null;
                                        
                                        if (productReturn) {
                                            const status = productReturn.status.toLowerCase();
                                            const isRejected = status === 'rejected';
                                            const steps = [
                                                { key: 'approved', label: 'Approved', desc: 'Return approved' },
                                                { key: 'picked up', label: 'Picked Up', desc: 'Collected by courier' },
                                                { key: 'refunded', label: 'Refunded', desc: 'Refund processed' }
                                            ];
                                            const currentIndex = steps.findIndex(s => s.key === status);

                                            return (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
                                                    {isRejected ? (
                                                        <div className="return-status-details-box return-status-rejected">
                                                            <div className="return-status-title">❌ Return Rejected</div>
                                                            <div className="return-status-msg">Your return request was not approved. Return requests must meet our quality guidelines.</div>
                                                        </div>
                                                    ) : (
                                                        <div className="return-tracking-box">
                                                            <h4 style={{ margin: '0 0 0.8rem 0', color: '#80002f', fontFamily: "'Outfit', sans-serif" }}>Return Progress</h4>
                                                            <div className="return-timeline">
                                                                {steps.map((step, idx) => {
                                                                    const isCompleted = idx <= currentIndex;
                                                                    const isActive = idx === currentIndex;
                                                                    return (
                                                                        <div key={step.key} className={`return-timeline-step ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}`}>
                                                                            <div className="return-step-circle">
                                                                                {isCompleted ? '✓' : idx + 1}
                                                                            </div>
                                                                            <div className="return-step-info">
                                                                                <div className="return-step-label">{step.label}</div>
                                                                                <div className="return-step-desc">{step.desc}</div>
                                                                            </div>
                                                                            {idx < steps.length - 1 && (
                                                                                <div className={`return-timeline-line ${idx < currentIndex ? 'completed' : ''}`} />
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )}
                                                    <button 
                                                        className="return-item-btn" 
                                                        onClick={() => navigate('/returnorder', { 
                                                            state: { 
                                                                orderId: order.orderNumber || order._id, 
                                                                email: user?.email || order.shippingAddress?.email || '', 
                                                                productId: item.product._id,
                                                                productName: item.product.name
                                                            } 
                                                        })}
                                                        style={{ marginTop: '0', alignSelf: 'flex-start' }}
                                                    >
                                                        View Return Status
                                                    </button>
                                                </div>
                                            );
                                        }
                                        
                                        const isWithin72Hours = (deliveryDate) => {
                                            if (!deliveryDate || deliveryDate === 'null' || deliveryDate === 'undefined') return true;
                                            const deliveryTime = new Date(deliveryDate).getTime();
                                            if (isNaN(deliveryTime)) return true;
                                            const currentTime = new Date().getTime();
                                            const timeDiff = currentTime - deliveryTime;
                                            const hoursDiff = timeDiff / (1000 * 60 * 60);
                                            return hoursDiff <= 72;
                                        };
                                        
                                        if (order.orderStatus && order.orderStatus.toLowerCase() === 'delivered' && isWithin72Hours(order.deliveryDate)) {
                                            return (
                                                <button 
                                                    className="return-item-btn" 
                                                    onClick={() => navigate('/returnorder', { 
                                                        state: { 
                                                            orderId: order.orderNumber || order._id, 
                                                            email: user?.email || order.shippingAddress?.email || '', 
                                                            productId: item.product._id,
                                                            productName: item.product.name
                                                        } 
                                                    })}
                                                >
                                                    Return Product
                                                </button>
                                            );
                                        }
                                        
                                        return null;
                                    })()}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="order-summary">
                    <h2>Order & GST Summary</h2>
                    <div className="summary-details">
                        <div className="summary-row">
                            <span>Subtotal:</span>
                            <span>₹{order.subtotal !== undefined ? order.subtotal.toFixed(2) : (order.totalAmount || 0).toFixed(2)}</span>
                        </div>
                        {order.taxableAmount !== undefined && (
                            <div className="summary-row" style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                                <span>Taxable Amount:</span>
                                <span>₹{order.taxableAmount.toFixed(2)}</span>
                            </div>
                        )}
                        {order.totalGst > 0 && (
                            order.isInterState ? (
                                <div className="summary-row" style={{ color: '#0055ff', fontWeight: '500' }}>
                                    <span>IGST (Integrated Tax - {order.gstRate ? `${order.gstRate}%` : (order.taxBreakdown?.rateWise ? Object.keys(order.taxBreakdown.rateWise).map(r => `${r}%`).join(', ') : '5%')}):</span>
                                    <span>₹{order.igst.toFixed(2)}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="summary-row" style={{ color: '#0055ff', fontWeight: '500' }}>
                                        <span>CGST (Central Tax - {order.gstRate ? `${order.gstRate / 2}%` : (order.taxBreakdown?.rateWise ? Object.keys(order.taxBreakdown.rateWise).map(r => `${Number(r) / 2}%`).join(', ') : '2.5%')}):</span>
                                        <span>₹{(order.cgst || 0).toFixed(2)}</span>
                                    </div>
                                    <div className="summary-row" style={{ color: '#0055ff', fontWeight: '500' }}>
                                        <span>SGST (State Tax - {order.gstRate ? `${order.gstRate / 2}%` : (order.taxBreakdown?.rateWise ? Object.keys(order.taxBreakdown.rateWise).map(r => `${Number(r) / 2}%`).join(', ') : '2.5%')}):</span>
                                        <span>₹{(order.sgst || 0).toFixed(2)}</span>
                                    </div>
                                </>
                            )
                        )}
                        <div className="summary-row">
                            <span>Total GST ({order.gstRate ? `${order.gstRate}%` : (order.taxBreakdown?.rateWise ? Object.keys(order.taxBreakdown.rateWise).map(r => `${r}%`).join(', ') : '5%')}):</span>
                            <span>₹{order.totalGst.toFixed(2)}</span>
                        </div>
                        <div className="summary-row">
                            <span>Delivery Fee:</span>
                            <span>{order.shippingFee === 0 ? 'FREE' : `₹${(order.shippingFee || 0).toFixed(2)}`}</span>
                        </div>
                        {order.platformFee !== undefined && order.platformFee > 0 && (
                            <div className="summary-row">
                                <span>Platform Fee:</span>
                                <span>₹{order.platformFee.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="summary-row total">
                            <span>Grand Total:</span>
                            <span>₹{(order.totalPrice !== undefined ? order.totalPrice : order.totalAmount).toFixed(2)}</span>
                        </div>
                    </div>
                </div>

                <div className="order-actions">
                    <button 
                        onClick={() => navigate(`/orders/${order._id}/track`)}
                        className="track-button"
                    >
                        Track Order
                    </button>
                    <button 
                        onClick={() => downloadInvoice(order, user?.email)}
                        className="download-invoice-button"
                    >
                        Download Invoice
                    </button>
                    {order.orderStatus === 'Pending' && (
                        <button 
                            onClick={() => navigate('/')}
                            className="contact-support-button"
                        >
                            Contact Support
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default OrderDetails;
