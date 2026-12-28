import express from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { FLEET_ADMIN_ROLES, FLEET_DRIVER_ROLES } from '../constants/roles.js';
import {
  getFleetDashboard,
  getCandidateEmployees,
  listVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  listRentals,
  createRental,
  updateRental,
  deleteRental,
  listDrivers,
  getMyDriverProfile,
  createDriver,
  updateDriver,
  deleteDriver,
  listAssignments,
  createAssignment,
  returnAssignment,
  listRequests,
  createRequest,
  cancelRequest,
  decideRequest,
  submitRideReceipt,
  manageRidePayment,
  listTrips,
  createTrip,
  updateTripStatus,
  confirmTripPassenger,
  listExpenses,
  createExpense,
  reviewExpense,
  listFuelLogs,
  createFuelLog,
  reviewFuelLog,
  listPenalties,
  createPenalty,
  updatePenalty,
  listDeliveries,
  createDelivery,
  updateDelivery,
  listImportPickups,
  createImportPickup,
  updateImportPickup,
  listInsurances,
  createInsurance,
  updateInsurance,
  deleteInsurance,
  listMaintenances,
  createMaintenance,
  updateMaintenance,
  listInspections,
  createInspection,
  reviewInspection,
  listIncidents,
  createIncident,
  updateIncident,
  listApprovals,
  processApproval,
  listReminders,
  createReminder,
  updateReminder,
  deleteReminder,
  listAuditLogs
} from '../controllers/fleetController.js';

const router = express.Router();
router.use(protect);

// Shared dashboard (role-scoped: CAO/CEO, Driver, Employee)
router.get('/dashboard', getFleetDashboard);
router.get('/employees', authorizeRoles(FLEET_ADMIN_ROLES), getCandidateEmployees);

// 1. Vehicles
router.get('/vehicles', authorizeRoles(FLEET_DRIVER_ROLES), listVehicles);
router.post('/vehicles', authorizeRoles(FLEET_ADMIN_ROLES), createVehicle);
router.put('/vehicles/:id', authorizeRoles(FLEET_ADMIN_ROLES), updateVehicle);
router.delete('/vehicles/:id', authorizeRoles(FLEET_ADMIN_ROLES), deleteVehicle);

// 2. Rentals (CAO only)
router.get('/rentals', authorizeRoles(FLEET_ADMIN_ROLES), listRentals);
router.post('/rentals', authorizeRoles(FLEET_ADMIN_ROLES), createRental);
router.put('/rentals/:id', authorizeRoles(FLEET_ADMIN_ROLES), updateRental);
router.delete('/rentals/:id', authorizeRoles(FLEET_ADMIN_ROLES), deleteRental);

// 3. Drivers
router.get('/drivers/me', authorizeRoles(FLEET_DRIVER_ROLES), getMyDriverProfile);
router.get('/drivers', authorizeRoles(FLEET_ADMIN_ROLES), listDrivers);
router.post('/drivers', authorizeRoles(FLEET_ADMIN_ROLES), createDriver);
router.put('/drivers/:id', authorizeRoles(FLEET_ADMIN_ROLES), updateDriver);
router.delete('/drivers/:id', authorizeRoles(FLEET_ADMIN_ROLES), deleteDriver);

// 4. Assignments
router.get('/assignments', authorizeRoles(FLEET_DRIVER_ROLES), listAssignments);
router.post('/assignments', authorizeRoles(FLEET_ADMIN_ROLES), createAssignment);
router.put('/assignments/:id/return', authorizeRoles(FLEET_ADMIN_ROLES), returnAssignment);

// 5. Employee Vehicle Requests (All employees can request & view/cancel own; CAO approves/assigns/rejects)
router.get('/requests', listRequests);
router.post('/requests', createRequest);
router.put('/requests/:id/cancel', cancelRequest);
router.put('/requests/:id/ride-receipt', submitRideReceipt);
router.put('/requests/:id/decide', authorizeRoles(FLEET_ADMIN_ROLES), decideRequest);
router.put('/requests/:id/ride-payment', authorizeRoles(FLEET_ADMIN_ROLES), manageRidePayment);

