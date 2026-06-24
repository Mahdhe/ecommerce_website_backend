const Order   = require('../models/Order');
const Product = require('../models/Product');
const crypto  = require('crypto');

/* ── helpers ──────────────────────────────────────────────────────────── */
// Decrement stock for each ordered item (best-effort, don't fail the order)
const decrementStock = async (orderItems) => {
  await Promise.all(orderItems.map(item =>
    Product.findByIdAndUpdate(
      item.product,
      { $inc: { stock: -item.qty } },
      { new: true }
    ).catch(() => null)
  ));
};

// Restore stock (when order cancelled before delivery)
const restoreStock = async (orderItems) => {
  await Promise.all(orderItems.map(item =>
    Product.findByIdAndUpdate(
      item.product,
      { $inc: { stock: item.qty } },
      { new: true }
    ).catch(() => null)
  ));
};

/* ── POST /api/orders ─────────────────────────────────────────────────── */
exports.createOrder = async (req, res) => {
  const { orderItems, shippingAddress, paymentMethod } = req.body;
  if (!orderItems?.length) return res.status(400).json({ message: 'No order items' });

  const subtotal     = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  
const shippingPrice = subtotal > 100000 ? 0 : 5000;
  const order = await Order.create({
    user: req.user._id,
    orderItems,
    shippingAddress,
    paymentMethod: paymentMethod || 'Cash on Delivery',
    subtotal,
    shippingPrice,
    totalPrice: subtotal + shippingPrice,
  });

  // Decrement stock immediately on order creation
  await decrementStock(orderItems);

  res.status(201).json(order);
};

/* ── GET /api/orders/myorders ─────────────────────────────────────────── */
exports.getMyOrders = async (req, res) => {
  const orders = await Order.find({ user: req.user._id })
    .populate('orderItems.product', 'name images')
    .sort({ createdAt: -1 });
  res.json(orders);
};

/* ── GET /api/orders/:id ──────────────────────────────────────────────── */
exports.getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) return res.status(404).json({ message: 'Order not found' });
  const isOwner = order.user._id.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'storekeeper')
    return res.status(403).json({ message: 'Not authorized' });
  res.json(order);
};

/* ── PUT /api/orders/:id/cancel ───────────────────────────────────────── */
exports.cancelOrder = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.user.toString() !== req.user._id.toString())
    return res.status(403).json({ message: 'Not authorized' });
  if (!['pending', 'confirmed'].includes(order.orderStatus))
    return res.status(400).json({ message: 'Cannot cancel at this stage' });

  order.orderStatus = 'cancelled';
  order.cancelReason = req.body.reason || '';
  await order.save();

  // Restore stock when cancelled
  await restoreStock(order.orderItems);

  res.json(order);
};

/* ── PUT /api/orders/:id/return ───────────────────────────────────────── */
exports.requestReturn = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.orderStatus !== 'delivered')
    return res.status(400).json({ message: 'Only delivered orders can be returned' });
  order.orderStatus = 'return_requested';
  order.returnReason = req.body.reason || '';
  await order.save();
  res.json(order);
};

/* ── GET /api/orders/admin/all ────────────────────────────────────────── */
exports.getAllOrders = async (req, res) => {
  const orders = await Order.find({})
    .populate('user', 'name email phone')
    .sort({ createdAt: -1 });
  res.json(orders);
};

/* ── PUT /api/orders/admin/:id/status ────────────────────────────────── */
exports.updateOrderStatus = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  const prevStatus = order.orderStatus;
  order.orderStatus = req.body.status;

  // Mark as paid when delivered (for COD orders)
  if (req.body.status === 'delivered') {
    order.deliveredAt = new Date();
    if (!order.isPaid) {
      order.isPaid  = true;
      order.paidAt  = new Date();
      order.paymentResult = {
        orderId:   order._id.toString(),
        status:    'paid',
        paymentId: 'COD',
        paidAt:    new Date(),
      };
    }
  }

  // Restore stock if storekeeper cancels
  if (req.body.status === 'cancelled' && prevStatus !== 'cancelled') {
    await restoreStock(order.orderItems);
  }

  await order.save();
  res.json(order);
};

