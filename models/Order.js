const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product:       { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name:          { type: String, required: true },
  image:         { type: String },
  price:         { type: Number, required: true },
  qty:           { type: Number, required: true },
  selectedMetal: { type: String },
  selectedStrap: { type: String },
});

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  orderItems: [orderItemSchema],
  shippingAddress: {
    fullName: { type: String, required: true },
    address:  { type: String, required: true },
    city:     { type: String, required: true },
    country:  { type: String, required: true },
    phone:    { type: String, required: true },
  },
  paymentMethod: { type: String, default: 'PayHere' },
  paymentResult: {
    orderId:    { type: String },
    status:     { type: String },
    paymentId:  { type: String },
    paidAt:     { type: Date },
  },
  subtotal:      { type: Number, required: true },
  shippingPrice: { type: Number, default: 0 },
  totalPrice:    { type: Number, required: true },
  isPaid:        { type: Boolean, default: false },
  paidAt:        { type: Date },
  orderStatus: {
    type: String,
    enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'return_requested', 'returned'],
    default: 'pending',
  },
  deliveredAt:    { type: Date },
  cancelReason:   { type: String },
  returnReason:   { type: String },
  notes:          { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);