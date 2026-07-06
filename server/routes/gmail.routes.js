const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const { connect, callback, status, sync, disconnect, reset } = require('../controllers/gmail.controller');

router.get('/connect', protect, connect);
router.get('/callback', callback);          // no JWT — userId comes from OAuth state param
router.get('/status', protect, status);
router.post('/sync', protect, sync);
router.delete('/reset', protect, reset);
router.delete('/disconnect', protect, disconnect);

module.exports = router;
