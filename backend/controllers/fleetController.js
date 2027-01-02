import Employee from '../models/Employee.js';
import {
  Vehicle,
  VehicleRental,
  Driver,
  VehicleAssignment,
  VehicleRequest,
  Trip,
  VehicleExpense,
  FuelChargingLog,
  TrafficPenalty,
  ProjectDelivery,
  ImportPickup,
  VehicleInsurance,
  VehicleMaintenance,
  VehicleInspection,
  VehicleIncident,
  FleetApprovalRequest,
  FleetReminder,
  FleetAuditLog
} from '../models/fleet/index.js';
import {
  isFleetAdmin,
  isDriverUser,
  generateFleetCode,
  getLinkedEmployee,
  getLinkedDriver,
  logFleetAudit,
  createFleetApproval,
  pickFields,
  attachEvidenceCounts
} from './fleetHelpers.js';

const asyncHandler = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: `Duplicate value for ${Object.keys(err.keyPattern || {}).join(', ')}`
      });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid ID format' });
    }
    console.error('Fleet controller error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

// ============================================================
// 0. DASHBOARD & REFERENCE EMPLOYEES
// ============================================================
export const getFleetDashboard = asyncHandler(async (req, res) => {
  const admin = isFleetAdmin(req.user);
  const driverUser = isDriverUser(req.user);
  const driver = driverUser || admin ? await getLinkedDriver(req.user._id) : null;

  if (admin) {
    const [
      totalVehicles,
      availableVehicles,
      inMaintenanceVehicles,
      totalDrivers,
      availableDrivers,
      pendingRequests,
      activeTrips,
      pendingApprovals,
      openIncidents,
      unpaidPenalties,
      upcomingReminders,
      expiringInsurances
    ] = await Promise.all([
      Vehicle.countDocuments(),
      Vehicle.countDocuments({ status: 'available' }),
      Vehicle.countDocuments({ status: 'maintenance' }),
      Driver.countDocuments({ driverstatus: 'active' }),
      Driver.countDocuments({ driverstatus: 'active', availabilitystatus: 'available' }),
      VehicleRequest.countDocuments({ requeststatus: 'pending' }),
      Trip.countDocuments({ tripstatus: { $in: ['scheduled', 'in_progress', 'delayed'] } }),
      FleetApprovalRequest.countDocuments({ approvalstatus: 'pending' }),
      VehicleIncident.countDocuments({ resolutionstatus: { $in: ['open', 'in_progress'] } }),
      TrafficPenalty.countDocuments({ paymentstatus: { $ne: 'paid' } }),
      FleetReminder.countDocuments({ status: { $in: ['pending', 'sent'] } }),
      VehicleInsurance.countDocuments({
        insurancestatus: 'active',
        expiredate: { $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
      })
    ]);

    const recentRequests = await VehicleRequest.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('employee', 'name employeeNumber department')
      .populate('requestedByUser', 'email')
      .populate('assignedvehicle', 'name platnumber code')
      .populate({ path: 'assigneddriver', populate: { path: 'employee', select: 'name' } })
      .lean();

    return res.json({
      success: true,
      roleScope: 'admin',
      data: {
        stats: {
          totalVehicles,
          availableVehicles,
          inMaintenanceVehicles,
          totalDrivers,
          availableDrivers,
          pendingRequests,
          activeTrips,
          pendingApprovals,
          openIncidents,
          unpaidPenalties,
          upcomingReminders,
          expiringInsurances
        },
        recentRequests
      }
    });
  }

  if (driverUser && driver) {
    const [
      assignedVehicles,
      activeTrips,
      completedTrips,
      myExpensesPending,
      myFuelLogs,
      myDeliveries,
      myPickups,
      myPenalties,
      myRequests
    ] = await Promise.all([
      Vehicle.find({ currentdriver: driver._id }).lean(),
      Trip.countDocuments({ driver: driver._id, tripstatus: { $in: ['scheduled', 'in_progress', 'delayed'] } }),
      Trip.countDocuments({ driver: driver._id, tripstatus: 'completed' }),
      VehicleExpense.countDocuments({ driver: driver._id, approvalstatus: 'pending' }),
      FuelChargingLog.countDocuments({ driver: driver._id }),
      ProjectDelivery.countDocuments({ driver: driver._id, deliverystatus: { $in: ['scheduled', 'in_transit'] } }),
      ImportPickup.countDocuments({ driver: driver._id, jobstatus: { $in: ['scheduled', 'in_transit', 'picked_up'] } }),
      TrafficPenalty.countDocuments({ driver: driver._id, paymentstatus: { $ne: 'paid' } }),
      VehicleRequest.countDocuments({ requestedByUser: req.user._id })
    ]);

    const upcomingTrips = await Trip.find({
      driver: driver._id,
      tripstatus: { $in: ['scheduled', 'in_progress', 'delayed'] }
    })
      .sort({ planneddeparturetime: 1 })
      .limit(5)
      .populate('vehicle', 'name platnumber code type')
      .populate('employees', 'name primaryPhone employeeNumber')
      .populate('requestedByUser', 'email')
      .populate('request', 'code traveldate departuretime expectedreturntime')
      .lean();

    return res.json({
      success: true,
      roleScope: 'driver',
      data: {
        driver,
        assignedVehicles,
        stats: {
          activeTrips,
          completedTrips,
          myExpensesPending,
          myFuelLogs,
          myDeliveries,
          myPickups,
          myPenalties,
          myRequests
        },
        upcomingTrips
      }
    });
  }

  // Regular employee scope
  const [totalRequests, pendingRequests, approvedRequests, myTrips] = await Promise.all([
    VehicleRequest.countDocuments({ requestedByUser: req.user._id }),
    VehicleRequest.countDocuments({ requestedByUser: req.user._id, requeststatus: 'pending' }),
    VehicleRequest.countDocuments({
      requestedByUser: req.user._id,
      requeststatus: { $in: ['approved', 'assigned', 'in_progress'] }
    }),
    Trip.countDocuments({ requestedByUser: req.user._id })
  ]);

  const recentRequests = await VehicleRequest.find({ requestedByUser: req.user._id })
    .sort({ createdAt: -1 })
    .limit(5)
    .populate('assignedvehicle', 'name platnumber code')
    .populate({ path: 'assigneddriver', populate: { path: 'employee', select: 'name primaryPhone' } })
    .lean();

  return res.json({
    success: true,
    roleScope: 'employee',
    data: {
      stats: { totalRequests, pendingRequests, approvedRequests, myTrips },
      recentRequests
    }
  });
});

export const getCandidateEmployees = asyncHandler(async (req, res) => {
  const employees = await Employee.find()
    .select('employeeNumber name department jobTitle primaryPhone email user employmentStatus')
    .sort({ 'name.first': 1 })
    .lean();
  return res.json({ success: true, data: employees });
});

// ============================================================
// 1. VEHICLES
// ============================================================
export const listVehicles = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.type) filter.type = req.query.type;
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    if (!driver) return res.json({ success: true, data: [] });
    filter.currentdriver = driver._id;
  }
  const vehicles = await Vehicle.find(filter)
    .populate({ path: 'currentdriver', populate: { path: 'employee', select: 'name primaryPhone employeeNumber' } })
    .populate('currentassignment', 'code assignmenttype startdate enddate')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('Vehicle', vehicles) });
});

