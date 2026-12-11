const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const companySchema = new mongoose.Schema(
  {
    companyCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    address: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    gstNumber: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: '', trim: true },
    logo: { type: String, default: '' },
    preferredLanguage: { type: String, enum: ['en', 'ta'], default: 'en' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

companySchema.methods.comparePassword = async function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

companySchema.statics.hashPassword = async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
};

module.exports = mongoose.model('Company', companySchema);
