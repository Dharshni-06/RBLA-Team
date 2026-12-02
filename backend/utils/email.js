// Architect: SP
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: (process.env.EMAIL_ADDRESS || '').trim(),
    pass: (process.env.EMAIL_PASSWORD || '').replace(/\s+/g, ''),
  },
  connectionTimeout: 20000,
  greetingTimeout: 20000,
  socketTimeout: 20000,
});

const sendOtpEmail = async (toEmail, otp) => {
  const mailOptions = {
    from: `"Unity Threads Support" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: 'Your OTP Code',
    text: `Your OTP code is: ${otp}`,
    html: `<p>Your OTP code is: <strong>${otp}</strong></p>`,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`OTP sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending email:', error);
    throw new Error('Failed to send OTP');
  }
};

const sendOrderConfirmationEmail = async (toEmail, order, payment) => {
  // Format items into HTML table rows
  const orderItems = order.items && order.items.length > 0
    ? order.items
    : (order.products || []).map(item => ({
        productName: item.product?.name || 'Product',
        quantity: item.quantity,
        price: item.price
      }));

  const itemRows = orderItems.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #ddd;">${item.productName}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">₹${item.price.toFixed(2)}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">₹${(item.price * item.quantity).toFixed(2)}</td>
    </tr>
  `).join('');

  const grandTotal = order.totalPrice !== undefined ? order.totalPrice : (order.totalAmount || 0);
  const paymentMethod = order.paymentMethod || 'COD';

  const getAddressHtml = (addr) => {
    if (!addr) return 'N/A';
    const name = addr.name || addr.fullName || 'Customer';
    const addressLine = addr.address || '';
    const city = addr.city || '';
    const postalCode = addr.postalCode || addr.pincode || '';
    const country = addr.country || 'India';
    const phone = addr.phone ? `Phone: ${addr.phone}` : '';
    return `${name}<br/>${addressLine}<br/>${city}, ${postalCode}<br/>${country}<br/>${phone}`;
  };

  const mailOptions = {
    from: `"Unity Threads" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: `Order Confirmation - Order #${order.orderNumber || order._id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #4CAF50; text-align: center;">Thank You for Your Order!</h2>
        <p>Hi,</p>
        <p>Your payment was successful and your order has been placed. Here are your transaction details:</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 5px 0;"><strong>Order ID:</strong></td>
            <td>${order._id}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Order Number:</strong></td>
            <td>${order.orderNumber || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Payment Method:</strong></td>
            <td>${paymentMethod}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Razorpay Order ID:</strong></td>
            <td>${order.razorpay_order_id || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Transaction ID:</strong></td>
            <td>${payment ? (payment.transactionId || payment._id) : 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Order Date:</strong></td>
            <td>${order.orderDate ? new Date(order.orderDate).toLocaleDateString() : new Date().toLocaleDateString()}</td>
          </tr>
        </table>

        <h3>Items Ordered</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #ddd;">Product</th>
              <th style="padding: 10px; text-align: center; border-bottom: 2px solid #ddd;">Qty</th>
              <th style="padding: 10px; text-align: right; border-bottom: 2px solid #ddd;">Price</th>
              <th style="padding: 10px; text-align: right; border-bottom: 2px solid #ddd;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 10px; text-align: right; font-weight: bold;">Grand Total:</td>
              <td style="padding: 10px; text-align: right; font-weight: bold; color: #4CAF50;">₹${grandTotal.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-bottom: 20px; font-size: 14px;">
          <div style="margin-bottom: 10px;">
            <strong>Shipping Address:</strong><br/>
            ${getAddressHtml(order.shippingAddress)}
          </div>
          <div>
            <strong>Billing Address:</strong><br/>
            ${getAddressHtml(order.billingAddress)}
          </div>
        </div>

        <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
          This is an automated email receipt. If you have any questions, please contact our customer support.
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Order confirmation email sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending order confirmation email:', error);
  }
};

const sendOrderCancellationEmail = async (toEmail, order, reason) => {
  const orderItems = order.items && order.items.length > 0
    ? order.items
    : (order.products || []).map(item => ({
        productName: item.product?.name || 'Product',
        quantity: item.quantity,
        price: item.price
      }));

  const itemRows = orderItems.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #ddd;">${item.productName}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">₹${item.price.toFixed(2)}</td>
    </tr>
  `).join('');

  const grandTotal = order.totalPrice !== undefined ? order.totalPrice : (order.totalAmount || 0);

  const mailOptions = {
    from: `"Unity Threads" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: `Order Cancelled - Order #${order.orderNumber || order._id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #D32F2F; text-align: center;">Order Cancellation Confirmation</h2>
        <p>Hi,</p>
        <p>Your order has been successfully cancelled. Here are the cancellation details:</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 5px 0;"><strong>Order Number:</strong></td>
            <td>${order.orderNumber || order._id}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Cancellation Reason:</strong></td>
            <td>${reason || 'Incorrect item/size selected'}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Refund Status:</strong></td>
            <td>${order.paymentStatus === 'Refunded' ? 'Refund Processed' : 'N/A (Unpaid/COD)'}</td>
          </tr>
        </table>

        <h3>Items Cancelled</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #ddd;">Product</th>
              <th style="padding: 10px; text-align: center; border-bottom: 2px solid #ddd;">Qty</th>
              <th style="padding: 10px; text-align: right; border-bottom: 2px solid #ddd;">Price</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2" style="padding: 10px; text-align: right; font-weight: bold;">Cancelled Total:</td>
              <td style="padding: 10px; text-align: right; font-weight: bold; color: #D32F2F;">₹${grandTotal.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>

        <p style="font-size: 14px; color: #555;">
          If a payment was processed for this order, a refund has been initiated and should reflect in your account within 5-7 business days.
        </p>
        <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Order cancellation email sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending order cancellation email:', error);
  }
};

