import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, default: '', trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['patient', 'receptionist', 'doctor', 'admin'],
      default: 'patient',
      required: true,
    },
    preferredLang: { type: String, enum: ['en', 'hi'], default: 'en' },
    age: { type: Number, default: null },
    gender: { type: String, default: '' },
    bloodGroup: { type: String, default: '' },
    hospitalId: { type: String, default: null },
    recordsConsent: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const hospitalSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    nameHi: { type: String, default: '' },
    address: { type: String, required: true, trim: true },
    addressHi: { type: String, default: '' },
    city: { type: String, default: '' },
    phone: { type: String, default: '' },
    ambulancePhone: { type: String, default: '108' },
    isOpen24x7: { type: Boolean, default: true },
    rating: { type: Number, default: 4.5 },
  },
  { timestamps: true }
);

const doctorSchema = new Schema(
  {
    userId: { type: String, required: true },
    hospitalId: { type: String, required: true },
    name: { type: String, required: true },
    nameHi: { type: String, default: '' },
    department: { type: String, required: true },
    departmentHi: { type: String, default: '' },
    qualification: { type: String, default: 'MBBS, MD' },
    experienceYears: { type: Number, default: 5 },
    consultationFee: { type: Number, default: 300 },
    timing: { type: String, required: true },
    roomNumber: { type: String, default: 'OPD-1' },
    avgMinutesPerPatient: { type: Number, default: 8 },
    languages: { type: [String], default: ['English', 'Hindi'] },
    isAvailableToday: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const appointmentSchema = new Schema(
  {
    patientId: { type: String, default: null },
    patientName: { type: String, required: true },
    patientPhone: { type: String, default: '' },
    patientAge: { type: Number, default: null },
    doctorId: { type: String, required: true },
    hospitalId: { type: String, required: true },
    date: { type: String, required: true },
    tokenNumber: { type: Number, required: true },
    status: {
      type: String,
      enum: ['waiting', 'serving', 'completed', 'skipped', 'cancelled'],
      default: 'waiting',
    },
    source: { type: String, enum: ['online', 'walkin'], default: 'online' },
    reason: { type: String, default: '' },
    bookedByUserId: { type: String, default: null },
    calledAt: { type: String, default: null },
    completedAt: { type: String, default: null },
  },
  { timestamps: true }
);

const queueSchema = new Schema(
  {
    doctorId: { type: String, required: true },
    hospitalId: { type: String, required: true },
    date: { type: String, required: true },
    currentToken: { type: Number, default: 0 },
    lastIssuedToken: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'paused', 'closed'], default: 'active' },
    manualNote: { type: String, default: '' },
    updatedByName: { type: String, default: 'System' },
  },
  { timestamps: true }
);

const prescriptionSchema = new Schema(
  {
    appointmentId: { type: String, default: null },
    patientId: { type: String, required: true },
    patientName: { type: String, required: true },
    doctorId: { type: String, required: true },
    doctorName: { type: String, required: true },
    hospitalId: { type: String, required: true },
    hospitalName: { type: String, required: true },
    date: { type: String, required: true },
    diagnosis: { type: String, required: true },
    symptoms: { type: String, default: '' },
    medicines: [
      {
        name: String,
        dosage: String,
        frequency: String,
        duration: String,
        notes: String,
      },
    ],
    advice: { type: String, default: '' },
    followUpDate: { type: String, default: '' },
  },
  { timestamps: true }
);

const medicalRecordSchema = new Schema(
  {
    patientId: { type: String, required: true },
    title: { type: String, required: true },
    category: {
      type: String,
      enum: ['lab_report', 'prescription', 'scan', 'discharge', 'vitals', 'other'],
      default: 'lab_report',
    },
    date: { type: String, required: true },
    hospitalName: { type: String, default: '' },
    doctorName: { type: String, default: '' },
    summary: { type: String, default: '' },
    fileRef: { type: String, default: '' },
    uploadedByRole: { type: String, default: 'patient' },
  },
  { timestamps: true }
);

const resourceStatusSchema = new Schema(
  {
    hospitalId: { type: String, required: true, unique: true },
    generalBedsTotal: { type: Number, default: 40 },
    generalBedsAvailable: { type: Number, default: 12 },
    icuBedsTotal: { type: Number, default: 10 },
    icuBedsAvailable: { type: Number, default: 3 },
    ventilatorsTotal: { type: Number, default: 6 },
    ventilatorsAvailable: { type: Number, default: 2 },
    oxygenBedsAvailable: { type: Number, default: 8 },
    ambulancesAvailable: { type: Number, default: 2 },
    bloodStock: {
      'A+': { type: Number, default: 6 },
      'A-': { type: Number, default: 2 },
      'B+': { type: Number, default: 8 },
      'B-': { type: Number, default: 1 },
      'O+': { type: Number, default: 10 },
      'O-': { type: Number, default: 2 },
      'AB+': { type: Number, default: 4 },
      'AB-': { type: Number, default: 1 },
    },
    updatedByName: { type: String, default: 'Admin' },
  },
  { timestamps: true }
);

const emergencyRequestSchema = new Schema(
  {
    requesterId: { type: String, default: null },
    patientName: { type: String, required: true },
    phone: { type: String, required: true },
    type: {
      type: String,
      enum: ['ambulance', 'icu_bed', 'blood_urgent', 'trauma'],
      default: 'ambulance',
    },
    bloodGroupNeeded: { type: String, default: '' },
    location: { type: String, required: true },
    notes: { type: String, default: '' },
    hospitalId: { type: String, default: null },
    hospitalName: { type: String, default: '' },
    severity: { type: String, enum: ['critical', 'urgent', 'moderate'], default: 'urgent' },
    status: {
      type: String,
      enum: ['requested', 'dispatched', 'arrived', 'resolved'],
      default: 'requested',
    },
    assignedUnit: { type: String, default: '' },
    etaMinutes: { type: Number, default: null },
  },
  { timestamps: true }
);

const auditLogSchema = new Schema(
  {
    actorId: { type: String, default: null },
    actorName: { type: String, default: 'Anonymous' },
    actorRole: { type: String, default: 'guest' },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, default: '' },
    patientId: { type: String, default: null },
    details: { type: String, default: '' },
  },
  { timestamps: true }
);

export const MongooseModels = {
  users: mongoose.models.User || mongoose.model('User', userSchema),
  hospitals: mongoose.models.Hospital || mongoose.model('Hospital', hospitalSchema),
  doctors: mongoose.models.Doctor || mongoose.model('Doctor', doctorSchema),
  appointments: mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema),
  queues: mongoose.models.Queue || mongoose.model('Queue', queueSchema),
  prescriptions: mongoose.models.Prescription || mongoose.model('Prescription', prescriptionSchema),
  medicalRecords: mongoose.models.MedicalRecord || mongoose.model('MedicalRecord', medicalRecordSchema),
  resourceStatuses:
    mongoose.models.ResourceStatus || mongoose.model('ResourceStatus', resourceStatusSchema),
  emergencyRequests:
    mongoose.models.EmergencyRequest || mongoose.model('EmergencyRequest', emergencyRequestSchema),
  auditLogs: mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema),
};
