const express = require('express');
const router = express.Router();
const Package = require('../models/Package');
const { verifyAdmin } = require('../middleware/auth');
const { sanitizeStr, isValidImageUrl } = require('../utils/validation');

// GET /api/packages - Public: Get all tour packages
router.get('/', async (req, res) => {
  try {
    const pkgs = await Package.find({}).sort({ createdAt: -1 });
    return res.json(pkgs);
  } catch (error) {
    console.error('Error fetching packages:', error);
    return res.status(500).json({ message: 'Error fetching packages' });
  }
});

// POST /api/packages - Admin Protected: Add new tour package
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const { title, category, originalPrice, discountPercent, duration, tag, tagIcon, image, description } = req.body;

    if (!title || originalPrice === undefined) {
      return res.status(400).json({ message: 'Package title and original price are required.' });
    }

    const safeImage = image && isValidImageUrl(image) ? image.trim() : '/assets/images/img-13.jpg';
    const orig = Math.max(0, Number(originalPrice) || 0);
    const discount = Math.min(90, Math.max(0, Number(discountPercent) || 0));
    const finalPrice = discount > 0 ? Math.round(orig * (1 - discount / 100)) : orig;

    const newPkg = new Package({
      id: `pkg-${Date.now()}`,
      category: sanitizeStr(category, 50) || 'offbeat',
      title: sanitizeStr(title, 150),
      description: sanitizeStr(description, 1000) || '',
      originalPrice: orig,
      discountPercent: discount,
      numericPrice: finalPrice,
      price: `₹${finalPrice.toLocaleString('en-IN')}`,
      duration: sanitizeStr(duration, 80) || '3 Days / 2 Nights',
      tag: sanitizeStr(tag, 50) || 'Featured',
      tagIcon: sanitizeStr(tagIcon, 50) || 'fas fa-star',
      image: safeImage
    });

    await newPkg.save();
    return res.status(201).json(newPkg);
  } catch (error) {
    console.error('Failed to create package:', error);
    return res.status(400).json({ message: 'Failed to create package' });
  }
});

// PUT /api/packages/:id - Admin Protected: Update existing package
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    const pkg = await Package.findOne({ id: req.params.id });
    if (!pkg) {
      return res.status(404).json({ message: 'Package not found' });
    }

    const { title, category, originalPrice, discountPercent, duration, tag, tagIcon, image, description } = req.body;

    if (title !== undefined) pkg.title = sanitizeStr(title, 150);
    if (category !== undefined) pkg.category = sanitizeStr(category, 50);
    if (originalPrice !== undefined) pkg.originalPrice = Math.max(0, Number(originalPrice) || 0);
    if (discountPercent !== undefined) pkg.discountPercent = Math.min(90, Math.max(0, Number(discountPercent) || 0));
    if (duration !== undefined) pkg.duration = sanitizeStr(duration, 80);
    if (tag !== undefined) pkg.tag = sanitizeStr(tag, 50);
    if (tagIcon !== undefined) pkg.tagIcon = sanitizeStr(tagIcon, 50);
    if (image !== undefined) {
      if (!isValidImageUrl(image)) {
        return res.status(400).json({ message: 'Invalid image URL format.' });
      }
      pkg.image = image.trim();
    }
    if (description !== undefined) pkg.description = sanitizeStr(description, 1000);

    const orig = pkg.originalPrice;
    const discount = pkg.discountPercent || 0;
    const finalPrice = discount > 0 ? Math.round(orig * (1 - discount / 100)) : orig;
    pkg.numericPrice = finalPrice;
    pkg.price = `₹${finalPrice.toLocaleString('en-IN')}`;

    await pkg.save();
    return res.json(pkg);
  } catch (error) {
    console.error('Failed to update package:', error);
    return res.status(400).json({ message: 'Failed to update package' });
  }
});

// DELETE /api/packages/:id - Admin Protected: Delete package
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const result = await Package.deleteOne({ id: req.params.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Package not found' });
    }
    return res.json({ success: true, message: 'Package deleted successfully' });
  } catch (error) {
    console.error('Failed to delete package:', error);
    return res.status(500).json({ message: 'Failed to delete package' });
  }
});

module.exports = router;
