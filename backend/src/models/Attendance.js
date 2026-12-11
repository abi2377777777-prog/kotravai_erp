const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const attendanceSchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    // Normalized YYYY-MM-DD date string for exact day locking
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    fnPresent: { type: Boolean, default: false },
    anPresent: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['present', 'absent', 'half_day'],
      default: 'present',
    },
    workDone: { type: String, default: '', trim: true },
    workDoneTa: { type: String, default: '', trim: true },
    workUnits: { type: Number, min: 0, default: 0 },
    wageEarned: { type: Number, min: 0, default: 0 },
    isLocked: { type: Boolean, default: true },
    lockedAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAccount', default: null },
  },
  { timestamps: true }
);

attendanceSchema.index({ clusterId: 1, employeeId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ clusterId: 1, date: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
