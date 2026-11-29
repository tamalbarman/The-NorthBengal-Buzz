const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const { verifyAdmin } = require('../middleware/auth');
const { sanitizeStr, isValidStatus } = require('../utils/validation');

// GET /api/reviews - Public: Get approved guest reviews
router.get('/', async (req, res) => {
  try {
    const reviews = await Review.find({ status: 'approved' }).sort({ createdAt: -1 });
    return res.json(reviews);
  } catch (error) {
    console.error('Error fetching reviews:', error);
    return res.status(500).json({ message: 'Error fetching reviews' });
  }
});

// GET /api/reviews/all - Admin Protected: Get all reviews (pending & approved)
router.get('/all', verifyAdmin, async (req, res) => {
  try {
    const reviews = await Review.find({}).sort({ createdAt: -1 });
    return res.json(reviews);
  } catch (error) {
    console.error('Error fetching all reviews:', error);
    return res.status(500).json({ message: 'Error fetching all reviews' });
  }
});

// POST /api/reviews - Public: Submit new guest review (Pending moderation)
router.post('/', async (req, res) => {
  try {
    const { name, location, rating, comment, packageName, hpField } = req.body;
    if (hpField && String(hpField).trim().length > 0) {
      return res.status(400).json({ message: 'Submission rejected.' });
    }
    const cleanName = sanitizeStr(name, 100);
    const cleanComment = sanitizeStr(comment, 1000);

    if (!cleanName || !cleanComment) {
      return res.status(400).json({ message: 'Name and comment are required fields.' });
    }

    const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));

    const newRev = new Review({
      id: `rev-${Date.now()}`,
      name: cleanName,
      location: sanitizeStr(location, 100) || 'Visitor',
      rating: numericRating,
      comment: cleanComment,
      date: new Date().toISOString().split('T')[0],
      status: 'pending',
      packageName: sanitizeStr(packageName, 120) || 'General Tour'
    });

    await newRev.save();
    return res.status(201).json({
      success: true,
      message: 'Review submitted successfully! Pending admin approval.',
      review: newRev
    });
  } catch (error) {
    console.error('Failed to submit review:', error);
    return res.status(400).json({ message: 'Failed to submit review' });
  }
});

// PUT /api/reviews/:id/status - Admin Protected: Approve or update review status
router.put('/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!isValidStatus(status, ['pending', 'approved'])) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const rev = await Review.findOne({ id: req.params.id });
    if (!rev) {
      return res.status(404).json({ message: 'Review not found' });
    }

    rev.status = status;
    await rev.save();
    return res.json(rev);
  } catch (error) {
    console.error('Failed to update review status:', error);
    return res.status(400).json({ message: 'Failed to update review status' });
  }
});

// DELETE /api/reviews/:id - Admin Protected: Reject / delete review
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const result = await Review.deleteOne({ id: req.params.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Review not found' });
    }
    return res.json({ success: true, message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Failed to delete review:', error);
    return res.status(500).json({ message: 'Failed to delete review' });
  }
});

module.exports = router;
