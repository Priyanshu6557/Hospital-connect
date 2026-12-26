import bcrypt from 'bcryptjs';
import { db } from './index.js';
import { getTodayDateString } from '../config.js';

export const DEMO_PASSWORD = 'password123';

export async function seedIfEmpty({ force = false } = {}) {
  const existingUsers = await db.count('users');
  if (existingUsers > 0 && !force) {
    return { seeded: false, reason: 'Database already populated' };
  }

  if (force) {
    await db.clearAll();
  }

  const today = getTodayDateString();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Hospitals & Clinics
  const h1 = await db.create('hospitals', {
    name: 'Arogya Community Hospital',
    nameHi: 'आरोग्य सामुदायिक अस्पताल',
    address: 'Station Road, Civil Lines, Prayagraj',
    addressHi: 'स्टेशन रोड, सिविल लाइंस, प्रयागराज',
    city: 'Prayagraj',
    phone: '0532-2401122',
    ambulancePhone: '108',
    isOpen24x7: true,
    rating: 4.7,
  });

  const h2 = await db.create('hospitals', {
    name: 'Narmada Care Clinic & Diagnostics',
    nameHi: 'नर्मदा केयर क्लिनिक एवं डायग्नोस्टिक्स',
    address: 'Main Market, Near Clock Tower, Katni',
    addressHi: 'मुख्य बाज़ार, घंटाघर के पास, कटनी',
    city: 'Katni',
    phone: '07622-223344',
    ambulancePhone: '108',
    isOpen24x7: false,
    rating: 4.6,
  });

  const h3 = await db.create('hospitals', {
    name: 'Seva District Trauma & Maternity Center',
    nameHi: 'सेवा जिला ट्रॉमा एवं मातृत्व केंद्र',
    address: 'NH-30 Bypass, Rewa',
    addressHi: 'एनएच-30 बाईपास, रीवा',
    city: 'Rewa',
    phone: '07662-254400',
    ambulancePhone: '102',
    isOpen24x7: true,
    rating: 4.8,
  });

  // 2. Users (Patients, Receptionists, Doctors, Admin)
  const adminUser = await db.create('users', {
    name: 'Priyanshu Sonker',
    phone: '9000000001',
    email: 'admin@hospitalconnect.in',
    passwordHash,
    role: 'admin',
    preferredLang: 'en',
    hospitalId: h1._id,
    recordsConsent: true,
  });

  const receptionistUser = await db.create('users', {
    name: 'Sunita Verma',
    phone: '9000000002',
    email: 'reception@hospitalconnect.in',
    passwordHash,
    role: 'receptionist',
    preferredLang: 'hi',
    hospitalId: h1._id,
    recordsConsent: true,
  });

  const docUser1 = await db.create('users', {
    name: 'Dr. Rajesh Sharma',
    phone: '9000000003',
    email: 'dr.rajesh@hospitalconnect.in',
    passwordHash,
    role: 'doctor',
    preferredLang: 'en',
    hospitalId: h1._id,
  });

  const docUser2 = await db.create('users', {
    name: 'Dr. Meera Patel',
    phone: '9000000005',
    email: 'dr.meera@hospitalconnect.in',
    passwordHash,
    role: 'doctor',
    preferredLang: 'hi',
    hospitalId: h1._id,
  });

  const docUser3 = await db.create('users', {
    name: 'Dr. Arvind Tiwari',
    phone: '9000000006',
    email: 'dr.arvind@hospitalconnect.in',
    passwordHash,
    role: 'doctor',
    preferredLang: 'en',
    hospitalId: h2._id,
  });

  const docUser4 = await db.create('users', {
    name: 'Dr. Kavita Singh',
    phone: '9000000007',
    email: 'dr.kavita@hospitalconnect.in',
    passwordHash,
    role: 'doctor',
    preferredLang: 'hi',
    hospitalId: h3._id,
  });

  const docUser5 = await db.create('users', {
    name: 'Dr. Vivek Mishra',
    phone: '9000000008',
    email: 'dr.vivek@hospitalconnect.in',
    passwordHash,
    role: 'doctor',
    preferredLang: 'en',
    hospitalId: h2._id,
  });

  const docUser6 = await db.create('users', {
    name: 'Dr. Anjali Gupta',
    phone: '9000000009',
    email: 'dr.anjali@hospitalconnect.in',
    passwordHash,
    role: 'doctor',
    preferredLang: 'hi',
    hospitalId: h3._id,
  });

  const patient1 = await db.create('users', {
    name: 'Ramesh Kumar',
    phone: '9000000004',
    email: 'ramesh@example.com',
    passwordHash,
    role: 'patient',
    preferredLang: 'hi',
    age: 42,
    gender: 'Male',
    bloodGroup: 'B+',
    recordsConsent: true,
  });

  const patient2 = await db.create('users', {
    name: 'Pooja Yadav',
    phone: '9123456702',
    passwordHash,
    role: 'patient',
    preferredLang: 'hi',
    age: 29,
    gender: 'Female',
    bloodGroup: 'O+',
    recordsConsent: true,
  });

  const patient3 = await db.create('users', {
    name: 'Mohan Lal Gupta',
    phone: '9123456703',
    passwordHash,
    role: 'patient',
    preferredLang: 'hi',
    age: 61,
    gender: 'Male',
    bloodGroup: 'A+',
    recordsConsent: false,
  });

  // 3. Doctors
  const d1 = await db.create('doctors', {
    userId: docUser1._id,
    hospitalId: h1._id,
    name: 'Dr. Rajesh Sharma',
    nameHi: 'डॉ. राजेश शर्मा',
    department: 'General Physician',
    departmentHi: 'सामान्य चिकित्सक',
    qualification: 'MBBS, MD (Internal Medicine)',
    experienceYears: 14,
    consultationFee: 300,
    timing: '09:00 AM – 02:00 PM',
    roomNumber: 'OPD-1',
    avgMinutesPerPatient: 7,
    languages: ['Hindi', 'English'],
    isAvailableToday: true,
  });

  const d2 = await db.create('doctors', {
    userId: docUser2._id,
    hospitalId: h1._id,
    name: 'Dr. Meera Patel',
    nameHi: 'डॉ. मीरा पटेल',
    department: 'Pediatrics',
    departmentHi: 'बाल रोग विशेषज्ञ',
    qualification: 'MBBS, DCH',
    experienceYears: 9,
    consultationFee: 350,
    timing: '10:00 AM – 03:00 PM',
    roomNumber: 'OPD-2',
    avgMinutesPerPatient: 8,
    languages: ['Hindi', 'English'],
    isAvailableToday: true,
  });

  const d3 = await db.create('doctors', {
    userId: docUser3._id,
    hospitalId: h2._id,
    name: 'Dr. Arvind Tiwari',
    nameHi: 'डॉ. अरविंद तिवारी',
    department: 'Cardiology',
    departmentHi: 'हृदय रोग विशेषज्ञ',
    qualification: 'MBBS, MD, DM (Cardiology)',
    experienceYears: 17,
    consultationFee: 600,
    timing: '10:30 AM – 04:00 PM',
    roomNumber: 'Cabin-A',
    avgMinutesPerPatient: 10,
    languages: ['Hindi', 'English'],
    isAvailableToday: true,
  });

  const d4 = await db.create('doctors', {
    userId: docUser4._id,
    hospitalId: h3._id,
    name: 'Dr. Kavita Singh',
    nameHi: 'डॉ. कविता सिंह',
    department: 'Gynecology',
    departmentHi: 'स्त्री एवं प्रसूति रोग',
    qualification: 'MBBS, MS (OBG)',
    experienceYears: 12,
    consultationFee: 450,
    timing: '09:30 AM – 01:30 PM',
    roomNumber: 'OPD-4',
    avgMinutesPerPatient: 9,
    languages: ['Hindi', 'English'],
    isAvailableToday: true,
  });

  const d5 = await db.create('doctors', {
    userId: docUser5._id,
    hospitalId: h2._id,
    name: 'Dr. Vivek Mishra',
    nameHi: 'डॉ. विवेक मिश्रा',
    department: 'Orthopedics',
    departmentHi: 'हड्डी एवं जोड़ रोग',
    qualification: 'MBBS, MS (Ortho)',
    experienceYears: 11,
    consultationFee: 500,
    timing: '04:00 PM – 08:00 PM',
    roomNumber: 'OPD-3',
    avgMinutesPerPatient: 10,
    languages: ['Hindi', 'English'],
    isAvailableToday: true,
  });

  const d6 = await db.create('doctors', {
    userId: docUser6._id,
    hospitalId: h3._id,
    name: 'Dr. Anjali Gupta',
    nameHi: 'डॉ. अंजलि गुप्ता',
    department: 'ENT Specialist',
    departmentHi: 'कान, नाक एवं गला रोग',
    qualification: 'MBBS, MS (ENT)',
    experienceYears: 7,
    consultationFee: 300,
    timing: '11:00 AM – 05:00 PM',
    roomNumber: 'OPD-5',
    avgMinutesPerPatient: 6,
    languages: ['Hindi', 'English'],
    isAvailableToday: false,
  });

  // 4. Live OPD Queues for today
  await db.create('queues', {
    doctorId: d1._id,
    hospitalId: h1._id,
    date: today,
    currentToken: 2,
    lastIssuedToken: 5,
    status: 'active',
    manualNote: 'OPD running smoothly · ओपीडी समय पर चल रही है',
    updatedByName: receptionistUser.name,
  });

  await db.create('queues', {
    doctorId: d2._id,
    hospitalId: h1._id,
    date: today,
    currentToken: 1,
    lastIssuedToken: 3,
    status: 'active',
    manualNote: '',
    updatedByName: receptionistUser.name,
  });

  await db.create('queues', {
    doctorId: d3._id,
    hospitalId: h2._id,
    date: today,
    currentToken: 1,
    lastIssuedToken: 2,
    status: 'active',
    manualNote: 'ECG room available next door',
    updatedByName: 'Reception Desk',
  });

  await db.create('queues', {
    doctorId: d4._id,
    hospitalId: h3._id,
    date: today,
    currentToken: 0,
    lastIssuedToken: 1,
    status: 'active',
    manualNote: '',
    updatedByName: 'System',
  });

  // 5. Appointments for today
  const appt1 = await db.create('appointments', {
    patientId: null,
    patientName: 'Suresh Tiwari',
    patientPhone: '9876500101',
    patientAge: 38,
    doctorId: d1._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 1,
    status: 'completed',
    source: 'walkin',
    reason: 'Seasonal fever and cold',
    bookedByUserId: receptionistUser._id,
    calledAt: new Date(Date.now() - 25 * 60000).toISOString(),
    completedAt: new Date(Date.now() - 14 * 60000).toISOString(),
  });

  await db.create('appointments', {
    patientId: patient2._id,
    patientName: patient2.name,
    patientPhone: patient2.phone,
    patientAge: patient2.age,
    doctorId: d1._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 2,
    status: 'serving',
    source: 'online',
    reason: 'Migraine & weakness',
    bookedByUserId: patient2._id,
    calledAt: new Date(Date.now() - 5 * 60000).toISOString(),
  });

  await db.create('appointments', {
    patientId: patient1._id,
    patientName: patient1.name,
    patientPhone: patient1.phone,
    patientAge: patient1.age,
    doctorId: d1._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 3,
    status: 'waiting',
    source: 'online',
    reason: 'Sugar follow-up & blood pressure check',
    bookedByUserId: patient1._id,
  });

  await db.create('appointments', {
    patientId: patient3._id,
    patientName: patient3.name,
    patientPhone: patient3.phone,
    patientAge: patient3.age,
    doctorId: d1._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 4,
    status: 'waiting',
    source: 'walkin',
    reason: 'Persistent cough (4 days)',
    bookedByUserId: receptionistUser._id,
  });

  await db.create('appointments', {
    patientId: null,
    patientName: 'Rekha Devi',
    patientPhone: '9876500105',
    patientAge: 52,
    doctorId: d1._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 5,
    status: 'waiting',
    source: 'walkin',
    reason: 'Joint pain and fatigue',
    bookedByUserId: receptionistUser._id,
  });

  await db.create('appointments', {
    patientId: null,
    patientName: 'Aarav Mishra',
    patientPhone: '9876500201',
    patientAge: 6,
    doctorId: d2._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 1,
    status: 'serving',
    source: 'online',
    reason: 'Vaccination checkup',
  });

  await db.create('appointments', {
    patientId: null,
    patientName: 'Ananya Shukla',
    patientPhone: '9876500202',
    patientAge: 4,
    doctorId: d2._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 2,
    status: 'waiting',
    source: 'walkin',
    reason: 'Mild ear pain',
  });

  await db.create('appointments', {
    patientId: null,
    patientName: 'Vikas Dubey',
    patientPhone: '9876500203',
    patientAge: 9,
    doctorId: d2._id,
    hospitalId: h1._id,
    date: today,
    tokenNumber: 3,
    status: 'waiting',
    source: 'online',
    reason: 'Fever follow-up',
  });

  await db.create('appointments', {
    patientId: null,
    patientName: 'Harish Pandey',
    patientPhone: '9876500301',
    patientAge: 57,
    doctorId: d3._id,
    hospitalId: h2._id,
    date: today,
    tokenNumber: 1,
    status: 'serving',
    source: 'online',
    reason: 'Routine ECG review',
  });

  await db.create('appointments', {
    patientId: patient1._id,
    patientName: patient1.name,
    patientPhone: patient1.phone,
    patientAge: patient1.age,
    doctorId: d3._id,
    hospitalId: h2._id,
    date: today,
    tokenNumber: 2,
    status: 'waiting',
    source: 'online',
    reason: 'Chest discomfort during morning walk',
  });

  await db.create('appointments', {
    patientId: patient2._id,
    patientName: patient2.name,
    patientPhone: patient2.phone,
    patientAge: patient2.age,
    doctorId: d4._id,
    hospitalId: h3._id,
    date: today,
    tokenNumber: 1,
    status: 'waiting',
    source: 'online',
    reason: 'Routine wellness consultation',
  });

  // 6. E-Prescriptions (Phase 2)
  await db.create('prescriptions', {
    appointmentId: appt1._id,
    patientId: patient1._id,
    patientName: patient1.name,
    doctorId: d1._id,
    doctorName: d1.name,
    hospitalId: h1._id,
    hospitalName: h1.name,
    date: '2026-12-10',
    diagnosis: 'Type 2 Diabetes (controlled) & Mild Hypertension',
    symptoms: 'Occasional dizziness, fatigue after meals',
    medicines: [
      {
        name: 'Metformin 500mg',
        dosage: '1 tablet',
        frequency: 'After breakfast & dinner',
        duration: '30 days',
        notes: 'Do not skip meals',
      },
      {
        name: 'Telmisartan 40mg',
        dosage: '1 tablet',
        frequency: 'Morning (before food)',
        duration: '30 days',
        notes: 'Check BP weekly',
      },
      {
        name: 'Vitamin B12 Supplement',
        dosage: '1 capsule',
        frequency: 'Once daily after lunch',
        duration: '15 days',
        notes: '',
      },
    ],
    advice: 'Walk 30 minutes daily. Reduce salt and refined sugar. Bring fasting blood sugar report on next visit.',
    followUpDate: today,
  });

  // 7. Digital Medical Records (Phase 2)
  await db.create('medicalRecords', {
    patientId: patient1._id,
    title: 'HbA1c & Fasting Blood Sugar Report',
    category: 'lab_report',
    date: '2026-12-08',
    hospitalName: h1.name,
    doctorName: d1.name,
    summary: 'Fasting Glucose: 118 mg/dL · HbA1c: 6.7% (Good improvement from 7.4%).',
    fileRef: 'LAB-2026-1208-RM.pdf',
    uploadedByRole: 'patient',
  });

  await db.create('medicalRecords', {
    patientId: patient1._id,
    title: 'Complete Blood Count (CBC) & Lipid Profile',
    category: 'lab_report',
    date: '2026-11-18',
    hospitalName: h2.name,
    doctorName: d3.name,
    summary: 'Hemoglobin: 13.8 g/dL · Total Cholesterol: 186 mg/dL · LDL: 108 mg/dL.',
    fileRef: 'LAB-2026-1118-CB.pdf',
    uploadedByRole: 'doctor',
  });

  await db.create('medicalRecords', {
    patientId: patient2._id,
    title: 'Routine Hemoglobin & Thyroid Panel',
    category: 'lab_report',
    date: '2026-12-01',
    hospitalName: h3.name,
    doctorName: d4.name,
    summary: 'Hb: 11.4 g/dL · TSH: 2.9 mIU/L (Normal). Mild iron supplementation advised.',
    fileRef: 'LAB-2026-1201-PY.pdf',
    uploadedByRole: 'doctor',
  });

  // 8. Hospital Bed, ICU & Blood Bank Status (Phase 3)
  await db.create('resourceStatuses', {
    hospitalId: h1._id,
    generalBedsTotal: 45,
    generalBedsAvailable: 14,
    icuBedsTotal: 10,
    icuBedsAvailable: 3,
    ventilatorsTotal: 6,
    ventilatorsAvailable: 2,
    oxygenBedsAvailable: 11,
    ambulancesAvailable: 3,
    bloodStock: {
      'A+': 8,
      'A-': 2,
      'B+': 11,
      'B-': 1,
      'O+': 14,
      'O-': 2,
      'AB+': 5,
      'AB-': 1,
    },
    updatedByName: adminUser.name,
  });

  await db.create('resourceStatuses', {
    hospitalId: h2._id,
    generalBedsTotal: 20,
    generalBedsAvailable: 4,
    icuBedsTotal: 6,
    icuBedsAvailable: 0,
    ventilatorsTotal: 4,
    ventilatorsAvailable: 1,
    oxygenBedsAvailable: 3,
    ambulancesAvailable: 1,
    bloodStock: {
      'A+': 3,
      'A-': 0,
      'B+': 5,
      'B-': 1,
      'O+': 4,
      'O-': 1,
      'AB+': 2,
      'AB-': 0,
    },
    updatedByName: 'Clinic Supervisor',
  });

  await db.create('resourceStatuses', {
    hospitalId: h3._id,
    generalBedsTotal: 80,
    generalBedsAvailable: 26,
    icuBedsTotal: 18,
    icuBedsAvailable: 6,
    ventilatorsTotal: 12,
    ventilatorsAvailable: 5,
    oxygenBedsAvailable: 22,
    ambulancesAvailable: 4,
    bloodStock: {
      'A+': 12,
      'A-': 4,
      'B+': 15,
      'B-': 3,
      'O+': 18,
      'O-': 4,
      'AB+': 7,
      'AB-': 2,
    },
    updatedByName: adminUser.name,
  });

  // 9. Sample Emergency Request (Phase 3)
  await db.create('emergencyRequests', {
    requesterId: patient1._id,
    patientName: 'Dinesh Chandra',
    phone: '9839011223',
    type: 'ambulance',
    bloodGroupNeeded: '',
    location: 'Near Subhash Chauraha, Civil Lines',
    notes: 'Senior citizen experiencing shortness of breath',
    hospitalId: h1._id,
    hospitalName: h1.name,
    severity: 'critical',
    status: 'dispatched',
    assignedUnit: 'AMB-UP70-1084',
    etaMinutes: 9,
  });

  // 10. Initial Audit Logs (Section 8: keep a log of who opened a record)
  await db.create('auditLogs', {
    actorId: docUser1._id,
    actorName: docUser1.name,
    actorRole: 'doctor',
    action: 'VIEW_MEDICAL_RECORD',
    targetType: 'medicalRecord',
    targetId: 'seed-lab-01',
    patientId: patient1._id,
    details: 'Opened HbA1c & Fasting Blood Sugar Report during OPD consultation',
  });

  await db.create('auditLogs', {
    actorId: adminUser._id,
    actorName: adminUser.name,
    actorRole: 'admin',
    action: 'UPDATE_RESOURCE_STATUS',
    targetType: 'resourceStatus',
    targetId: h1._id,
    details: 'Verified morning ICU & blood bank counts for Arogya Community Hospital',
  });

  console.log('[Seed] Hospital Connect seed data created successfully.');
  return { seeded: true };
}
