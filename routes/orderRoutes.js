const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/orderController');
const { protect, storekeeper } = require('../middleware/authMiddleware');

router.post('/',                protect, ctrl.createOrder);
router.get('/myorders',         protect, ctrl.getMyOrders);
router.get('/admin/analytics',  protect, storekeeper, ctrl.getAnalytics);
router.get('/admin/all',        protect, storekeeper, ctrl.getAllOrders);
router.put('/admin/:id/status', protect, storekeeper, ctrl.updateOrderStatus);
router.post('/payhere/hash',    protect, ctrl.generatePayhereHash);  
router.post('/payhere/notify',  ctrl.payhereNotify);                 
router.get('/:id',              protect, ctrl.getOrderById);
router.put('/:id/cancel',       protect, ctrl.cancelOrder);
router.put('/:id/return',       protect, ctrl.requestReturn);

module.exports = router;