export const createVehicle = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(Vehicle, 'VEH'));
  const vehicle = await Vehicle.create({ ...req.body, code, createdBy: req.user._id });
  await logFleetAudit({
    req,
    referencemodel: 'Vehicle',
    referenceid: vehicle._id,
    action: 'create',
    newvalues: vehicle.toObject(),
    description: `Created vehicle ${vehicle.code} (${vehicle.platnumber})`
  });
  return res.status(201).json({ success: true, data: vehicle });
});

export const updateVehicle = asyncHandler(async (req, res) => {
  const prev = await Vehicle.findById(req.params.id).lean();
  if (!prev) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  await logFleetAudit({
    req,
    referencemodel: 'Vehicle',
    referenceid: vehicle._id,
    action: 'update',
    previousvalues: prev,
    newvalues: vehicle.toObject(),
    description: `Updated vehicle ${vehicle.code}`
  });
  return res.json({ success: true, data: vehicle });
});

export const deleteVehicle = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
  if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  await logFleetAudit({
    req,
    referencemodel: 'Vehicle',
    referenceid: vehicle._id,
    action: 'delete',
    previousvalues: vehicle.toObject(),
    description: `Deleted vehicle ${vehicle.code}`
  });
  return res.json({ success: true, message: 'Vehicle deleted' });
});

// ============================================================
// 2. VEHICLE RENTALS (CAO only)
// ============================================================
export const listRentals = asyncHandler(async (req, res) => {
  const data = await VehicleRental.find()
    .populate('vehicle', 'code name platnumber type')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleRental', data) });
});

export const createRental = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(VehicleRental, 'RNT'));
  const rental = await VehicleRental.create({ ...req.body, code, createdBy: req.user._id });
  await logFleetAudit({
    req,
    referencemodel: 'VehicleRental',
    referenceid: rental._id,
    action: 'create',
    newvalues: rental.toObject(),
    description: `Created rental ${rental.code}`
  });
  return res.status(201).json({ success: true, data: rental });
});

export const updateRental = asyncHandler(async (req, res) => {
  const rental = await VehicleRental.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
  return res.json({ success: true, data: rental });
});

export const deleteRental = asyncHandler(async (req, res) => {
  const rental = await VehicleRental.findByIdAndDelete(req.params.id);
  if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
  return res.json({ success: true, message: 'Rental deleted' });
});

// ============================================================
// 3. DRIVERS
// ============================================================
export const listDrivers = asyncHandler(async (req, res) => {
  const data = await Driver.find()
    .populate('employee', 'employeeNumber name primaryPhone email department jobTitle profilePhoto')
    .populate('user', 'email roles accountStatus')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('Driver', data) });
});

export const getMyDriverProfile = asyncHandler(async (req, res) => {
  const driver = await getLinkedDriver(req.user._id);
  if (!driver) return res.status(404).json({ success: false, message: 'No driver profile linked to this account' });
  const populated = await Driver.findById(driver._id)
    .populate('employee', 'employeeNumber name primaryPhone email department jobTitle profilePhoto')
    .lean();
  const assignedVehicles = await Vehicle.find({ currentdriver: driver._id }).lean();
  return res.json({ success: true, data: { ...populated, assignedVehicles } });
});

