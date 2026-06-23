const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name:         { type: String, required: true },
  collection:   { type: String, required: true },
  category:     { type: String, enum: ['jewelry', 'watches', 'accessories'], required: true },
  price:        { type: Number, required: true },
  material:     { type: String, default: '' },       
  stones:       [{ type: String }],
  description:  { type: String, required: true },
  images:       [{ type: String }],                  
  stock:        { type: Number, default: 0 },
  isActive:     { type: Boolean, default: true },
  specs:        { type: Object, default: {} },        
  metalOptions: [{ type: String }],
  strapOptions: [{ type: String }],
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
