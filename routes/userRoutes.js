const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/userController');
const { protect, storekeeper } = require('../middleware/authMiddleware');

router.put('/profile',   protect, ctrl.updateProfile);
router.get('/admin/all', protect, storekeeper, ctrl.getAllUsers);

module.exports = router;