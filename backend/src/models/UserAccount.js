const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { CLUSTER_IDS } = require('../config/clusters');

const userAccountSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['cluster_user', 'super_admin'],
      default: 'cluster_user',
      index: true,
    },
    clusterId: {
      type: String,
      enum: [...CLUSTER_IDS, null],
      default: null,
      index: true,
      validate: {
        validator(val) {
          if (this.role === 'cluster_user') {
            return CLUSTER_IDS.includes(val);
          }
          return true;
        },
        message: 'clusterId is required for cluster_user accounts',
      },
    },
    unitName: { type: String, required: true, trim: true },
    unitNameTa: { type: String, default: '', trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    preferredLanguage: { type: String, enum: ['en', 'ta'], default: 'en' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userAccountSchema.methods.comparePassword = async function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userAccountSchema.statics.hashPassword = async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
};

module.exports = mongoose.model('UserAccount', userAccountSchema);
