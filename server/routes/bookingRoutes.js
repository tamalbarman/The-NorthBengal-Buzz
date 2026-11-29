const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const { verifyAdmin } = require('../middleware/auth');
const { sanitizeStr, isValidStatus } = require('../utils/validation');

// GET /api/bookings - Admin Protected: List all booking inquiries
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find({}).sort({ createdAt: -1 });
    return res.json(bookings);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return res.status(500).json({ message: 'Error fetching bookings' });
  }
});

// POST /api/bookings - Public: Create a new booking inquiry
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, address, destination, packageTitle, guests, arrival, leaving, estimatedTotal, hpField } = req.body;

    if (hpField && String(hpField).trim().length > 0) {
      return res.status(400).json({ message: 'Submission rejected.' });
    }

    const cleanName = sanitizeStr(name, 120);
    const cleanEmail = sanitizeStr(email, 150);
    const cleanPhone = sanitizeStr(phone, 30);
    const cleanDestination = sanitizeStr(destination, 120);

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanDestination) {
      return res.status(400).json({ message: 'Name, email, phone, and destination are required.' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    const digitsOnly = cleanPhone.replace(/[^0-9]/g, '');
    if (digitsOnly.length < 10) {
      return res.status(400).json({ message: 'Please provide a valid 10-digit phone number.' });
    }

    if (arrival && leaving && new Date(leaving) < new Date(arrival)) {
      return res.status(400).json({ message: 'Departure date cannot be before arrival date.' });
    }

    const numGuests = Math.min(50, Math.max(1, parseInt(guests, 10) || 1));

    const booking = new Booking({
      id: `bk-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: sanitizeStr(address, 250),
      destination: cleanDestination,
      packageTitle: sanitizeStr(packageTitle, 150) || cleanDestination,
      guests: numGuests,
      arrival: sanitizeStr(arrival, 30),
      leaving: sanitizeStr(leaving, 30),
      estimatedTotal: Math.max(0, Number(estimatedTotal) || 0),
      status: 'pending'
    });

    await booking.save();
    return res.status(201).json({
      success: true,
      message: 'Booking inquiry saved successfully!',
      booking
    });
  } catch (error) {
    console.error('Failed to create booking:', error);
    return res.status(400).json({ message: 'Failed to submit booking inquiry' });
  }
});

// PUT /api/bookings/:id/status - Admin Protected: Update booking status
router.put('/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!isValidStatus(status, ['pending', 'confirmed', 'cancelled'])) {
      return res.status(400).json({ message: 'Invalid booking status.' });
    }

    const booking = await Booking.findOne({ id: req.params.id });
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    booking.status = status;
    await booking.save();
    return res.json(booking);
  } catch (error) {
    console.error('Failed to update booking status:', error);
    return res.status(400).json({ message: 'Failed to update booking status' });
  }
});

// DELETE /api/bookings/:id - Admin Protected: Delete booking
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const result = await Booking.deleteOne({ id: req.params.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    return res.json({ success: true, message: 'Booking deleted successfully' });
  } catch (error) {
    console.error('Failed to delete booking:', error);
    return res.status(500).json({ message: 'Failed to delete booking' });
  }
});

module.exports = router;
