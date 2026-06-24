const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const ctrl     = require('../controllers/productController');
const { protect, storekeeper } = require('../middleware/authMiddleware');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename:    (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, 
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

// IMPORTANT: /admin/all MUST be declared before /:id
router.get('/admin/all', protect, storekeeper, ctrl.getAllProductsAdmin);

router.get('/',    ctrl.getProducts);
router.get('/:id', ctrl.getProductById);

router.post('/',    protect, storekeeper, upload.array('images', 3), ctrl.createProduct);
router.put('/:id',  protect, storekeeper, upload.array('images', 3), ctrl.updateProduct);
router.delete('/:id', protect, storekeeper, ctrl.deleteProduct);

module.exports = router;
