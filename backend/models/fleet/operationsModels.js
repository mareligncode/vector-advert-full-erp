import mongoose from 'mongoose';

const vehicleExpenseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    logisticsjob: { type: mongoose.Schema.Types.ObjectId, default: null },
    expensetype: {
      type: String,
      enum: ['parking', 'lunch', 'toll', 'accommodation', 'emergency', 'other'],
      default: 'parking'
    },
    expensedate: { type: Date, required: true, default: Date.now },
    place: { type: String, trim: true },
    reason: { type: String, trim: true },
    description: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'ETB', trim: true },
    isextraexpense: { type: Boolean, default: false },
    receipt: { type: String, trim: true },
    submittedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    approvalstatus: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending' },
    paymentstatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    paidamount: { type: Number, default: 0, min: 0 },
    paymentdate: { type: Date },
    paidby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectionreason: { type: String, trim: true },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'vehicle_expenses' }
);

const fuelChargingLogSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    type: { type: String, enum: ['fuel', 'electrical'], required: true, default: 'fuel' },
    transactiondate: { type: Date, required: true, default: Date.now },
    stationname: { type: String, trim: true },
    placeoffuel: { type: String, trim: true },
    fueltype: { type: String, trim: true },
    totalliter: { type: Number, min: 0 },
    amountperliter: { type: Number, min: 0 },
    energyconsumedkwh: { type: Number, min: 0 },
    amountperkwh: { type: Number, min: 0 },
    previouspercent: { type: Number, min: 0, max: 100 },
    currentpercent: { type: Number, min: 0, max: 100 },
    percentcharged: { type: Number, min: 0, max: 100 },
    totalamount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'ETB', trim: true },
    odometerreading: { type: Number, min: 0 },
    timetaken: { type: Number, min: 0 },
    receipt: { type: String, trim: true },
    paymentmethod: { type: String, trim: true },
    ispaid: { type: Boolean, default: false },
    paymentstatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    paidamount: { type: Number, default: 0, min: 0 },
    paymentdate: { type: Date },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    approvalstatus: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending' },
    submittedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    paidby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'fuel_charging_logs' }
);

const trafficPenaltySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    date: { type: Date, required: true, default: Date.now },
    place: { type: String, trim: true },
    penaltytype: { type: String, required: true, trim: true },
    reason: { type: String, trim: true },
    description: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'ETB', trim: true },
    evidence: [{ type: String, trim: true }],
    receipt: { type: String, trim: true },
    whowillpay: {
      type: String,
      enum: ['company', 'driver', 'shared', 'under_investigation'],
      default: 'under_investigation'
    },
    responsibilitypercentage: { type: Number, min: 0, max: 100, default: 0 },
    investigationstatus: {
      type: String,
      enum: ['open', 'in_review', 'resolved', 'closed'],
      default: 'open'
    },
    investigationnotes: { type: String, trim: true },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    isapproved: { type: Boolean, default: false },
    paymentstatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    paidamount: { type: Number, default: 0, min: 0 },
    paymentdate: { type: Date },
    paidby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'traffic_penalties' }
);

const projectDeliverySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    project: { type: mongoose.Schema.Types.ObjectId, default: null },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    assignedemployees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    jobtype: { type: String, enum: ['delivery', 'installation', 'both'], default: 'delivery' },
    purpose: { type: String, trim: true },
    startplace: { type: String, trim: true },
    destinationplace: { type: String, trim: true },
    date: { type: Date, required: true, default: Date.now },
    departuretime: { type: Date },
    expectedreturntime: { type: Date },
    actualdeparturetime: { type: Date },
    actualreturntime: { type: Date },
    estimateddistance: { type: Number, min: 0 },
    actualdistance: { type: Number, min: 0 },
    estimatedtime: { type: Number, min: 0 },
    materials: [
      {
        name: { type: String, trim: true },
        quantity: { type: Number, min: 0 },
        unit: { type: String, trim: true },
        notes: { type: String, trim: true }
      }
    ],
    deliverystatus: {
      type: String,
      enum: ['scheduled', 'in_transit', 'delivered', 'failed', 'cancelled'],
      default: 'scheduled'
    },
    installationrequired: { type: Boolean, default: false },
    installationstatus: {
      type: String,
      enum: ['not_required', 'pending', 'in_progress', 'completed', 'issues'],
      default: 'not_required'
    },
    proofofdelivery: [{ type: String, trim: true }],
    recipientname: { type: String, trim: true },
    recipientphone: { type: String, trim: true },
    customerconfirmation: { type: Boolean, default: false },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'project_deliveries' }
);

const importPickupSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    type: { type: String, enum: ['airport', 'train_station', 'other'], default: 'airport' },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    fromplace: { type: String, trim: true },
    destinationplace: { type: String, trim: true },
    transportreference: { type: String, trim: true },
    scheduledarrivaltime: { type: Date },
    scheduledpickuptime: { type: Date },
    actualpickuptime: { type: Date },
    plannedreturntime: { type: Date },
    actualreturntime: { type: Date },
    passengername: { type: String, trim: true },
    passengerphone: { type: String, trim: true },
    items: [
      {
        name: { type: String, trim: true },
        quantity: { type: Number, min: 0 },
        unit: { type: String, trim: true },
        weight: { type: Number, min: 0 },
        notes: { type: String, trim: true }
      }
    ],
    handoverrecipient: { type: String, trim: true },
    handoverconfirmation: { type: Boolean, default: false },
    handoverevidence: [{ type: String, trim: true }],
    distance: { type: Number, min: 0 },
    jobstatus: {
      type: String,
      enum: ['scheduled', 'in_transit', 'picked_up', 'delivered', 'cancelled'],
      default: 'scheduled'
    },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'import_pickups' }
);

export const VehicleExpense = mongoose.model('VehicleExpense', vehicleExpenseSchema);
export const FuelChargingLog = mongoose.model('FuelChargingLog', fuelChargingLogSchema);
export const TrafficPenalty = mongoose.model('TrafficPenalty', trafficPenaltySchema);
export const ProjectDelivery = mongoose.model('ProjectDelivery', projectDeliverySchema);
export const ImportPickup = mongoose.model('ImportPickup', importPickupSchema);
