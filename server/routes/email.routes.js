const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const { getAll, getOpportunityFeed, getOne } = require('../controllers/email.controller');

router.use(protect);

// /opportunities must be before /:id to avoid "opportunities" being treated as an id
router.get('/opportunities', getOpportunityFeed);
router.get('/', getAll);
router.get('/:id', getOne);

module.exports = router;