const sendReturnRequestEmail = async (toEmail, returnRequest, order) => {
  const mailOptions = {
    from: `"Unity Threads" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: `Return Request Received - Order #${order.orderNumber || order._id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #1A365D; text-align: center;">Return Request Received</h2>
        <p>Hi,</p>
        <p>We have received your return request for Order #${order.orderNumber || order._id}. Our team is reviewing the request and will update you shortly.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 5px 0;"><strong>Return Request ID:</strong></td>
            <td>${returnRequest._id}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Reason:</strong></td>
            <td>${returnRequest.reason}</td>
          </tr>
          ${returnRequest.details ? `<tr><td style="padding: 5px 0;"><strong>Details:</strong></td><td>${returnRequest.details}</td></tr>` : ''}
          <tr>
            <td style="padding: 5px 0;"><strong>Status:</strong></td>
            <td><strong style="color: #dd6b20;">Pending Review</strong></td>
          </tr>
        </table>

        <p style="font-size: 14px; color: #555;">
          Return requests are typically reviewed within 24 to 48 hours. Once approved, we will send you shipping details and schedule a pickup.
        </p>
        <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Return request email sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending return request email:', error);
  }
};

const sendReturnStatusUpdateEmail = async (toEmail, returnRequest, productDetail, order) => {
  const isApproved = returnRequest.status === 'Approved';
  const statusColor = isApproved ? '#2E7D32' : '#D32F2F';
  
  const mailOptions = {
    from: `"Unity Threads" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: `Return Request ${returnRequest.status} - Order #${order.orderNumber || order._id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: ${statusColor}; text-align: center;">Return Request ${returnRequest.status}</h2>
        <p>Hi,</p>
        <p>Your return request for product <strong>${productDetail?.name || 'Item'}</strong> in Order #${order.orderNumber || order._id} has been <strong>${returnRequest.status.toLowerCase()}</strong>.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 5px 0;"><strong>Return ID:</strong></td>
            <td>${returnRequest._id}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Status:</strong></td>
            <td><strong style="color: ${statusColor};">${returnRequest.status}</strong></td>
          </tr>
        </table>

        ${isApproved ? `
          <div style="background-color: #ebf8ff; border-left: 5px solid #3182ce; padding: 15px; border-radius: 4px; margin-bottom: 20px;">
            <h4 style="margin: 0 0 5px 0; color: #2b6cb0;">Next Steps for Return & Refund:</h4>
            <p style="margin: 0; font-size: 14px; color: #2d3748;">
              1. Our courier partner will contact you to pick up the item within 2-3 business days.<br/>
              2. Please ensure the item is in its original packaging with tags intact.<br/>
              3. Once the item is received and inspected, your refund will be processed to your original payment method (usually within 5-7 business days).
            </p>
          </div>
        ` : `
          <div style="background-color: #fff5f5; border-left: 5px solid #e53e3e; padding: 15px; border-radius: 4px; margin-bottom: 20px;">
            <h4 style="margin: 0 0 5px 0; color: #9b2c2c;">Reason for Decline:</h4>
            <p style="margin: 0; font-size: 14px; color: #2d3748;">
              Return requests are subject to inspection and must meet our returns criteria (items must be returned within 72 hours of delivery and in original/unworn condition). If you feel this is an error, please reach out to our support desk.
            </p>
          </div>
        `}

        <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
          This is an automated system email. Thank you for shopping with Unity Threads.
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Return status update email sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending return status update email:', error);
  }
};

