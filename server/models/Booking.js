const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, default: '' },
    destination: { type: String, required: true },
    packageTitle: { type: String, default: '' },
    guests: { type: Number, required: true, min: 1, max: 50 },
    arrival: { type: String, default: '' },
    leaving: { type: String, default: '' },
    estimatedTotal: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