// 6. Trips / Rides
router.get('/trips', listTrips);
router.post('/trips', authorizeRoles(FLEET_ADMIN_ROLES), createTrip);
router.put('/trips/:id/status', authorizeRoles(FLEET_DRIVER_ROLES), updateTripStatus);
router.post('/trips/:id/confirm', confirmTripPassenger);

// 7. Expenses / Parking
router.get('/expenses', authorizeRoles(FLEET_DRIVER_ROLES), listExpenses);
router.post('/expenses', authorizeRoles(FLEET_DRIVER_ROLES), createExpense);
router.put('/expenses/:id/review', authorizeRoles(FLEET_ADMIN_ROLES), reviewExpense);

// 8. Fuel & Electrical Charging
router.get('/fuel-logs', authorizeRoles(FLEET_DRIVER_ROLES), listFuelLogs);
router.post('/fuel-logs', authorizeRoles(FLEET_DRIVER_ROLES), createFuelLog);
router.put('/fuel-logs/:id/review', authorizeRoles(FLEET_ADMIN_ROLES), reviewFuelLog);

// 9. Traffic Penalties
router.get('/penalties', authorizeRoles(FLEET_DRIVER_ROLES), listPenalties);
router.post('/penalties', authorizeRoles(FLEET_ADMIN_ROLES), createPenalty);
router.put('/penalties/:id', authorizeRoles(FLEET_ADMIN_ROLES), updatePenalty);

// 10. Project Deliveries & Installations
router.get('/deliveries', authorizeRoles(FLEET_DRIVER_ROLES), listDeliveries);
router.post('/deliveries', authorizeRoles(FLEET_ADMIN_ROLES), createDelivery);
router.put('/deliveries/:id', authorizeRoles(FLEET_DRIVER_ROLES), updateDelivery);

// 11. Import Pickups & Deliveries
router.get('/import-pickups', authorizeRoles(FLEET_DRIVER_ROLES), listImportPickups);
router.post('/import-pickups', authorizeRoles(FLEET_ADMIN_ROLES), createImportPickup);
router.put('/import-pickups/:id', authorizeRoles(FLEET_DRIVER_ROLES), updateImportPickup);

// 12. Insurance (CAO only)
router.get('/insurances', authorizeRoles(FLEET_ADMIN_ROLES), listInsurances);
router.post('/insurances', authorizeRoles(FLEET_ADMIN_ROLES), createInsurance);
router.put('/insurances/:id', authorizeRoles(FLEET_ADMIN_ROLES), updateInsurance);
router.delete('/insurances/:id', authorizeRoles(FLEET_ADMIN_ROLES), deleteInsurance);

// 13. Maintenance
router.get('/maintenances', authorizeRoles(FLEET_DRIVER_ROLES), listMaintenances);
router.post('/maintenances', authorizeRoles(FLEET_DRIVER_ROLES), createMaintenance);
router.put('/maintenances/:id', authorizeRoles(FLEET_ADMIN_ROLES), updateMaintenance);

// 14. Inspections
router.get('/inspections', authorizeRoles(FLEET_DRIVER_ROLES), listInspections);
router.post('/inspections', authorizeRoles(FLEET_DRIVER_ROLES), createInspection);
router.put('/inspections/:id/review', authorizeRoles(FLEET_ADMIN_ROLES), reviewInspection);

// 15. Incidents
router.get('/incidents', authorizeRoles(FLEET_DRIVER_ROLES), listIncidents);
router.post('/incidents', authorizeRoles(FLEET_DRIVER_ROLES), createIncident);
router.put('/incidents/:id', authorizeRoles(FLEET_ADMIN_ROLES), updateIncident);

// 16. Approvals (CAO only)
router.get('/approvals', authorizeRoles(FLEET_ADMIN_ROLES), listApprovals);
router.put('/approvals/:id', authorizeRoles(FLEET_ADMIN_ROLES), processApproval);

// 17. Reminders
router.get('/reminders', listReminders);
router.post('/reminders', authorizeRoles(FLEET_ADMIN_ROLES), createReminder);
router.put('/reminders/:id', updateReminder);
router.delete('/reminders/:id', authorizeRoles(FLEET_ADMIN_ROLES), deleteReminder);

// 18. Audit Logs (CAO only)
router.get('/audit-logs', authorizeRoles(FLEET_ADMIN_ROLES), listAuditLogs);

export default router;
