const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth.middleware');
const {
  sendTestNotification,
  sendOpportunityNotification,
} = require('../controllers/notification.controller');

// POST /api/notifications/whatsapp/test — public, no JWT needed
router.post('/whatsapp/test', sendTestNotification);

// POST /api/notifications/whatsapp/opportunity — requires JWT
router.post('/whatsapp/opportunity', protect, sendOpportunityNotification);

module.exports = router;
