const Product = require('../models/Product');
const path    = require('path');
const fs      = require('fs');

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const buildImageUrl = (filename) => {
  const base = process.env.SERVER_URL || 'http://localhost:5000';
  return `${base}/uploads/${filename}`;
};


const deleteLocalFile = (url) => {
  try {
    const filename = url.split('/uploads/').pop();
    if (!filename) return;
    const filepath = path.join(uploadsDir, filename);
    if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
  } catch (_) {}
};


exports.getProducts = async (req, res) => {
  const { category, material, stone, collection, minPrice, maxPrice, sort } = req.query;
  const filter = { isActive: true };

  if (category)   filter.category   = category;
  if (material)   filter.material   = material;
  if (collection) filter.collection = collection;
  if (stone)      filter.stones     = { $in: [stone] };
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  let sortOption = {};
  if (sort === 'price-asc')  sortOption = { price:  1 };
  if (sort === 'price-desc') sortOption = { price: -1 };
  if (sort === 'newest')     sortOption = { createdAt: -1 };

  const products = await Product.find(filter).sort(sortOption);
  res.json(products);
};

exports.getAllProductsAdmin = async (req, res) => {
  const products = await Product.find({}).sort({ createdAt: -1 });
  res.json(products);
};


exports.getProductById = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
};


exports.createProduct = async (req, res) => {
  const {
    name, collection, category, price, material,
    stones, description, stock, specs, metalOptions, strapOptions,
  } = req.body;


  const imageUrls = (req.files || [])
    .slice(0, 3)
    .map(f => buildImageUrl(f.filename));

  const product = await Product.create({
    name,
    collection,
    category,
    price:        Number(price),
    material:     material || '',
    stones:       parseFormArray(stones),  
    description,
    stock:        Number(stock) || 0,
    images:       imageUrls,
    specs:        parseJSON(specs, {}),
    metalOptions: parseFormArray(metalOptions),
    strapOptions: parseFormArray(strapOptions),
  });

  res.status(201).json(product);
};


exports.updateProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });


  const scalarFields = [
    'name', 'collection', 'category', 'price', 'material',
    'description', 'stock', 'isActive',
  ];
  scalarFields.forEach(f => {
    if (req.body[f] !== undefined) product[f] = req.body[f];
  });


  if (req.body.stones !== undefined)       product.stones       = parseFormArray(req.body.stones);
  if (req.body.metalOptions !== undefined) product.metalOptions = parseFormArray(req.body.metalOptions);
  if (req.body.strapOptions !== undefined) product.strapOptions = parseFormArray(req.body.strapOptions);
  if (req.body.specs        !== undefined) product.specs        = parseJSON(req.body.specs, product.specs);

 
  let keptUrls = [];
  if (req.body.keepImages) {
    keptUrls = Array.isArray(req.body.keepImages)
      ? req.body.keepImages
      : [req.body.keepImages];
  }


  const removedUrls = (product.images || []).filter(u => !keptUrls.includes(u));
  removedUrls.forEach(deleteLocalFile);

  const newUrls = (req.files || []).map(f => buildImageUrl(f.filename));
  
  product.images = [...keptUrls, ...newUrls].slice(0, 3);

  const updated = await product.save();
  res.json(updated);
};


exports.deleteProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });


  (product.images || []).forEach(deleteLocalFile);

  await product.deleteOne();
  res.json({ message: 'Product removed' });
};


function parseFormArray(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.filter(Boolean);


  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try { return JSON.parse(value).filter(Boolean); } catch (_) {}
  }


  return [value].filter(Boolean);
}


function parseJSON(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch (_) { return fallback; }
}