/* ── GET /api/orders/admin/analytics ─────────────────────────────────── */
exports.getAnalytics = async (req, res) => {
  const Product = require('../models/Product');

  const [
    totalOrders,
    pendingOrders,
    deliveredRevResult,
    totalProducts,
    recentOrders,
    monthlyRevenue,
    statusBreakdown,
  ] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ orderStatus: 'pending' }),
    // Revenue = sum of totalPrice for DELIVERED orders (COD paid on delivery)
    Order.aggregate([
      { $match: { orderStatus: 'delivered' } },
      { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
    ]),
    Product.countDocuments({ isActive: true }),
    Order.find({}).populate('user', 'name').sort({ createdAt: -1 }).limit(5),
    // Monthly revenue — last 6 months, delivered orders
    Order.aggregate([
      {
        $match: {
          orderStatus: 'delivered',
          createdAt: { $gte: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id:     { month: { $month: '$createdAt' }, year: { $year: '$createdAt' } },
          revenue: { $sum: '$totalPrice' },
          count:   { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Order.aggregate([
      { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
    ]),
  ]);

  const deliveredCount   = deliveredRevResult[0]?.count || 0;
  const totalRevenue     = deliveredRevResult[0]?.total || 0;

  res.json({
    totalOrders,
    pendingOrders,
    deliveredCount,
    totalRevenue,
    totalProducts,
    recentOrders,
    monthlyRevenue,
    statusBreakdown,
  });
};

/* ── POST /api/orders/payhere/hash ───────────────────────────────────────
   Generates the MD5 hash PayHere requires to authorise every payment.
   Must be done server-side so the merchant secret is never exposed.

   Formula (PayHere docs):
     hash = MD5(
       merchant_id +
       order_id +
       amount (2 decimal places) +
       currency +
       MD5(merchant_secret).toUpperCase()
     ).toUpperCase()
─────────────────────────────────────────────────────────────────────── */
exports.generatePayhereHash = async (req, res) => {
  const { order_id, amount, currency = 'LKR' } = req.body;

  if (!order_id || !amount)
    return res.status(400).json({ message: 'order_id and amount are required' });

  const merchant_id = process.env.PAYHERE_MERCHANT_ID;
  const secret      = process.env.PAYHERE_SECRET;

  if (!merchant_id || !secret)
    return res.status(500).json({ message: 'PayHere credentials not configured on server' });

  // ── FORCE 2 DECIMAL PLACES REGARDLESS OF FRONTEND INPUT VALUE ──
  const formattedAmount = Number(amount).toFixed(2);

  const hashedSecret = crypto
    .createHash('md5')
    .update(secret)
    .digest('hex')
    .toUpperCase();

  // ── USE formattedAmount INSTEAD OF amount HERE ──
  const rawString = merchant_id + order_id + formattedAmount + currency + hashedSecret;
  
  const hash = crypto
    .createHash('md5')
    .update(rawString)
    .digest('hex')
    .toUpperCase();

  res.json({ hash, merchant_id });
};

/* ── POST /api/orders/payhere/notify ─────────────────────────────────── */
exports.payhereNotify = async (req, res) => {
  const {
    merchant_id, order_id, payhere_amount,
    payhere_currency, status_code, md5sig, payment_id,
  } = req.body;

  const secret = process.env.PAYHERE_SECRET;
  if (secret) {
    const localMd5 = crypto
      .createHash('md5')
      .update(
        merchant_id + order_id + payhere_amount + payhere_currency + status_code +
        crypto.createHash('md5').update(secret).digest('hex').toUpperCase()
      )
      .digest('hex')
      .toUpperCase();
    if (localMd5 !== md5sig) return res.status(400).send('Invalid signature');
  }

  if (status_code === '2') {
    const order = await Order.findById(order_id);
    if (order) {
      order.isPaid        = true;
      order.paidAt        = new Date();
      order.orderStatus   = 'confirmed';
      order.paymentResult = {
        orderId:   order_id,
        status:    'paid',
        paymentId: payment_id,
        paidAt:    new Date(),
      };
      await order.save();
    }
  }
  res.send('OK');
};
