const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const employeeSchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    employeeCode: { type: String, required: true, trim: true },
    photo: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 14, max: 100 },
    dob: { type: Date, required: true },
    gender: { type: String, enum: ['female', 'male', 'other'], required: true },
    address: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    dailyWage: { type: Number, required: true, min: 0, default: 400 },
    pieceRateBonus: { type: Number, min: 0, default: 0 },
    skillRole: { type: String, default: 'Artisan', trim: true },
    designation: { type: String, default: 'Artisan', trim: true },
    designationTa: { type: String, default: 'கைவினைஞர்', trim: true },
    joiningDate: { type: Date, default: Date.now },
    clusterNameEn: { type: String, default: '' },
    clusterNameTa: { type: String, default: '' },
    translationStatus: { type: String, enum: ['completed', 'pending'], default: 'completed' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

employeeSchema.index({ clusterId: 1, employeeCode: 1 }, { unique: true });

module.exports = mongoose.model('Employee', employeeSchema);