const sendRefundEmail = async (toEmail, order, refundAmountOrPayment, transactionId) => {
  let refundAmount;
  let txId;
  let isCancellation = false;

  if (refundAmountOrPayment && typeof refundAmountOrPayment === 'object') {
    // Remote version: passed a payment object
    const payment = refundAmountOrPayment;
    refundAmount = order.totalPrice || order.totalAmount || 0;
    txId = payment ? payment.transactionId : 'N/A';
    isCancellation = true;
  } else {
    // HEAD version: passed refundAmount and transactionId
    refundAmount = typeof refundAmountOrPayment === 'number' ? refundAmountOrPayment : (order.totalPrice || order.totalAmount || 0);
    txId = transactionId || 'N/A';
    isCancellation = (order.orderStatus === 'Canceled' || order.orderStatus === 'Cancelled');
  }

  const subject = isCancellation
    ? `Order Cancelled & Refund Processed - Order #${order.orderNumber || order._id}`
    : `Refund Confirmation - Order #${order.orderNumber || order._id}`;

  const fromEmail = process.env.EMAIL_ADDRESS;
  const mailOptions = {
    from: `"Unity Threads" <${fromEmail}>`,
    to: toEmail,
    subject: subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        ${isCancellation ? `
          <h2 style="color: #f44336; text-align: center;">Order Cancelled & Refund Processed</h2>
          <p>Hi,</p>
          <p>Your Order <strong>#${order.orderNumber || order._id}</strong> has been cancelled. We have successfully processed your refund of <strong>₹${refundAmount.toFixed(2)}</strong>. Here are the refund details:</p>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
              <td style="padding: 5px 0;"><strong>Order ID:</strong></td>
              <td>${order._id}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Refund Amount:</strong></td>
              <td style="color: #f44336; font-weight: bold;">₹${refundAmount.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Refund Method:</strong></td>
              <td>${order.paymentMethod || 'N/A'}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Original Transaction ID:</strong></td>
              <td>${txId}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Cancellation Reason:</strong></td>
              <td>${order.cancelReason || 'N/A'}</td>
            </tr>
          </table>

          <p>Depending on your bank, the refunded amount will reflect in your account within 5-7 business days.</p>
          
          <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
            If you did not request this cancellation or have any concerns, please contact our support team immediately.
          </p>
        ` : `
          <h2 style="color: #2E7D32; text-align: center;">Refund Confirmation</h2>
          <p>Hi,</p>
          <p>A refund has been successfully processed for your order. Here are the refund transaction details:</p>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
              <td style="padding: 5px 0;"><strong>Order Number:</strong></td>
              <td>${order.orderNumber || order._id}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Refund Amount:</strong></td>
              <td><strong style="color: #2E7D32;">₹${refundAmount.toFixed(2)}</strong></td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Transaction ID:</strong></td>
              <td>${txId}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;"><strong>Refund Date:</strong></td>
              <td>${new Date().toLocaleDateString()}</td>
            </tr>
          </table>

          <p style="font-size: 14px; color: #555;">
            The refunded amount has been sent to your original payment method. Depending on your financial institution, it may take 5 to 7 business days to reflect in your account.
          </p>
          <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
            Thank you for shopping with Unity Threads. If you have any questions, please contact our support team.
          </p>
        `}
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Refund confirmation email sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending refund confirmation email:', error);
  }
};

