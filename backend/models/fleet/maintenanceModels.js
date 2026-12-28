import mongoose from 'mongoose';

const vehicleInsuranceSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    insurancecompany: { type: String, required: true, trim: true },
    policynumber: { type: String, required: true, trim: true },
    insurancetype: { type: String, enum: ['comprehensive', 'third_party', 'other'], default: 'comprehensive' },
    registrationdate: { type: Date },
    effectivedate: { type: Date, required: true },
    expiredate: { type: Date, required: true },
    premiumamount: { type: Number, required: true, min: 0 },
    amountpaid: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'ETB', trim: true },
    paymentstatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    policydocument: { type: String, trim: true },
    insurancestatus: { type: String, enum: ['active', 'expired', 'cancelled', 'pending'], default: 'active' },
    claims: [
      {
        claimNumber: { type: String, trim: true },
        date: { type: Date },
        amount: { type: Number, min: 0 },
        status: { type: String, enum: ['submitted', 'in_review', 'approved', 'rejected', 'paid'], default: 'submitted' },
        description: { type: String, trim: true },
        documents: [{ type: String, trim: true }]
      }
    ],
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'vehicle_insurances' }
);

const vehicleMaintenanceSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    maintenancetype: {
      type: String,
      trim: true,
      required: true,
      default: 'general'
    },
    othermaintenancetype: { type: String, trim: true },
    maintenancecategory: {
      type: String,
      enum: ['scheduled', 'emergency', 'preventive', 'corrective'],
      default: 'corrective'
    },
    reason: { type: String, trim: true },
    description: { type: String, trim: true },
    serviceprovider: { type: String, trim: true },
    serviceprovidercontact: { type: String, trim: true },
    startdate: { type: Date, default: Date.now },
    completiondate: { type: Date },
    odometerreading: { type: Number, min: 0 },
    replacedparts: [
      {
        name: { type: String, trim: true },
        quantity: { type: Number, min: 0 },
        unitCost: { type: Number, min: 0 },
        totalCost: { type: Number, min: 0 }
      }
    ],
    laborcost: { type: Number, default: 0, min: 0 },
    totalamount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'ETB', trim: true },
    beforeimages: [{ type: String, trim: true }],
    afterimages: [{ type: String, trim: true }],
    receipt: { type: String, trim: true },
    nextservicedate: { type: Date },
    nextservicemileage: { type: Number, min: 0 },
    maintenancestatus: {
      type: String,
      enum: ['requested', 'scheduled', 'in_progress', 'completed', 'cancelled'],
      default: 'requested'
    },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    approvalstatus: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending' },
    paymentstatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    paidamount: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true },
    submittedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'vehicle_maintenances' }
);

const vehicleInspectionSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    inspectiontype: {
      type: String,
      enum: ['pre_trip', 'post_trip', 'routine', 'return'],
      default: 'pre_trip'
    },
    inspectiondate: { type: Date, default: Date.now },
    odometerreading: { type: Number, min: 0 },
    fuellevel: { type: Number, min: 0, max: 100 },
    batterylevel: { type: Number, min: 0, max: 100 },
    checklist: [
      {
        item: { type: String, trim: true },
        status: { type: String, enum: ['ok', 'issue', 'na'], default: 'ok' },
        notes: { type: String, trim: true }
      }
    ],
    overallcondition: { type: String, enum: ['good', 'fair', 'poor', 'critical'], default: 'good' },
    defectfound: { type: Boolean, default: false },
    defectdescription: { type: String, trim: true },
    reportedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    inspectionstatus: { type: String, enum: ['submitted', 'reviewed', 'action_required', 'closed'], default: 'submitted' },
    maintenancerequired: { type: Boolean, default: false },
    maintenance: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleMaintenance', default: null },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'vehicle_inspections' }
);

const vehicleIncidentSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    incidenttype: { type: String, enum: ['accident', 'damage', 'theft', 'other'], required: true, default: 'damage' },
    incidentdate: { type: Date, required: true, default: Date.now },
    incidentplace: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    thirdpartyinvolved: { type: Boolean, default: false },
    thirdpartyinformation: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      vehiclePlate: { type: String, trim: true },
      insuranceInfo: { type: String, trim: true },
      notes: { type: String, trim: true }
    },
    injuriesreported: { type: Boolean, default: false },
    policereportnumber: { type: String, trim: true },
    policereportdocument: { type: String, trim: true },
    evidence: [{ type: String, trim: true }],
    estimateddamagecost: { type: Number, default: 0, min: 0 },
    actualdamagecost: { type: Number, default: 0, min: 0 },
    investigationstatus: { type: String, enum: ['reported', 'investigating', 'resolved', 'closed'], default: 'reported' },
    responsibilitytype: { type: String, enum: ['company', 'driver', 'third_party', 'shared', 'unknown'], default: 'unknown' },
    insurance: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleInsurance', default: null },
    maintenance: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleMaintenance', default: null },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    resolutionstatus: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    resolutionnotes: { type: String, trim: true },
    reportedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'vehicle_incidents' }
);

export const VehicleInsurance = mongoose.model('VehicleInsurance', vehicleInsuranceSchema);
export const VehicleMaintenance = mongoose.model('VehicleMaintenance', vehicleMaintenanceSchema);
export const VehicleInspection = mongoose.model('VehicleInspection', vehicleInspectionSchema);
export const VehicleIncident = mongoose.model('VehicleIncident', vehicleIncidentSchema);
