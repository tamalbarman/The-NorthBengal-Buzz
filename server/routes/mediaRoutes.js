const express = require('express');
const router = express.Router();
const VisitorMedia = require('../models/VisitorMedia');
const { verifyAdmin } = require('../middleware/auth');
const { sanitizeStr, isValidImageUrl, isValidStatus } = require('../utils/validation');

// GET /api/media - Public: Get approved visitor photo gallery entries
router.get('/', async (req, res) => {
  try {
    const media = await VisitorMedia.find({ status: 'approved' }).sort({ createdAt: -1 });
    return res.json(media);
  } catch (error) {
    console.error('Error fetching visitor gallery:', error);
    return res.status(500).json({ message: 'Error fetching visitor gallery' });
  }
});

// GET /api/media/all - Admin Protected: Get all visitor photo gallery entries (pending & approved)
router.get('/all', verifyAdmin, async (req, res) => {
  try {
    const media = await VisitorMedia.find({}).sort({ createdAt: -1 });
    return res.json(media);
  } catch (error) {
    console.error('Error fetching visitor media entries:', error);
    return res.status(500).json({ message: 'Error fetching visitor media entries' });
  }
});

// POST /api/media - Public: Submit visitor photos (STRICT MAX 3 PHOTOS LIMIT ENFORCED)
router.post('/', async (req, res) => {
  try {
    const { authorName, location, caption, photos, hpField } = req.body;

    if (hpField && String(hpField).trim().length > 0) {
      return res.status(400).json({ message: 'Submission rejected.' });
    }

    if (!photos || !Array.isArray(photos) || photos.length === 0) {
      return res.status(400).json({ message: 'Please select at least 1 photo to upload.' });
    }

    if (photos.length > 3) {
      return res.status(400).json({
        success: false,
        message: 'Upload storage limit exceeded! You can upload a maximum of 3 photos per submission.'
      });
    }

    const validatedPhotos = [];
    for (const photo of photos) {
      if (!isValidImageUrl(photo)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid image format. Only PNG, JPEG, WEBP, GIF images or HTTPS URLs are allowed.'
        });
      }
      // Cap individual image payload (~2.5MB base64)
      if (photo.length > 3 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          message: 'One or more images exceed the maximum allowed size.'
        });
      }
      validatedPhotos.push(photo.trim());
    }

    const newMedia = new VisitorMedia({
      id: `vmed-${Date.now()}`,
      authorName: sanitizeStr(authorName, 100) || 'Anonymous Traveler',
      location: sanitizeStr(location, 100) || 'North Bengal Explorer',
      caption: sanitizeStr(caption, 300) || '',
      photos: validatedPhotos,
      uploadDate: new Date().toISOString().split('T')[0],
      status: 'pending'
    });

    await newMedia.save();
    return res.status(201).json({
      success: true,
      message: 'Visitor photos uploaded successfully! Pending admin approval.',
      media: newMedia
    });
  } catch (error) {
    console.error('Failed to upload visitor media:', error);
    return res.status(400).json({ message: 'Failed to upload visitor media' });
  }
});

// PUT /api/media/:id/status - Admin Protected: Approve or update visitor media entry status
router.put('/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!isValidStatus(status, ['pending', 'approved'])) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const item = await VisitorMedia.findOne({ id: req.params.id });
    if (!item) {
      return res.status(404).json({ message: 'Visitor media entry not found' });
    }

    item.status = status;
    await item.save();
    return res.json(item);
  } catch (error) {
    console.error('Failed to update media status:', error);
    return res.status(400).json({ message: 'Failed to update media status' });
  }
});

// DELETE /api/media/:id - Admin Protected: Delete visitor media entry
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const result = await VisitorMedia.deleteOne({ id: req.params.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Visitor media entry not found' });
    }
    return res.json({ success: true, message: 'Visitor media deleted successfully' });
  } catch (error) {
    console.error('Failed to delete visitor media:', error);
    return res.status(500).json({ message: 'Failed to delete visitor media' });
  }
});

module.exports = router;
