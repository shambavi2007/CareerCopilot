const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const { getAll, getOne, update, remove, getSummary } = require('../controllers/opportunity.controller');

router.use(protect); // all opportunity routes require auth

// /stats/summary must come before /:id to avoid "stats" matching as an id param
router.get('/stats/summary', getSummary);

router.get('/', getAll);
router.get('/:id', getOne);
router.patch('/:id', update);
router.delete('/:id', remove);

module.exports = router;