const sendReturnApprovalEmail = async (toEmail, order, product, refundAmount) => {
  const mailOptions = {
    from: `"Unity Threads" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: `Return Request Approved & Refund Processed - Order #${order.orderNumber || order._id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #4CAF50; text-align: center;">Return Approved & Refund Initiated</h2>
        <p>Hi,</p>
        <p>Your return request for product <strong>${product.name}</strong> from Order <strong>#${order.orderNumber || order._id}</strong> has been approved.</p>
        
        <p>We have successfully processed a refund of <strong>₹${refundAmount.toFixed(2)}</strong> to your original payment method. Here are the details:</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 5px 0;"><strong>Order ID:</strong></td>
            <td>${order._id}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Returned Product:</strong></td>
            <td>${product.name}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Refund Amount:</strong></td>
            <td style="color: #4CAF50; font-weight: bold;">₹${refundAmount.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Refund Method:</strong></td>
            <td>${order.paymentMethod}</td>
          </tr>
        </table>

        <p>The refunded amount should reflect in your account within 5-7 business days.</p>
        
        <p style="font-size: 12px; color: #777; text-align: center; margin-top: 30px;">
          Thank you for shopping with us! If you have any questions, please contact our support team.
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Return approval email sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending return approval email:', error);
  }
};

const sendAccountDeletionOtpEmail = async (toEmail, otp) => {
  const mailOptions = {
    from: `"Unity Threads Support" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: 'Action Required: Confirm Account Deletion - OTP',
    text: `Your OTP for deleting your Unity Threads account is: ${otp}. This OTP is valid for 10 minutes. If you did not request this action, please secure your account immediately.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #80002f; text-align: center;">Account Deletion Request</h2>
        <p>Hello,</p>
        <p>We received a request to permanently delete your <strong>Unity Threads</strong> account.</p>
        <div style="background-color: #ffebee; border: 1px solid #ef5350; border-radius: 6px; padding: 15px; margin: 20px 0; text-align: center;">
          <p style="margin: 0; font-size: 14px; color: #c62828;">Use the following One-Time Password (OTP) to confirm deletion:</p>
          <h1 style="margin: 10px 0; font-size: 32px; letter-spacing: 5px; color: #b71c1c;">${otp}</h1>
          <p style="margin: 0; font-size: 12px; color: #c62828;">This OTP is valid for 10 minutes.</p>
        </div>
        <p style="color: #d32f2f; font-weight: bold;">⚠️ Warning: Deleting your account is permanent and cannot be undone. All your saved profile information, cart items, and wishlist will be permanently erased.</p>
        <p style="font-size: 13px; color: #666;">If you did not request to delete your account, please ignore this email and change your password immediately.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #999; text-align: center;">Unity Threads Team &copy; ${new Date().getFullYear()}</p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Account deletion OTP sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending account deletion OTP email:', error);
    throw new Error('Failed to send account deletion OTP');
  }
};

const sendAdminOrderCancellationEmail = async (adminEmail, order, refundAmount, storeName, reason) => {
  if (!adminEmail) return;
  const grandTotal = order.totalPrice !== undefined ? order.totalPrice : (order.totalAmount || 0);
  const isRefunded = order.paymentStatus === 'Refunded';

  const mailOptions = {
    from: `"Unity Threads Alerts" <${process.env.EMAIL_ADDRESS}>`,
    to: adminEmail,
    subject: `[Store Alert] Order #${order.orderNumber || order._id} Cancelled & ${isRefunded ? 'Refunded' : 'Voided'}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #d32f2f; text-align: center;">Store Alert: Order Cancelled</h2>
        <p>Hello Admin,</p>
        <p>An order containing products from your store (<strong>${storeName || 'Your Store'}</strong>) has been <strong>cancelled</strong>.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 6px 0;"><strong>Order Number:</strong></td>
            <td>${order.orderNumber || order._id}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Cancellation Reason:</strong></td>
            <td>${reason || order.cancelReason || 'Cancelled by customer'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Refund Status:</strong></td>
            <td><strong style="color: ${isRefunded ? '#d32f2f' : '#777'};">${isRefunded ? `₹${refundAmount || grandTotal} Refunded` : 'No Refund Required (Unpaid/COD)'}</strong></td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Revenue Adjustment:</strong></td>
            <td style="color: #d32f2f; font-weight: bold;">-₹${(refundAmount || grandTotal).toFixed(2)} deducted from dashboard revenue</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Customer Email:</strong></td>
            <td>${order.customerEmail || 'Customer'}</td>
          </tr>
        </table>

        <div style="background-color: #fff3cd; border: 1px solid #ffeeba; padding: 12px; border-radius: 6px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 13px; color: #856404;">
            <strong>Inventory & Revenue Notice:</strong> The ordered items have been automatically returned to your available stock, and your store dashboard revenue metrics have been updated accordingly.
          </p>
        </div>

        <p style="font-size: 12px; color: #777; text-align: center; margin-top: 20px;">
          Unity Threads Automated Store Notifications
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Admin order cancellation alert sent to ${adminEmail}`);
  } catch (error) {
    console.error('Error sending admin order cancellation email:', error);
  }
};

