import mongoose from 'mongoose';
import { UNIT_ENUM } from '../constants/inventoryEnums.js';
import { MACHINE_TYPE_ENUM } from '../constants/operationsEnums.js';
import {
  CREATIVE_PRODUCT_CATEGORY_ENUM,
  CREATIVE_IDEA_TYPE_ENUM,
  CREATIVE_IDEA_SOURCE_ENUM,
  CREATIVE_IDEA_STATUS_ENUM,
  CREATIVE_DESIGN_TYPE_ENUM,
  CREATIVE_DESIGN_SOFTWARE_ENUM,
  CREATIVE_DESIGN_STATUS_ENUM,
  CREATIVE_DIMENSION_UNIT_ENUM,
  CREATIVE_BOM_SOURCE_ENUM,
  CREATIVE_PROTOTYPE_STATUS_ENUM,
  CREATIVE_FABRICATION_METHOD_ENUM,
  CREATIVE_OPERATION_CATEGORY_ENUM,
  CREATIVE_TASK_STATUS_ENUM,
  CREATIVE_FABRICATION_STATUS_ENUM
} from '../constants/creativeEnums.js';

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

function validationError(res, errors) {
  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors
  });
}

function normalizeFileEntry(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  return {
    label: entry.label || entry.title || entry.originalName || entry.fileName,
    fileName: entry.fileName,
    originalName: entry.originalName,
    fileUrl: entry.fileUrl || entry.url,
    fileSize: entry.fileSize !== undefined ? Number(entry.fileSize) : entry.size !== undefined ? Number(entry.size) : undefined,
    mimeType: entry.mimeType || entry.fileType
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, res, next) => {
    const val = req.params[paramName];
    if (!val || !isValidObjectId(val)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} ObjectId`
      });
    }
    next();
  };
}

export function validateIdeaInput(req, res, next) {
  const isUpdate = req.method === 'PUT' || req.method === 'PATCH';
  const {
    productName,
    productCategory,
    type,
    source,
    clientId,
    leadId,
    submittedByEmployeeId,
    status,
    referenceLinks
  } = req.body;
  const errors = [];

  if (!isUpdate || productName !== undefined) {
    if (!productName || typeof productName !== 'string' || !productName.trim()) {
      errors.push('productName is required');
    }
  }

  if (!isUpdate || productCategory !== undefined) {
    if (!productCategory || !CREATIVE_PRODUCT_CATEGORY_ENUM.includes(productCategory)) {
      errors.push(`Invalid productCategory. Allowed: ${CREATIVE_PRODUCT_CATEGORY_ENUM.join(', ')}`);
    }
  }

  if (!isUpdate || type !== undefined) {
    if (!type || !CREATIVE_IDEA_TYPE_ENUM.includes(type)) {
      errors.push(`Invalid type. Allowed: ${CREATIVE_IDEA_TYPE_ENUM.join(', ')}`);
    }
  }

  if (!isUpdate || source !== undefined) {
    if (!source || !CREATIVE_IDEA_SOURCE_ENUM.includes(source)) {
      errors.push(`Invalid source. Allowed: ${CREATIVE_IDEA_SOURCE_ENUM.join(', ')}`);
    }
  }

  if (clientId && !isValidObjectId(clientId)) errors.push('Invalid clientId ObjectId');
  if (leadId && !isValidObjectId(leadId)) errors.push('Invalid leadId ObjectId');
  if (submittedByEmployeeId && !isValidObjectId(submittedByEmployeeId)) {
    errors.push('Invalid submittedByEmployeeId ObjectId');
  }
  if (status && !CREATIVE_IDEA_STATUS_ENUM.includes(status)) {
    errors.push(`Invalid status. Allowed: ${CREATIVE_IDEA_STATUS_ENUM.join(', ')}`);
  }
  if (referenceLinks !== undefined && !Array.isArray(referenceLinks)) {
    errors.push('referenceLinks must be an array of strings');
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

export function validateDesignInput(req, res, next) {
  const isUpdate = req.method === 'PUT' || req.method === 'PATCH';
  const {
    ideaId,
    title,
    assignedDesignerId,
    type,
    designSoftware,
    status,
    dimensions,
    materials,
    finishingChecklists,
    technicalRequirements
  } = req.body;
  const errors = [];

  if (!isUpdate) {
    if (!ideaId || !isValidObjectId(ideaId)) errors.push('Valid ideaId is required');
  } else if (ideaId !== undefined && !isValidObjectId(ideaId)) {
    errors.push('Invalid ideaId ObjectId');
  }

  if (!isUpdate || title !== undefined) {
    if (!title || typeof title !== 'string' || !title.trim()) {
      errors.push('title is required');
    }
  }

  if (assignedDesignerId && !isValidObjectId(assignedDesignerId)) {
    errors.push('Invalid assignedDesignerId ObjectId');
  }

  if (type !== undefined) {
    const arr = Array.isArray(type) ? type : [type];
    req.body.type = arr;
    for (const t of arr) {
      if (!CREATIVE_DESIGN_TYPE_ENUM.includes(t)) {
        errors.push(`Invalid design type "${t}". Allowed: ${CREATIVE_DESIGN_TYPE_ENUM.join(', ')}`);
      }
    }
  }

  if (designSoftware !== undefined) {
    const arr = Array.isArray(designSoftware) ? designSoftware : [designSoftware];
    req.body.designSoftware = arr;
    for (const sw of arr) {
      if (!CREATIVE_DESIGN_SOFTWARE_ENUM.includes(sw)) {
        errors.push(`Invalid designSoftware "${sw}". Allowed: ${CREATIVE_DESIGN_SOFTWARE_ENUM.join(', ')}`);
      }
    }
  }

  if (status && !CREATIVE_DESIGN_STATUS_ENUM.includes(status)) {
    errors.push(`Invalid status. Allowed: ${CREATIVE_DESIGN_STATUS_ENUM.join(', ')}`);
  }

  if (dimensions !== undefined) {
    if (typeof dimensions !== 'object' || dimensions === null) {
      errors.push('dimensions must be an object');
    } else if (dimensions.isApplicable === false) {
      if (!dimensions.naReason || !String(dimensions.naReason).trim()) {
        errors.push('dimensions.naReason is required when dimensions.isApplicable is false');
      }
    } else {
      if (dimensions.unit && !CREATIVE_DIMENSION_UNIT_ENUM.includes(dimensions.unit)) {
        errors.push(`Invalid dimensions.unit. Allowed: ${CREATIVE_DIMENSION_UNIT_ENUM.join(', ')}`);
      }
      for (const dimKey of ['length', 'width', 'height']) {
        if (dimensions[dimKey] !== undefined && Number(dimensions[dimKey]) < 0) {
          errors.push(`dimensions.${dimKey} must be >= 0`);
        }
      }
    }
  }

  if (materials !== undefined) {
    if (!Array.isArray(materials)) {
      errors.push('materials must be an array');
    } else {
      materials.forEach((m, idx) => {
        if (!m || !m.materialName || !String(m.materialName).trim()) {
          errors.push(`materials[${idx}].materialName is required`);
        }
        if (m?.stockItemId && !isValidObjectId(m.stockItemId)) {
          errors.push(`materials[${idx}].stockItemId must be a valid ObjectId`);
        }
      });
    }
  }

  if (finishingChecklists !== undefined) {
    if (!Array.isArray(finishingChecklists)) {
      errors.push('finishingChecklists must be an array');
    } else {
      finishingChecklists.forEach((c, idx) => {
        if (!c || !c.title || !String(c.title).trim()) {
          errors.push(`finishingChecklists[${idx}].title is required`);
        }
      });
    }
  }

  if (technicalRequirements !== undefined && !Array.isArray(technicalRequirements)) {
    errors.push('technicalRequirements must be an array of strings');
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

export function validateDesignVersionInput(req, res, next) {
  const { versionNo } = req.body;
  const errors = [];

  if (versionNo !== undefined && (!Number.isInteger(Number(versionNo)) || Number(versionNo) < 1)) {
    errors.push('versionNo must be an integer >= 1');
  }

  let totalFiles = 0;
  for (const field of ['sourceFiles', 'previewFiles', 'machineReadyFiles']) {
    const val = req.body[field];
    if (val !== undefined) {
      if (!Array.isArray(val)) {
        errors.push(`${field} must be an array`);
      } else {
        req.body[field] = val.map(normalizeFileEntry);
        req.body[field].forEach((f, idx) => {
          totalFiles++;
          if (!f || !f.fileUrl || !String(f.fileUrl).trim()) {
            errors.push(`${field}[${idx}].fileUrl is required`);
          }
          if (f?.fileSize !== undefined && (Number.isNaN(f.fileSize) || f.fileSize < 0)) {
            errors.push(`${field}[${idx}].fileSize must be >= 0`);
          }
        });
      }
    }
  }

  if (totalFiles === 0) {
    errors.push('At least one file across sourceFiles, previewFiles, or machineReadyFiles is required');
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

export function validatePrototypeInput(req, res, next) {
  const isUpdate = req.method === 'PUT' || req.method === 'PATCH';
  const { ideaId, designId, designVersionNo, plannedQuantity, billOfMaterials, status } = req.body;
  const errors = [];

  if (ideaId !== undefined && ideaId !== null && !isValidObjectId(ideaId)) {
    errors.push('Invalid ideaId ObjectId');
  }

  if (!isUpdate) {
    if (!designId || !isValidObjectId(designId)) errors.push('Valid designId is required');
    if (designVersionNo === undefined || Number(designVersionNo) < 1) {
      errors.push('Valid designVersionNo (>= 1) is required');
    }
  } else {
    if (designId !== undefined && !isValidObjectId(designId)) errors.push('Invalid designId ObjectId');
    if (designVersionNo !== undefined && Number(designVersionNo) < 1) {
      errors.push('designVersionNo must be >= 1');
    }
  }

  if (plannedQuantity !== undefined && (Number.isNaN(Number(plannedQuantity)) || Number(plannedQuantity) < 1)) {
    errors.push('plannedQuantity must be >= 1');
  }

  if (status && !CREATIVE_PROTOTYPE_STATUS_ENUM.includes(status)) {
    errors.push(`Invalid status. Allowed: ${CREATIVE_PROTOTYPE_STATUS_ENUM.join(', ')}`);
  }

  if (billOfMaterials !== undefined) {
    if (!Array.isArray(billOfMaterials)) {
      errors.push('billOfMaterials must be an array');
    } else {
      billOfMaterials.forEach((item, idx) => {
        if (!item || !item.materialName || !String(item.materialName).trim()) {
          errors.push(`billOfMaterials[${idx}].materialName is required`);
        }
        if (!item?.unit || !UNIT_ENUM.includes(item.unit)) {
          errors.push(`billOfMaterials[${idx}].unit is invalid. Allowed: ${UNIT_ENUM.join(', ')}`);
        }
        if (item?.quantityPerPrototype === undefined || Number(item.quantityPerPrototype) < 0) {
          errors.push(`billOfMaterials[${idx}].quantityPerPrototype must be >= 0`);
        }
        if (item?.wasteAllowancePercentage !== undefined && Number(item.wasteAllowancePercentage) < 0) {
          errors.push(`billOfMaterials[${idx}].wasteAllowancePercentage must be >= 0`);
        }
        if (item?.stockItemId && !isValidObjectId(item.stockItemId)) {
          errors.push(`billOfMaterials[${idx}].stockItemId must be a valid ObjectId`);
        }
        if (item?.source && !CREATIVE_BOM_SOURCE_ENUM.includes(item.source)) {
          errors.push(`billOfMaterials[${idx}].source is invalid. Allowed: ${CREATIVE_BOM_SOURCE_ENUM.join(', ')}`);
        }
        if (item?.estimatedUnitCost !== undefined && Number(item.estimatedUnitCost) < 0) {
          errors.push(`billOfMaterials[${idx}].estimatedUnitCost must be >= 0`);
        }
      });
    }
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

function validateTaskArray(tasks, errors) {
  tasks.forEach((t, idx) => {
    if (!t || !t.title || !String(t.title).trim()) {
      errors.push(`tasks[${idx}].title is required`);
    }
    if (t?.operationCategory && !CREATIVE_OPERATION_CATEGORY_ENUM.includes(t.operationCategory)) {
      errors.push(
        `tasks[${idx}].operationCategory is invalid. Allowed: ${CREATIVE_OPERATION_CATEGORY_ENUM.join(', ')}`
      );
    }
    if (t?.assignedEmployeeId && !isValidObjectId(t.assignedEmployeeId)) {
      errors.push(`tasks[${idx}].assignedEmployeeId must be a valid ObjectId`);
    }
    if (t?.machineId && !isValidObjectId(t.machineId)) {
      errors.push(`tasks[${idx}].machineId must be a valid ObjectId`);
    }
    if (t?.plannedHours !== undefined && Number(t.plannedHours) < 0) {
      errors.push(`tasks[${idx}].plannedHours must be >= 0`);
    }
    if (t?.actualHours !== undefined && Number(t.actualHours) < 0) {
      errors.push(`tasks[${idx}].actualHours must be >= 0`);
    }
    if (t?.status && !CREATIVE_TASK_STATUS_ENUM.includes(t.status)) {
      errors.push(`tasks[${idx}].status is invalid. Allowed: ${CREATIVE_TASK_STATUS_ENUM.join(', ')}`);
    }
  });
}

function validateUsageArray(usages, errors) {
  usages.forEach((u, idx) => {
    if (!u || !u.materialName || !String(u.materialName).trim()) {
      errors.push(`usages[${idx}].materialName is required`);
    }
    if (!u?.unit || !UNIT_ENUM.includes(u.unit)) {
      errors.push(`usages[${idx}].unit is invalid. Allowed: ${UNIT_ENUM.join(', ')}`);
    }
    for (const refKey of ['stockItemId', 'storeIssueVoucherId', 'staffReturnId', 'productionWastageId']) {
      if (u?.[refKey] && !isValidObjectId(u[refKey])) {
        errors.push(`usages[${idx}].${refKey} must be a valid ObjectId`);
      }
    }
    for (const numKey of [
      'issuedQuantity',
      'returnedUnusedQuantity',
      'goodProductUsage',
      'wasteQuantity',
      'otherUsage',
      'actualUnitCost'
    ]) {
      if (u?.[numKey] !== undefined && Number(u[numKey]) < 0) {
        errors.push(`usages[${idx}].${numKey} must be >= 0`);
      }
    }
  });
}

export function validateFabricationInput(req, res, next) {
  const isUpdate = req.method === 'PUT' || req.method === 'PATCH';
  const { prototypeId, method, machines, tasks, usages, status } = req.body;
  const errors = [];

  if (!isUpdate) {
    if (!prototypeId || !isValidObjectId(prototypeId)) errors.push('Valid prototypeId is required');
    if (!method || !CREATIVE_FABRICATION_METHOD_ENUM.includes(method)) {
      errors.push(`Invalid method. Allowed: ${CREATIVE_FABRICATION_METHOD_ENUM.join(', ')}`);
    }
  } else {
    if (prototypeId !== undefined && !isValidObjectId(prototypeId)) {
      errors.push('Invalid prototypeId ObjectId');
    }
    if (method !== undefined && !CREATIVE_FABRICATION_METHOD_ENUM.includes(method)) {
      errors.push(`Invalid method. Allowed: ${CREATIVE_FABRICATION_METHOD_ENUM.join(', ')}`);
    }
  }

  if (status && !CREATIVE_FABRICATION_STATUS_ENUM.includes(status)) {
    errors.push(`Invalid status. Allowed: ${CREATIVE_FABRICATION_STATUS_ENUM.join(', ')}`);
  }

  if (machines !== undefined) {
    if (!Array.isArray(machines)) {
      errors.push('machines must be an array');
    } else {
      machines.forEach((m, idx) => {
        if (m?.machineId && !isValidObjectId(m.machineId)) {
          errors.push(`machines[${idx}].machineId must be a valid ObjectId`);
        }
        if (m?.machineType && !MACHINE_TYPE_ENUM.includes(m.machineType)) {
          errors.push(`machines[${idx}].machineType is invalid. Allowed: ${MACHINE_TYPE_ENUM.join(', ')}`);
        }
        if (!m?.machineId && !m?.machineType) {
          errors.push(`machines[${idx}] must provide machineId or machineType`);
        }
      });
    }
  }

  if (tasks !== undefined) {
    if (!Array.isArray(tasks)) {
      errors.push('tasks must be an array');
    } else {
      validateTaskArray(tasks, errors);
    }
  }

  if (usages !== undefined) {
    if (!Array.isArray(usages)) {
      errors.push('usages must be an array');
    } else {
      validateUsageArray(usages, errors);
    }
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

export function validateFabricationTaskInput(req, res, next) {
  const isUpdate = req.method === 'PATCH' || req.method === 'PUT';
  const { title, operationCategory, assignedEmployeeId, machineId, plannedHours, actualHours, status } = req.body;
  const errors = [];

  if (!isUpdate && (!title || typeof title !== 'string' || !title.trim())) {
    errors.push('title is required');
  }
  if (operationCategory && !CREATIVE_OPERATION_CATEGORY_ENUM.includes(operationCategory)) {
    errors.push(`Invalid operationCategory. Allowed: ${CREATIVE_OPERATION_CATEGORY_ENUM.join(', ')}`);
  }
  if (assignedEmployeeId && !isValidObjectId(assignedEmployeeId)) {
    errors.push('Invalid assignedEmployeeId ObjectId');
  }
  if (machineId && !isValidObjectId(machineId)) {
    errors.push('Invalid machineId ObjectId');
  }
  if (plannedHours !== undefined && Number(plannedHours) < 0) {
    errors.push('plannedHours must be >= 0');
  }
  if (actualHours !== undefined && Number(actualHours) < 0) {
    errors.push('actualHours must be >= 0');
  }
  if (status && !CREATIVE_TASK_STATUS_ENUM.includes(status)) {
    errors.push(`Invalid task status. Allowed: ${CREATIVE_TASK_STATUS_ENUM.join(', ')}`);
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

export function validateFabricationUsagesInput(req, res, next) {
  const { usages } = req.body;
  const errors = [];

  if (!Array.isArray(usages)) {
    errors.push('usages array is required');
  } else {
    validateUsageArray(usages, errors);
  }

  if (errors.length > 0) return validationError(res, errors);
  next();
}

export function validateReviewActionInput(allowedStatuses) {
  return (req, res, next) => {
    const decision = req.body?.status || req.body?.decision || req.body?.action;
    if (!decision || !allowedStatuses.includes(decision)) {
      return res.status(400).json({
        success: false,
        message: `Invalid review status. Allowed: ${allowedStatuses.join(', ')}`
      });
    }
    req.body.status = decision;
    next();
  };
}