export const createDriver = asyncHandler(async (req, res) => {
  const emp = await Employee.findById(req.body.employee).lean();
  if (!emp) return res.status(404).json({ success: false, message: 'Employee not found' });

  const dl = req.body.drivinglicense || {};
  const missing = [];
  if (!dl.licenseNumber || !String(dl.licenseNumber).trim()) missing.push('Driving license number');
  if (!dl.licenseType || !String(dl.licenseType).trim()) missing.push('Driving license type');
  if (!dl.expiryDate) missing.push('License expiry date');
  if (req.body.drivingexperienceyears === undefined || req.body.drivingexperienceyears === '' || Number.isNaN(Number(req.body.drivingexperienceyears))) {
    missing.push('Driving experience years');
  }

  if (missing.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Required driver details missing: ${missing.join(', ')}`
    });
  }

  const code = req.body.code || (await generateFleetCode(Driver, 'DRV'));
  const driver = await Driver.create({
    ...req.body,
    code,
    user: req.body.user || emp.user || null,
    createdBy: req.user._id
  });
  await logFleetAudit({
    req,
    referencemodel: 'Driver',
    referenceid: driver._id,
    action: 'create',
    newvalues: driver.toObject(),
    description: `Registered driver ${driver.code} (License: ${dl.licenseNumber})`
  });
  const populated = await Driver.findById(driver._id).populate('employee', 'employeeNumber name primaryPhone email');
  return res.status(201).json({ success: true, data: populated });
});

export const updateDriver = asyncHandler(async (req, res) => {
  const driver = await Driver.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).populate(
    'employee',
    'employeeNumber name primaryPhone email'
  );
  if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });
  await logFleetAudit({
    req,
    referencemodel: 'Driver',
    referenceid: driver._id,
    action: 'update',
    newvalues: driver.toObject(),
    description: `Updated driver ${driver.code}`
  });
  return res.json({ success: true, data: driver });
});

export const deleteDriver = asyncHandler(async (req, res) => {
  const driver = await Driver.findByIdAndDelete(req.params.id);
  if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });
  return res.json({ success: true, message: 'Driver deleted' });
});

// ============================================================
// 4. VEHICLE ASSIGNMENTS
// ============================================================
export const listAssignments = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    if (!driver) return res.json({ success: true, data: [] });
    filter.driver = driver._id;
  }
  const data = await VehicleAssignment.find(filter)
    .populate('vehicle', 'code name platnumber status')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name primaryPhone' } })
    .populate('assignedby', 'email')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleAssignment', data) });
});

export const createAssignment = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(VehicleAssignment, 'ASN'));
  const assignment = await VehicleAssignment.create({
    ...req.body,
    code,
    assignedby: req.user._id,
    approvedby: req.user._id,
    approvalstatus: 'approved',
    assignmentstatus: 'active'
  });

  await Promise.all([
    Vehicle.findByIdAndUpdate(assignment.vehicle, {
      currentdriver: assignment.driver,
      currentassignment: assignment._id,
      status: 'assigned'
    }),
    Driver.findByIdAndUpdate(assignment.driver, { availabilitystatus: 'assigned' })
  ]);

  await logFleetAudit({
    req,
    referencemodel: 'VehicleAssignment',
    referenceid: assignment._id,
    action: 'assign',
    newvalues: assignment.toObject(),
    description: `Assigned vehicle via ${assignment.code}`
  });
  return res.status(201).json({ success: true, data: assignment });
});

export const returnAssignment = asyncHandler(async (req, res) => {
  const assignment = await VehicleAssignment.findById(req.params.id);
  if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });
  assignment.assignmentstatus = 'returned';
  assignment.returnedat = new Date();
  if (req.body.endmileage !== undefined) assignment.endmileage = req.body.endmileage;
  if (req.body.returncondition) assignment.returncondition = req.body.returncondition;
  if (req.body.returnnotes) assignment.returnnotes = req.body.returnnotes;
  if (req.body.returnimages) assignment.returnimages = req.body.returnimages;
  await assignment.save();

  const vehicleUpdate = { currentdriver: null, currentassignment: null, status: 'available' };
  if (req.body.endmileage !== undefined) vehicleUpdate.currentmileage = req.body.endmileage;
  await Promise.all([
    Vehicle.findByIdAndUpdate(assignment.vehicle, vehicleUpdate),
    Driver.findByIdAndUpdate(assignment.driver, { availabilitystatus: 'available' })
  ]);

  await logFleetAudit({
    req,
    referencemodel: 'VehicleAssignment',
    referenceid: assignment._id,
    action: 'return',
    newvalues: assignment.toObject(),
    description: `Returned vehicle assignment ${assignment.code}`
  });
  return res.json({ success: true, data: assignment });
});

// ============================================================
// 5. EMPLOYEE VEHICLE REQUESTS (All employees request, CAO manages)
// ============================================================
export const listRequests = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.requeststatus = req.query.status;
  if (!isFleetAdmin(req.user)) {
    filter.requestedByUser = req.user._id;
  }
  const data = await VehicleRequest.find(filter)
    .populate('employee', 'name employeeNumber department jobTitle primaryPhone')
    .populate('requestedByUser', 'email roles')
    .populate('assignedvehicle', 'code name platnumber type')
    .populate({ path: 'assigneddriver', populate: { path: 'employee', select: 'name primaryPhone' } })
    .populate('trip', 'code tripstatus')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleRequest', data) });
});

export const createRequest = asyncHandler(async (req, res) => {
  const emp = await getLinkedEmployee(req.user._id);
  const code = await generateFleetCode(VehicleRequest, 'VREQ');
  const allowed = pickFields(req.body, [
    'requesttype', 'purpose', 'description', 'startlocation', 'destination',
    'traveldate', 'departuretime', 'expectedreturntime', 'passengercount',
    'additionalpassengers', 'priority', 'attachments', 'specialinstructions', 'notes'
  ]);
  const request = await VehicleRequest.create({
    ...allowed,
    code,
    employee: emp?._id || null,
    requestedByUser: req.user._id,
    department: emp?.department || req.body.department || '',
    position: emp?.jobTitle || req.body.position || '',
    requeststatus: 'pending'
  });

  const approval = await createFleetApproval({
    referencemodel: 'VehicleRequest',
    referenceid: request._id,
    approvaltype: 'vehicle_request',
    requestedby: req.user._id,
    priority: request.priority,
    notes: request.purpose
  });
  request.approvalrequest = approval._id;
  await request.save();

  await logFleetAudit({
    req,
    referencemodel: 'VehicleRequest',
    referenceid: request._id,
    action: 'create',
    newvalues: request.toObject(),
    description: `Submitted vehicle request ${request.code}`
  });
  return res.status(201).json({ success: true, data: request });
});

export const cancelRequest = asyncHandler(async (req, res) => {
  const request = await VehicleRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
  const isOwner = String(request.requestedByUser) === String(req.user._id);
  if (!isOwner && !isFleetAdmin(req.user)) {
    return res.status(403).json({ success: false, message: 'Not authorized to cancel this request' });
  }
  if (!['pending', 'approved'].includes(request.requeststatus)) {
    return res.status(400).json({ success: false, message: 'Cannot cancel request in current status' });
  }
  request.requeststatus = 'cancelled';
  request.cancellationreason = req.body.cancellationreason || 'Cancelled by user';
  await request.save();
  if (request.approvalrequest) {
    await FleetApprovalRequest.findByIdAndUpdate(request.approvalrequest, {
      approvalstatus: 'cancelled',
      cancelledby: req.user._id,
      cancellationreason: request.cancellationreason
    });
  }
  return res.json({ success: true, data: request });
});

const ACTIVE_TRIP_STATUSES = ['scheduled', 'in_progress', 'delayed'];

const checkVehicleDriverAvailability = async (vehicleId, driverId) => {
  if (vehicleId) {
    const vehicle = await Vehicle.findById(vehicleId).select('code name status').lean();
    if (!vehicle) return 'Selected vehicle not found';
    if (['in_trip', 'maintenance', 'inactive', 'retired'].includes(vehicle.status)) {
      return `Vehicle ${vehicle.code} (${vehicle.name}) is currently unavailable (${vehicle.status})`;
    }
    const busyTrip = await Trip.findOne({ vehicle: vehicleId, tripstatus: { $in: ACTIVE_TRIP_STATUSES } }).select('code tripstatus').lean();
    if (busyTrip) {
      return `Vehicle ${vehicle.code} is already on active trip ${busyTrip.code} (${busyTrip.tripstatus}) until completed`;
    }
  }
  if (driverId) {
    const driver = await Driver.findById(driverId).select('code driverstatus availabilitystatus').lean();
    if (!driver) return 'Selected driver not found';
    if (driver.driverstatus !== 'active') {
      return `Driver ${driver.code} is not active (${driver.driverstatus})`;
    }
    if (['unavailable', 'leave'].includes(driver.availabilitystatus)) {
      return `Driver ${driver.code} is currently ${driver.availabilitystatus}`;
    }
    const busyDriverTrip = await Trip.findOne({ driver: driverId, tripstatus: { $in: ACTIVE_TRIP_STATUSES } }).select('code tripstatus').lean();
    if (busyDriverTrip) {
      return `Driver ${driver.code} is already on active trip ${busyDriverTrip.code} (${busyDriverTrip.tripstatus}) until completed`;
    }
  }
  return null;
};

export const decideRequest = asyncHandler(async (req, res) => {
  const request = await VehicleRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

  const { action, rejectionreason, assignedvehicle, assigneddriver, createTrip = true, notes, rideprovider, estimatedfare } = req.body;
  if (action === 'reject') {
    request.requeststatus = 'rejected';
    request.rejectionreason = rejectionreason || 'Rejected by CAO';
    if (notes) request.notes = notes;
    await request.save();
    if (request.approvalrequest) {
      await FleetApprovalRequest.findByIdAndUpdate(request.approvalrequest, {
        approvalstatus: 'rejected',
        finalapprover: req.user._id,
        finalapprovaldate: new Date(),
        finalcomment: request.rejectionreason,
        completedat: new Date()
      });
    }
    return res.json({ success: true, data: request });
  }

  if (action === 'external_ride') {
    request.fulfillmenttype = 'external_ride';
    request.requeststatus = 'ride_approved';
    if (rideprovider !== undefined) request.rideprovider = rideprovider;
    if (estimatedfare !== undefined && estimatedfare !== '') request.estimatedfare = Number(estimatedfare);
    if (notes) request.notes = notes;
    await request.save();
    if (request.approvalrequest) {
      await FleetApprovalRequest.findByIdAndUpdate(request.approvalrequest, {
        approvalstatus: 'approved',
        finalapprover: req.user._id,
        finalapprovaldate: new Date(),
        finalcomment: notes || `Approved external ride (${request.rideprovider || 'Ride'})`,
        completedat: new Date()
      });
    }
    await logFleetAudit({
      req,
      referencemodel: 'VehicleRequest',
      referenceid: request._id,
      action: 'external_ride_approved',
      newvalues: { fulfillmenttype: 'external_ride', rideprovider: request.rideprovider, estimatedfare: request.estimatedfare },
      description: `Approved external ride for request ${request.code}`
    });
    return res.json({ success: true, data: request });
  }

  if (action === 'approve' || action === 'assign') {
    if (action === 'assign' && (assignedvehicle || assigneddriver)) {
      const conflictMsg = await checkVehicleDriverAvailability(assignedvehicle, assigneddriver);
      if (conflictMsg) {
        return res.status(409).json({ success: false, message: conflictMsg });
      }
    }

    if (assignedvehicle) request.assignedvehicle = assignedvehicle;
    if (assigneddriver) request.assigneddriver = assigneddriver;
    request.fulfillmenttype = 'company_fleet';
    request.requeststatus = assignedvehicle && assigneddriver ? 'assigned' : 'approved';
    if (notes) request.notes = notes;

    if (createTrip && request.assignedvehicle && request.assigneddriver && !request.trip) {
      const tripCode = await generateFleetCode(Trip, 'TRP');
      const vehicle = await Vehicle.findById(request.assignedvehicle).lean();
      const trip = await Trip.create({
        code: tripCode,
        request: request._id,
        vehicle: request.assignedvehicle,
        driver: request.assigneddriver,
        employees: [request.employee, ...(request.additionalpassengers || [])].filter(Boolean),
        requestedByUser: request.requestedByUser,
        triptype: 'employee_request',
        purpose: request.purpose,
        startlocation: request.startlocation,
        destination: request.destination,
        planneddeparturetime: request.departuretime || request.traveldate,
        plannedarrivaltime: request.expectedreturntime,
        startmileage: vehicle?.currentmileage || 0,
        startfuellevel: vehicle?.currentfuellevel,
        tripstatus: 'scheduled',
        createdBy: req.user._id
      });
      request.trip = trip._id;
      await Promise.all([
        Vehicle.findByIdAndUpdate(request.assignedvehicle, { status: 'assigned', currentdriver: request.assigneddriver }),
        Driver.findByIdAndUpdate(request.assigneddriver, { availabilitystatus: 'assigned' })
      ]);
    }

    await request.save();
    if (request.approvalrequest) {
      await FleetApprovalRequest.findByIdAndUpdate(request.approvalrequest, {
        approvalstatus: 'approved',
        finalapprover: req.user._id,
        finalapprovaldate: new Date(),
        finalcomment: notes || 'Approved by CAO',
        completedat: new Date()
      });
    }
    await logFleetAudit({
      req,
      referencemodel: 'VehicleRequest',
      referenceid: request._id,
      action: request.requeststatus,
      newvalues: request.toObject(),
      description: `${request.requeststatus.toUpperCase()} request ${request.code}`
    });
    return res.json({ success: true, data: request });
  }

  return res.status(400).json({ success: false, message: 'Invalid action (use approve, assign, external_ride, or reject)' });
});

export const submitRideReceipt = asyncHandler(async (req, res) => {
  const request = await VehicleRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
  const isOwner = String(request.requestedByUser) === String(req.user._id);
  if (!isOwner && !isFleetAdmin(req.user)) {
    return res.status(403).json({ success: false, message: 'Not authorized to submit receipt for this request' });
  }
  if (request.fulfillmenttype !== 'external_ride') {
    return res.status(400).json({ success: false, message: 'This request is not an external ride request' });
  }
  const { actualfare, rideprovider, ridedrivername, ridepaymentmethod, ridepaymentaccount, notes } = req.body;
  if (actualfare === undefined || actualfare === '' || Number.isNaN(Number(actualfare))) {
    return res.status(400).json({ success: false, message: 'Actual fare amount is required' });
  }
  request.actualfare = Number(actualfare);
  if (rideprovider !== undefined) request.rideprovider = rideprovider;
  if (ridedrivername !== undefined) request.ridedrivername = ridedrivername;
  if (ridepaymentmethod !== undefined) request.ridepaymentmethod = ridepaymentmethod;
  if (ridepaymentaccount !== undefined) request.ridepaymentaccount = ridepaymentaccount;
  if (notes !== undefined) request.notes = notes;
  request.requeststatus = 'receipt_submitted';
  await request.save();
  await logFleetAudit({
    req,
    referencemodel: 'VehicleRequest',
    referenceid: request._id,
    action: 'ride_receipt_submitted',
    newvalues: {
      actualfare: request.actualfare,
      rideprovider: request.rideprovider,
      ridedrivername: request.ridedrivername,
      ridepaymentmethod: request.ridepaymentmethod,
      ridepaymentaccount: request.ridepaymentaccount
    },
    description: `Employee submitted ride receipt (${request.actualfare} ETB, driver: ${request.ridedrivername || '-'}) for ${request.code}`
  });
  return res.json({ success: true, data: request });
});

export const manageRidePayment = asyncHandler(async (req, res) => {
  const request = await VehicleRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
  const prev = { actualfare: request.actualfare, paidamount: request.paidamount, paymentstatus: request.paymentstatus };
  const { actualfare, paymentstatus, paidamount, paymentdate, notes } = req.body;
  if (actualfare !== undefined && actualfare !== '') request.actualfare = Number(actualfare);
  if (notes !== undefined) request.notes = notes;
  if (paymentstatus) {
    request.paymentstatus = paymentstatus;
    if (paymentstatus === 'paid') {
      request.paidamount = paidamount !== undefined ? Number(paidamount) : request.actualfare;
      request.paymentdate = paymentdate ? new Date(paymentdate) : new Date();
      request.paidby = req.user._id;
      request.requeststatus = 'completed';
    } else if (paymentstatus === 'partial') {
      request.paidamount = paidamount !== undefined ? Number(paidamount) : request.paidamount;
      if (paymentdate) request.paymentdate = new Date(paymentdate);
      request.paidby = req.user._id;
    } else {
      request.paidamount = 0;
      request.paymentdate = null;
    }
  }
  await request.save();
  await logFleetAudit({
    req,
    referencemodel: 'VehicleRequest',
    referenceid: request._id,
    action: 'ride_payment_update',
    previousvalues: prev,
    newvalues: { actualfare: request.actualfare, paidamount: request.paidamount, paymentstatus: request.paymentstatus },
    description: `CAO updated ride payment for ${request.code} (${request.paymentstatus}, ${request.paidamount}/${request.actualfare})`
  });
  return res.json({ success: true, data: request });
});

// ============================================================
// 6. TRIPS / RIDES
// ============================================================
export const listTrips = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.tripstatus = req.query.status;
  if (!isFleetAdmin(req.user)) {
    const driver = isDriverUser(req.user) ? await getLinkedDriver(req.user._id) : null;
    const emp = await getLinkedEmployee(req.user._id);
    const orClauses = [{ requestedByUser: req.user._id }];
    if (driver) orClauses.push({ driver: driver._id });
    if (emp) orClauses.push({ employees: emp._id });
    filter.$or = orClauses;
  }
  const data = await Trip.find(filter)
    .populate('vehicle', 'code name platnumber type currentmileage currentfuellevel')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name primaryPhone' } })
    .populate('request', 'code purpose traveldate departuretime expectedreturntime')
    .populate('employees', 'name primaryPhone employeeNumber')
    .populate('requestedByUser', 'email')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('Trip', data) });
});

export const createTrip = asyncHandler(async (req, res) => {
  const conflictMsg = await checkVehicleDriverAvailability(req.body.vehicle, req.body.driver);
  if (conflictMsg) {
    return res.status(409).json({ success: false, message: conflictMsg });
  }
  const code = req.body.code || (await generateFleetCode(Trip, 'TRP'));
  const trip = await Trip.create({ ...req.body, code, createdBy: req.user._id });
  await Promise.all([
    Vehicle.findByIdAndUpdate(trip.vehicle, { status: 'assigned', currentdriver: trip.driver }),
    Driver.findByIdAndUpdate(trip.driver, { availabilitystatus: 'assigned' })
  ]);
  await logFleetAudit({
    req,
    referencemodel: 'Trip',
    referenceid: trip._id,
    action: 'create',
    newvalues: trip.toObject(),
    description: `Created trip ${trip.code}`
  });
  return res.status(201).json({ success: true, data: trip });
});

export const updateTripStatus = asyncHandler(async (req, res) => {
  const trip = await Trip.findById(req.params.id);
  if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

  const admin = isFleetAdmin(req.user);
  const driver = await getLinkedDriver(req.user._id);
  const isAssignedDriver = driver && String(trip.driver) === String(driver._id);
  if (!admin && !isAssignedDriver) {
    return res.status(403).json({ success: false, message: 'Only CAO or assigned driver can update this trip' });
  }

  const { tripstatus, startmileage, endmileage, startfuellevel, endfuellevel, departurenotes, completionnotes, delayreason, cancellationreason } = req.body;
  if (tripstatus) trip.tripstatus = tripstatus;
  if (startmileage !== undefined) trip.startmileage = startmileage;
  if (endmileage !== undefined) trip.endmileage = endmileage;
  if (startfuellevel !== undefined) trip.startfuellevel = startfuellevel;
  if (endfuellevel !== undefined) trip.endfuellevel = endfuellevel;
  if (departurenotes !== undefined) trip.departurenotes = departurenotes;
  if (completionnotes !== undefined) trip.completionnotes = completionnotes;
  if (delayreason !== undefined) trip.delayreason = delayreason;
  if (cancellationreason !== undefined) trip.cancellationreason = cancellationreason;

  if (tripstatus === 'in_progress') {
    trip.actualdeparturetime = trip.actualdeparturetime || new Date();
    await Vehicle.findByIdAndUpdate(trip.vehicle, { status: 'in_trip' });
    if (trip.request) await VehicleRequest.findByIdAndUpdate(trip.request, { requeststatus: 'in_progress' });
  }
  if (tripstatus === 'completed') {
    trip.actualarrivaltime = new Date();
    trip.completedby = req.user._id;
    trip.completedat = new Date();
    if (trip.startmileage !== undefined && trip.endmileage !== undefined && trip.endmileage >= trip.startmileage) {
      trip.actualdistance = trip.endmileage - trip.startmileage;
    }
    const vehUpdate = { status: 'available' };
    if (endmileage !== undefined) vehUpdate.currentmileage = endmileage;
    if (endfuellevel !== undefined) vehUpdate.currentfuellevel = endfuellevel;
    await Vehicle.findByIdAndUpdate(trip.vehicle, vehUpdate);
    await Driver.findByIdAndUpdate(trip.driver, { availabilitystatus: 'available' });
    if (trip.request) await VehicleRequest.findByIdAndUpdate(trip.request, { requeststatus: 'completed' });
  }
  if (tripstatus === 'cancelled') {
    await Vehicle.findByIdAndUpdate(trip.vehicle, { status: 'available' });
    await Driver.findByIdAndUpdate(trip.driver, { availabilitystatus: 'available' });
    if (trip.request) await VehicleRequest.findByIdAndUpdate(trip.request, { requeststatus: 'cancelled' });
  }

  await trip.save();
  await logFleetAudit({
    req,
    referencemodel: 'Trip',
    referenceid: trip._id,
    action: `status_${trip.tripstatus}`,
    newvalues: { tripstatus: trip.tripstatus, endmileage: trip.endmileage },
    description: `Trip ${trip.code} moved to ${trip.tripstatus}`
  });
  return res.json({ success: true, data: trip });
});

export const confirmTripPassenger = asyncHandler(async (req, res) => {
  const trip = await Trip.findById(req.params.id);
  if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
  if (!trip.passengerconfirmation.some((id) => String(id) === String(req.user._id))) {
    trip.passengerconfirmation.push(req.user._id);
    await trip.save();
  }
  return res.json({ success: true, data: trip });
});

// ============================================================
// 7. VEHICLE EXPENSES / PARKING
// ============================================================
export const listExpenses = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    const or = [{ submittedby: req.user._id }];
    if (driver) or.push({ driver: driver._id });
    filter.$or = or;
  }
  const data = await VehicleExpense.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .populate('trip', 'code')
    .populate('submittedby', 'email')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleExpense', data) });
});

export const createExpense = asyncHandler(async (req, res) => {
  const driver = await getLinkedDriver(req.user._id);
  const code = await generateFleetCode(VehicleExpense, 'EXP');
  const expense = await VehicleExpense.create({
    ...req.body,
    code,
    driver: req.body.driver || driver?._id || null,
    submittedby: req.user._id,
    approvalstatus: 'pending'
  });
  const approval = await createFleetApproval({
    referencemodel: 'VehicleExpense',
    referenceid: expense._id,
    approvaltype: 'vehicle_expense',
    requestedby: req.user._id,
    notes: `${expense.expensetype}: ${expense.amount} ${expense.currency}`
  });
  expense.approvalrequest = approval._id;
  await expense.save();
  return res.status(201).json({ success: true, data: expense });
});

export const reviewExpense = asyncHandler(async (req, res) => {
  const expense = await VehicleExpense.findById(req.params.id);
  if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });
  const prev = expense.toObject();
  const { approvalstatus, amount, paymentstatus, paidamount, paymentdate, rejectionreason, notes } = req.body;
  if (approvalstatus) expense.approvalstatus = approvalstatus;
  if (amount !== undefined && amount !== '') expense.amount = Number(amount);
  if (rejectionreason !== undefined) expense.rejectionreason = rejectionreason;
  if (notes !== undefined) expense.notes = notes;
  if (paymentstatus) {
    expense.paymentstatus = paymentstatus;
    if (paymentstatus === 'paid') {
      expense.paidamount = paidamount !== undefined ? Number(paidamount) : expense.amount;
      expense.paymentdate = paymentdate ? new Date(paymentdate) : new Date();
      expense.paidby = req.user._id;
    } else if (paymentstatus === 'partial') {
      expense.paidamount = paidamount !== undefined ? Number(paidamount) : expense.paidamount;
      if (paymentdate) expense.paymentdate = new Date(paymentdate);
      expense.paidby = req.user._id;
    } else {
      expense.paidamount = 0;
      expense.paymentdate = null;
    }
  } else if (paidamount !== undefined) {
    expense.paidamount = Number(paidamount);
  }
  await expense.save();
  if (expense.approvalrequest && approvalstatus) {
    await FleetApprovalRequest.findByIdAndUpdate(expense.approvalrequest, {
      approvalstatus,
      finalapprover: req.user._id,
      finalapprovaldate: new Date(),
      completedat: new Date(),
      finalcomment: rejectionreason || notes || ''
    });
  }
  await logFleetAudit({
    req,
    referencemodel: 'VehicleExpense',
    referenceid: expense._id,
    action: 'payment_update',
    previousvalues: { amount: prev.amount, paymentstatus: prev.paymentstatus, paidamount: prev.paidamount },
    newvalues: { amount: expense.amount, paymentstatus: expense.paymentstatus, paidamount: expense.paidamount },
    description: `CAO updated expense ${expense.code} payment (${expense.paymentstatus}, ${expense.paidamount}/${expense.amount})`
  });
  return res.json({ success: true, data: expense });
});

// ============================================================
// 8. FUEL AND ELECTRICAL CHARGING
// ============================================================
export const listFuelLogs = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    const or = [{ submittedby: req.user._id }];
    if (driver) or.push({ driver: driver._id });
    filter.$or = or;
  }
  const data = await FuelChargingLog.find(filter)
    .populate('vehicle', 'code name platnumber fueltype')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .populate('trip', 'code')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('FuelChargingLog', data) });
});

export const createFuelLog = asyncHandler(async (req, res) => {
  const driver = await getLinkedDriver(req.user._id);
  const code = await generateFleetCode(FuelChargingLog, 'FUL');
  const log = await FuelChargingLog.create({
    ...req.body,
    code,
    driver: req.body.driver || driver?._id || null,
    submittedby: req.user._id,
    approvalstatus: 'pending'
  });
  if (req.body.odometerreading) {
    await Vehicle.findByIdAndUpdate(log.vehicle, { currentmileage: req.body.odometerreading });
  }
  const approval = await createFleetApproval({
    referencemodel: 'FuelChargingLog',
    referenceid: log._id,
    approvaltype: 'fuel_charging',
    requestedby: req.user._id,
    notes: `${log.type}: ${log.totalamount} ${log.currency}`
  });
  log.approvalrequest = approval._id;
  await log.save();
  return res.status(201).json({ success: true, data: log });
});

export const reviewFuelLog = asyncHandler(async (req, res) => {
  const log = await FuelChargingLog.findById(req.params.id);
  if (!log) return res.status(404).json({ success: false, message: 'Fuel log not found' });
  const prev = log.toObject();
  const { approvalstatus, totalamount, paymentstatus, paidamount, paymentdate, paymentmethod, ispaid, notes } = req.body;
  if (approvalstatus) log.approvalstatus = approvalstatus;
  if (totalamount !== undefined && totalamount !== '') log.totalamount = Number(totalamount);
  if (paymentmethod !== undefined) log.paymentmethod = paymentmethod;
  if (paymentstatus) {
    log.paymentstatus = paymentstatus;
    if (paymentstatus === 'paid') {
      log.ispaid = true;
      log.paidamount = paidamount !== undefined ? Number(paidamount) : log.totalamount;
      log.paymentdate = paymentdate ? new Date(paymentdate) : new Date();
      log.paidby = req.user._id;
    } else if (paymentstatus === 'partial') {
      log.ispaid = false;
      log.paidamount = paidamount !== undefined ? Number(paidamount) : log.paidamount;
      if (paymentdate) log.paymentdate = new Date(paymentdate);
      log.paidby = req.user._id;
    } else {
      log.ispaid = false;
      log.paidamount = 0;
      log.paymentdate = null;
    }
  } else if (ispaid !== undefined) {
    log.ispaid = ispaid;
    if (ispaid) {
      log.paymentstatus = 'paid';
      log.paidamount = log.totalamount;
      log.paymentdate = new Date();
      log.paidby = req.user._id;
    }
  }
  if (notes !== undefined) log.notes = notes;
  await log.save();
  if (log.approvalrequest && approvalstatus) {
    await FleetApprovalRequest.findByIdAndUpdate(log.approvalrequest, {
      approvalstatus,
      finalapprover: req.user._id,
      finalapprovaldate: new Date(),
      completedat: new Date(),
      finalcomment: notes || ''
    });
  }
  await logFleetAudit({
    req,
    referencemodel: 'FuelChargingLog',
    referenceid: log._id,
    action: 'payment_update',
    previousvalues: { totalamount: prev.totalamount, paymentstatus: prev.paymentstatus, paidamount: prev.paidamount },
    newvalues: { totalamount: log.totalamount, paymentstatus: log.paymentstatus, paidamount: log.paidamount },
    description: `CAO updated fuel/charging ${log.code} payment (${log.paymentstatus}, ${log.paidamount}/${log.totalamount})`
  });
  return res.json({ success: true, data: log });
});

// ============================================================
// 9. TRAFFIC PENALTIES
// ============================================================
export const listPenalties = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    if (!driver) return res.json({ success: true, data: [] });
    filter.driver = driver._id;
  }
  const data = await TrafficPenalty.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .populate('trip', 'code')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('TrafficPenalty', data) });
});

export const createPenalty = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(TrafficPenalty, 'PEN'));
  const penalty = await TrafficPenalty.create({ ...req.body, code, createdBy: req.user._id });
  return res.status(201).json({ success: true, data: penalty });
});

export const updatePenalty = asyncHandler(async (req, res) => {
  const update = { ...req.body };
  if (update.paymentstatus === 'paid') {
    update.paidby = req.user._id;
    update.paymentdate = new Date();
  }
  const penalty = await TrafficPenalty.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!penalty) return res.status(404).json({ success: false, message: 'Penalty not found' });
  return res.json({ success: true, data: penalty });
});

// ============================================================
// 10. PROJECT DELIVERY & INSTALLATION
// ============================================================
export const listDeliveries = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    if (!driver) return res.json({ success: true, data: [] });
    filter.driver = driver._id;
  }
  const data = await ProjectDelivery.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name primaryPhone' } })
    .populate('client', 'name companyName phone')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('ProjectDelivery', data) });
});

export const createDelivery = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(ProjectDelivery, 'DLV'));
  const delivery = await ProjectDelivery.create({ ...req.body, code, createdBy: req.user._id });
  return res.status(201).json({ success: true, data: delivery });
});

export const updateDelivery = asyncHandler(async (req, res) => {
  const delivery = await ProjectDelivery.findById(req.params.id);
  if (!delivery) return res.status(404).json({ success: false, message: 'Delivery not found' });
  const admin = isFleetAdmin(req.user);
  const driver = await getLinkedDriver(req.user._id);
  if (!admin && (!driver || String(delivery.driver) !== String(driver._id))) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  const allowedFields = admin
    ? Object.keys(req.body)
    : ['deliverystatus', 'installationstatus', 'actualdeparturetime', 'actualreturntime', 'actualdistance', 'proofofdelivery', 'customerconfirmation', 'notes'];
  Object.assign(delivery, pickFields(req.body, allowedFields));
  await delivery.save();
  return res.json({ success: true, data: delivery });
});

// ============================================================
// 11. IMPORT ITEM PICKUP & DELIVERY
// ============================================================
export const listImportPickups = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    if (!driver) return res.json({ success: true, data: [] });
    filter.driver = driver._id;
  }
  const data = await ImportPickup.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name primaryPhone' } })
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('ImportPickup', data) });
});

export const createImportPickup = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(ImportPickup, 'IMP'));
  const pickup = await ImportPickup.create({ ...req.body, code, createdBy: req.user._id });
  return res.status(201).json({ success: true, data: pickup });
});

export const updateImportPickup = asyncHandler(async (req, res) => {
  const pickup = await ImportPickup.findById(req.params.id);
  if (!pickup) return res.status(404).json({ success: false, message: 'Import pickup not found' });
  const admin = isFleetAdmin(req.user);
  const driver = await getLinkedDriver(req.user._id);
  if (!admin && (!driver || String(pickup.driver) !== String(driver._id))) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  const allowedFields = admin
    ? Object.keys(req.body)
    : ['jobstatus', 'actualpickuptime', 'actualreturntime', 'handoverrecipient', 'handoverconfirmation', 'handoverevidence', 'distance', 'notes'];
  Object.assign(pickup, pickFields(req.body, allowedFields));
  await pickup.save();
  return res.json({ success: true, data: pickup });
});

// ============================================================
// 12. VEHICLE INSURANCE (CAO only)
// ============================================================
export const listInsurances = asyncHandler(async (req, res) => {
  const data = await VehicleInsurance.find()
    .populate('vehicle', 'code name platnumber')
    .sort({ expiredate: 1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleInsurance', data) });
});

export const createInsurance = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(VehicleInsurance, 'INS'));
  const ins = await VehicleInsurance.create({ ...req.body, code, createdBy: req.user._id });
  return res.status(201).json({ success: true, data: ins });
});

export const updateInsurance = asyncHandler(async (req, res) => {
  const ins = await VehicleInsurance.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!ins) return res.status(404).json({ success: false, message: 'Insurance record not found' });
  return res.json({ success: true, data: ins });
});

export const deleteInsurance = asyncHandler(async (req, res) => {
  const ins = await VehicleInsurance.findByIdAndDelete(req.params.id);
  if (!ins) return res.status(404).json({ success: false, message: 'Insurance record not found' });
  return res.json({ success: true, message: 'Insurance deleted' });
});

// ============================================================
// 13. VEHICLE MAINTENANCE
// ============================================================
export const listMaintenances = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    const or = [{ submittedby: req.user._id }];
    if (driver) or.push({ driver: driver._id });
    filter.$or = or;
  }
  const data = await VehicleMaintenance.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleMaintenance', data) });
});

export const createMaintenance = asyncHandler(async (req, res) => {
  const driver = await getLinkedDriver(req.user._id);
  const code = await generateFleetCode(VehicleMaintenance, 'MNT');
  const maint = await VehicleMaintenance.create({
    ...req.body,
    code,
    driver: req.body.driver || driver?._id || null,
    submittedby: req.user._id,
    approvalstatus: isFleetAdmin(req.user) ? 'approved' : 'pending'
  });
  if (!isFleetAdmin(req.user)) {
    const approval = await createFleetApproval({
      referencemodel: 'VehicleMaintenance',
      referenceid: maint._id,
      approvaltype: 'vehicle_maintenance',
      requestedby: req.user._id,
      notes: `${maint.maintenancetype}: ${maint.reason || maint.description || ''}`
    });
    maint.approvalrequest = approval._id;
    await maint.save();
  }
  return res.status(201).json({ success: true, data: maint });
});

export const updateMaintenance = asyncHandler(async (req, res) => {
  const maint = await VehicleMaintenance.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!maint) return res.status(404).json({ success: false, message: 'Maintenance record not found' });
  if (req.body.maintenancestatus === 'in_progress') {
    await Vehicle.findByIdAndUpdate(maint.vehicle, { status: 'maintenance' });
  } else if (req.body.maintenancestatus === 'completed') {
    await Vehicle.findByIdAndUpdate(maint.vehicle, { status: 'available' });
  }
  return res.json({ success: true, data: maint });
});

// ============================================================
// 14. VEHICLE INSPECTIONS
// ============================================================
export const listInspections = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    const or = [{ reportedby: req.user._id }];
    if (driver) or.push({ driver: driver._id });
    filter.$or = or;
  }
  const data = await VehicleInspection.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .populate('trip', 'code')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleInspection', data) });
});

export const createInspection = asyncHandler(async (req, res) => {
  const driver = await getLinkedDriver(req.user._id);
  const code = await generateFleetCode(VehicleInspection, 'INSP');
  const inspection = await VehicleInspection.create({
    ...req.body,
    code,
    driver: req.body.driver || driver?._id || null,
    reportedby: req.user._id,
    inspectionstatus: 'submitted'
  });
  return res.status(201).json({ success: true, data: inspection });
});

export const reviewInspection = asyncHandler(async (req, res) => {
  const inspection = await VehicleInspection.findByIdAndUpdate(
    req.params.id,
    { ...req.body, reviewedby: req.user._id, inspectionstatus: req.body.inspectionstatus || 'reviewed' },
    { new: true, runValidators: true }
  );
  if (!inspection) return res.status(404).json({ success: false, message: 'Inspection not found' });
  return res.json({ success: true, data: inspection });
});

// ============================================================
// 15. VEHICLE INCIDENTS
// ============================================================
export const listIncidents = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) {
    const driver = await getLinkedDriver(req.user._id);
    const or = [{ reportedby: req.user._id }];
    if (driver) or.push({ driver: driver._id });
    filter.$or = or;
  }
  const data = await VehicleIncident.find(filter)
    .populate('vehicle', 'code name platnumber')
    .populate({ path: 'driver', populate: { path: 'employee', select: 'name' } })
    .populate('trip', 'code')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('VehicleIncident', data) });
});

export const createIncident = asyncHandler(async (req, res) => {
  const driver = await getLinkedDriver(req.user._id);
  const code = await generateFleetCode(VehicleIncident, 'INC');
  const incident = await VehicleIncident.create({
    ...req.body,
    code,
    driver: req.body.driver || driver?._id || null,
    reportedby: req.user._id
  });
  return res.status(201).json({ success: true, data: incident });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await VehicleIncident.findByIdAndUpdate(
    req.params.id,
    { ...req.body, reviewedby: req.user._id },
    { new: true, runValidators: true }
  );
  if (!incident) return res.status(404).json({ success: false, message: 'Incident not found' });
  return res.json({ success: true, data: incident });
});

// ============================================================
// 16. APPROVAL REQUESTS (CAO only)
// ============================================================
export const listApprovals = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.approvalstatus = req.query.status;
  const data = await FleetApprovalRequest.find(filter)
    .populate('requestedby', 'email roles')
    .populate('finalapprover', 'email')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('FleetApprovalRequest', data) });
});

export const processApproval = asyncHandler(async (req, res) => {
  const approval = await FleetApprovalRequest.findById(req.params.id);
  if (!approval) return res.status(404).json({ success: false, message: 'Approval request not found' });
  const { status, comment } = req.body;
  if (!['approved', 'rejected', 'returned', 'cancelled'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid approval status' });
  }
  approval.approvalstatus = status;
  approval.finalapprover = req.user._id;
  approval.finalapprovaldate = new Date();
  approval.finalcomment = comment || '';
  approval.completedat = new Date();
  approval.approvalsteps.push({
    approver: req.user._id,
    role: 'cao',
    status,
    comment: comment || '',
    actiondate: new Date()
  });
  await approval.save();

  // Sync referenced record
  if (approval.referencemodel === 'VehicleRequest') {
    await VehicleRequest.findByIdAndUpdate(approval.referenceid, {
      requeststatus: status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : status === 'cancelled' ? 'cancelled' : 'pending',
      rejectionreason: status === 'rejected' ? comment : undefined
    });
  } else if (approval.referencemodel === 'VehicleExpense') {
    await VehicleExpense.findByIdAndUpdate(approval.referenceid, {
      approvalstatus: status,
      rejectionreason: status === 'rejected' ? comment : undefined
    });
  } else if (approval.referencemodel === 'FuelChargingLog') {
    await FuelChargingLog.findByIdAndUpdate(approval.referenceid, { approvalstatus: status });
  } else if (approval.referencemodel === 'VehicleMaintenance') {
    await VehicleMaintenance.findByIdAndUpdate(approval.referenceid, { approvalstatus: status });
  }

  await logFleetAudit({
    req,
    referencemodel: 'FleetApprovalRequest',
    referenceid: approval._id,
    action: status,
    newvalues: { status, comment },
    description: `${status.toUpperCase()} approval ${approval.code} (${approval.referencemodel})`
  });
  return res.json({ success: true, data: approval });
});

// ============================================================
// 17. REMINDERS
// ============================================================
export const listReminders = asyncHandler(async (req, res) => {
  const filter = {};
  if (!isFleetAdmin(req.user)) filter.assignedto = req.user._id;
  const data = await FleetReminder.find(filter)
    .populate('assignedto', 'email roles')
    .sort({ duedate: 1 })
    .lean();
  return res.json({ success: true, data: await attachEvidenceCounts('FleetReminder', data) });
});

export const createReminder = asyncHandler(async (req, res) => {
  const code = req.body.code || (await generateFleetCode(FleetReminder, 'REM'));
  const reminder = await FleetReminder.create({ ...req.body, code, createdBy: req.user._id });
  return res.status(201).json({ success: true, data: reminder });
});

export const updateReminder = asyncHandler(async (req, res) => {
  const existing = await FleetReminder.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Reminder not found' });
  const admin = isFleetAdmin(req.user);
  const isAssigned = (existing.assignedto || []).some((id) => String(id) === String(req.user._id));
  if (!admin && !isAssigned) {
    return res.status(403).json({ success: false, message: 'Not authorized to update this reminder' });
  }
  const update = admin ? { ...req.body } : pickFields(req.body, ['status', 'notes']);
  if (update.status === 'acknowledged') {
    update.acknowledgedby = req.user._id;
    update.acknowledgedat = new Date();
  }
  if (update.status === 'completed') {
    update.completedby = req.user._id;
    update.completedat = new Date();
  }
  const reminder = await FleetReminder.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  return res.json({ success: true, data: reminder });
});

export const deleteReminder = asyncHandler(async (req, res) => {
  const reminder = await FleetReminder.findByIdAndDelete(req.params.id);
  if (!reminder) return res.status(404).json({ success: false, message: 'Reminder not found' });
  return res.json({ success: true, message: 'Reminder deleted' });
});

// ============================================================
// 18. AUDIT LOGS (CAO only)
// ============================================================
export const listAuditLogs = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.referencemodel) filter.referencemodel = req.query.referencemodel;
  const data = await FleetAuditLog.find(filter)
    .populate('user', 'email roles')
    .populate('employee', 'name employeeNumber')
    .sort({ actiondate: -1 })
    .limit(200)
    .lean();
  return res.json({ success: true, data });
});
