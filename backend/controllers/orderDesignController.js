import * as orderDesignService from '../services/orderDesignService.js';

// ==========================================
// 1. Client Order Controllers
// ==========================================

export async function createClientOrder(req, res, next) {
  try {
    const order = await orderDesignService.createClientOrder(req.body, req.user._id);
    res.status(201).json({
      success: true,
      data: order,
      message: `Client order ${order.orderNumber} configured successfully`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function getClientOrders(req, res, next) {
  try {
    const filters = {
      status: req.query.status,
      clientId: req.query.clientId,
      orderType: req.query.orderType,
      priority: req.query.priority,
      salesAccountManager: req.query.salesAccountManager,
      search: req.query.search,
      isProductionAuthorized:
        req.query.isProductionAuthorized !== undefined
          ? req.query.isProductionAuthorized === 'true'
          : undefined
    };

    const pagination = {
      page: req.query.page,
      limit: req.query.limit,
      sort: req.query.sort ? JSON.parse(req.query.sort) : { createdAt: -1 }
    };

    const result = await orderDesignService.getClientOrders(filters, pagination);
    res.status(200).json({
      success: true,
      data: result.data,
      meta: result.meta
    });
  } catch (error) {
    next(error);
  }
}

export async function getClientOrderById(req, res, next) {
  try {
    const order = await orderDesignService.getClientOrderById(req.params.id);
    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function updateClientOrder(req, res, next) {
  try {
    const order = await orderDesignService.updateClientOrder(req.params.id, req.body, req.user._id);
    res.status(200).json({
      success: true,
      data: order,
      message: 'Client order updated successfully'
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function cancelClientOrder(req, res, next) {
  try {
    const reason = req.body.reason || 'Cancelled by user';
    const order = await orderDesignService.cancelClientOrder(req.params.id, reason, req.user._id);
    res.status(200).json({
      success: true,
      data: order,
      message: `Client order ${order.orderNumber} cancelled`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

// ==========================================
// 2. Design Task Controllers
// ==========================================

export async function assignDesignTask(req, res, next) {
  try {
    const orderId = req.params.id || req.params.orderId || req.body.orderId;
    if (!orderId) {
      return res.status(400).json({ success: false, message: 'orderId is required' });
    }

    const task = await orderDesignService.assignDesignTask(orderId, req.body, req.user._id);
    res.status(201).json({
      success: true,
      data: task,
      message: `Design task ${task.taskCode} assigned successfully`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function getDesignTasks(req, res, next) {
  try {
    const filters = {
      orderId: req.query.orderId,
      clientId: req.query.clientId,
      assignedDesigner: req.query.assignedDesigner,
      artDirector: req.query.artDirector,
      status: req.query.status
    };

    const pagination = {
      page: req.query.page,
      limit: req.query.limit,
      sort: req.query.sort ? JSON.parse(req.query.sort) : { createdAt: -1 }
    };

    const result = await orderDesignService.getDesignTasks(filters, pagination);
    res.status(200).json({
      success: true,
      data: result.data,
      meta: result.meta
    });
  } catch (error) {
    next(error);
  }
}

export async function getDesignTaskById(req, res, next) {
  try {
    const result = await orderDesignService.getDesignTaskById(req.params.id);
    res.status(200).json({
      success: true,
      data: result.task,
      proofs: result.proofs
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function updateDesignTaskStatus(req, res, next) {
  try {
    const task = await orderDesignService.updateDesignTaskStatus(req.params.id, req.body, req.user._id);
    res.status(200).json({
      success: true,
      data: task,
      message: 'Design task status updated'
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

// ==========================================
// 3. Design Proof Versioning & Review Controllers
// ==========================================

export async function submitDesignProofVersion(req, res, next) {
  try {
    const taskId = req.params.id || req.params.taskId || req.body.designTaskId;
    if (!taskId) {
      return res.status(400).json({ success: false, message: 'designTaskId is required' });
    }

    const proof = await orderDesignService.submitDesignProofVersion(taskId, req.body, req.user._id);
    res.status(201).json({
      success: true,
      data: proof,
      message: `Design proof ${proof.proofCode} submitted for client review`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function getDesignProofsByTask(req, res, next) {
  try {
    const taskId = req.params.id || req.params.taskId || req.query.taskId;
    const proofs = await orderDesignService.getDesignProofsByTask(taskId);
    res.status(200).json({
      success: true,
      data: proofs
    });
  } catch (error) {
    next(error);
  }
}

export async function getDesignProofById(req, res, next) {
  try {
    const proof = await orderDesignService.getDesignProofById(req.params.id);
    res.status(200).json({
      success: true,
      data: proof
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function processClientProofReview(req, res, next) {
  try {
    const proof = await orderDesignService.processClientProofReview(req.params.id, req.body, req.user._id);
    const action = req.body.isApproved ? 'approved' : 'revision requested';
    res.status(200).json({
      success: true,
      data: proof,
      message: `Client review processed: ${action}`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function lockProofForProduction(req, res, next) {
  try {
    const proof = await orderDesignService.lockProofForProduction(req.params.id, req.user._id);
    res.status(200).json({
      success: true,
      data: proof,
      message: `Design proof ${proof.proofCode} locked for production cutting`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

export async function addDesignChatMessage(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }
    const { default: DesignTask } = await import('../models/DesignTask.js');
    const task = await DesignTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Design task not found' });
    }
    const senderName =
      `${req.user?.firstName || ''} ${req.user?.lastName || ''}`.trim() ||
      req.user?.email ||
      'User';
    task.chatMessages = task.chatMessages || [];
    task.chatMessages.push({
      senderName,
      senderRole: req.user?.role || '',
      text: text.trim(),
      createdAt: new Date()
    });
    await task.save();
    res.status(201).json({
      success: true,
      data: task.chatMessages
    });
  } catch (error) {
    next(error);
  }
}

export async function sendDesignToProduction(req, res, next) {
  try {
    const { jobOrderId, assignments = [], finishingChecklist = [] } = req.body;
    const { default: DesignTask } = await import('../models/DesignTask.js');
    const { default: ProductionRequest } = await import('../models/ProductionRequest.js');
    const { default: JobOrder } = await import('../models/JobOrder.js');
    const { default: ProductionMachine } = await import('../models/ProductionMachine.js');
    const { default: DesignProof } = await import('../models/DesignProof.js');

    const task = await DesignTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Design task not found' });
    }
    const job = jobOrderId
      ? await JobOrder.findById(jobOrderId)
      : await JobOrder.findOne({ clientOrderId: task.orderId });
    if (!job) {
      return res.status(400).json({
        success: false,
        message: 'A Job Order must be created for this order before sending to production'
      });
    }
    if (req.body.workType !== 'rework') {
      const alreadySent = await ProductionRequest.exists({ jobOrderId: job._id });
      if (alreadySent) {
        return res.status(400).json({ success: false, message: 'Already sent to production' });
      }
    }

    if (Array.isArray(assignments) && assignments.length > 0) {
      const latestProof = await DesignProof.findOne({ designTaskId: task._id }).sort({
        createdAt: -1
      });
      const fallbackEmployeeId =
        job.assignedSupervisor || task.assignedDesigner || req.user?.employeeId || req.user?._id;
      const machineDocs = await ProductionMachine.find({
        _id: { $in: assignments.map((a) => a.machineId).filter(Boolean) }
      }).lean();
      const machineMap = new Map(machineDocs.map((m) => [String(m._id), m]));

      const first = assignments[0];
      const firstMachine = machineMap.get(String(first.machineId));
      const machineAssignments = assignments.map((a) => {
        const m = machineMap.get(String(a.machineId));
        return {
          machineId: a.machineId,
          machineName: a.machineName || m?.machineName || 'Machine',
          assignedFileUrl: a.assignedFileUrl || '',
          measurement: a.measurement || '',
          coloring: a.coloring || '',
          materials: a.materials || '',
          specification: a.specification || ''
        };
      });

      await ProductionRequest.create({
        productionRequestCode: `PR-${Date.now()}`,
        jobOrderId: job._id,
        jobOrderNumber: job.jobOrderNumber || job.jobOrderCode || job.jobCode || String(job._id),
        clientOrderId: task.orderId,
        designProofId: latestProof?._id || task._id,
        requestTitle: task.briefTitle,
        submittedDimensions: {
          finishedDimensions: {
            widthCm: 100,
            heightCm: 100,
            totalFabricatedAreaSqM: 1
          },
          quantityUnits: 1
        },
        machineSelection: {
          machineId: first.machineId,
          machineType: firstMachine?.machineType || 'eco_solvent_roll_printer',
          assignedOperator: fallbackEmployeeId,
          toolpathCutFileUrl: first.assignedFileUrl || 'pending'
        },
        machineAssignments,
        workshopSupervisor: fallbackEmployeeId,
        submittedBy: req.user?._id,
        scheduledTargetDate: job.targetCompletionDate || task.targetCompletionDate || new Date(),
        finishingChecklist: Array.isArray(finishingChecklist) ? finishingChecklist : [],
        sentToProductionAt: new Date(),
        workType: req.body.workType === 'rework' ? 'rework' : 'new_production',
        reworkReason: req.body.reworkReason || '',
        originalRequestId: req.body.originalRequestId || undefined,
        notes: assignments
          .map((a) =>
            [
              a.machineName ? `[${a.machineName}]` : '',
              a.measurement ? `Measurement: ${a.measurement}` : '',
              a.coloring ? `Coloring: ${a.coloring}` : '',
              a.materials ? `Materials: ${a.materials}` : '',
              a.specification ? `Spec: ${a.specification}` : ''
            ]
              .filter(Boolean)
              .join(' | ')
          )
          .filter(Boolean)
          .join('\n')
      });
    }

    res.status(200).json({
      success: true,
      data: task,
      message: 'Design & machine specifications sent to production.'
    });
  } catch (error) {
    next(error);
  }
}