const sendSuperAdminOrderCancellationEmail = async (superadminEmail, order, refundAmount, storeNames, reason) => {
  const targetEmail = superadminEmail || process.env.EMAIL_ADDRESS;
  if (!targetEmail) return;
  const grandTotal = order.totalPrice !== undefined ? order.totalPrice : (order.totalAmount || 0);
  const isRefunded = order.paymentStatus === 'Refunded';
  const stores = Array.isArray(storeNames) ? storeNames.join(', ') : (storeNames || 'All Stores');

  const mailOptions = {
    from: `"Unity Threads Platform" <${process.env.EMAIL_ADDRESS}>`,
    to: targetEmail,
    subject: `[Superadmin Alert] Order #${order.orderNumber || order._id} Cancelled & Revenue Deducted`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #b71c1c; text-align: center;">Platform Alert: Order Cancelled</h2>
        <p>Hello Super Administrator,</p>
        <p>Order <strong>#${order.orderNumber || order._id}</strong> has been cancelled. Details of the transaction and revenue adjustment:</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 6px 0;"><strong>Order ID:</strong></td>
            <td>${order._id}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Order Number:</strong></td>
            <td>${order.orderNumber || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Associated Store(s):</strong></td>
            <td>${stores}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Customer:</strong></td>
            <td>${order.customerEmail || 'Customer'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Order Total:</strong></td>
            <td>₹${grandTotal.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Refund Status:</strong></td>
            <td><strong style="color: ${isRefunded ? '#d32f2f' : '#555'};">${isRefunded ? `₹${refundAmount || grandTotal} Refund Processed` : 'Unpaid/Voided'}</strong></td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Cancellation Reason:</strong></td>
            <td>${reason || order.cancelReason || 'Cancelled'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0;"><strong>Platform Revenue Impact:</strong></td>
            <td style="color: #d32f2f; font-weight: bold;">-₹${(refundAmount || grandTotal).toFixed(2)}</td>
          </tr>
        </table>

        <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 12px; border-radius: 6px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 13px; color: #721c24;">
            <strong>System Action Taken:</strong> Stock has been restored, ${isRefunded ? 'customer refund was dispatched, ' : ''}and platform total revenue figures have been decreased.
          </p>
        </div>

        <p style="font-size: 12px; color: #999; text-align: center; margin-top: 20px;">
          Unity Threads Central Governance
        </p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Superadmin cancellation alert sent to ${targetEmail}`);
  } catch (error) {
    console.error('Error sending superadmin cancellation email:', error);
  }
};

const sendPasswordResetEmail = async (toEmail, otp) => {
  const mailOptions = {
    from: `"Unity Threads Support" <${process.env.EMAIL_ADDRESS}>`,
    to: toEmail,
    subject: 'Password Reset Code - Unity Threads',
    text: `Your password reset code is: ${otp}. This code is valid for 10 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 25px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #b8001f; text-align: center;">Reset Your Password</h2>
        <p>Hello,</p>
        <p>We received a request to reset your password for your Unity Threads account. Use the verification code below to set a new password:</p>
        <div style="text-align: center; margin: 25px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #1a1a1a; background: #f4f4f4; padding: 10px 20px; border-radius: 6px; display: inline-block;">${otp}</span>
        </div>
        <p style="font-size: 13px; color: #666;">This code is valid for 10 minutes. If you did not request a password reset, you can safely ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 11px; color: #999; text-align: center;">Unity Threads • Support Team</p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Password reset OTP sent to ${toEmail}`);
  } catch (error) {
    console.error('Error sending password reset email:', error);
  }
};

module.exports = {
  sendOtpEmail,
  sendOrderConfirmationEmail,
  sendOrderCancellationEmail,
  sendReturnRequestEmail,
  sendReturnStatusUpdateEmail,
  sendRefundEmail,
  sendReturnApprovalEmail,
  sendAccountDeletionOtpEmail,
  sendAdminOrderCancellationEmail,
  sendSuperAdminOrderCancellationEmail,
  sendPasswordResetEmail
};

