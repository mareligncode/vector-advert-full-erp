import * as creativeService from '../services/creativeService.js';
import { ROLES } from '../constants/roles.js';

const MAKER_OR_LEAD_ROLES = new Set([
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD,
  ROLES.DESIGNER
]);

function handleControllerError(res, error, next) {
  if (error?.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
  }
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Duplicate Creative Department code or record'
    });
  }
  return next(error);
}

function hasMakerOrLeadRole(user) {
  const raw = Array.isArray(user?.roles) ? user.roles : user?.role ? [user.role] : [];
  return raw.some((r) => MAKER_OR_LEAD_ROLES.has(String(r).toLowerCase().trim()));
}

// ==========================================
// Dashboard
// ==========================================

export async function getCreativeDashboard(req, res, next) {
  try {
    const data = await creativeService.getCreativeDashboard();
    res.status(200).json({
      success: true,
      message: 'Creative department dashboard retrieved successfully',
      data
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

// ==========================================
// 1. Creative Product Ideas
// ==========================================

export async function createIdea(req, res, next) {
  try {
    const idea = await creativeService.createIdea(req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Creative product idea ${idea.ideaNo} created successfully`,
      data: idea
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getIdeas(req, res, next) {
  try {
    const result = await creativeService.getIdeas(req.query);
    res.status(200).json({
      success: true,
      message: 'Creative product ideas retrieved successfully',
      data: result.items,
      meta: result.meta
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getIdeaById(req, res, next) {
  try {
    const idea = await creativeService.getIdeaById(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product idea retrieved successfully',
      data: idea
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updateIdea(req, res, next) {
  try {
    const idea = await creativeService.updateIdea(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Creative product idea updated successfully',
      data: idea
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function reviewIdea(req, res, next) {
  try {
    const idea = await creativeService.reviewIdea(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: `Creative product idea ${idea.ideaNo} marked as ${idea.status}`,
      data: idea
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function deleteIdea(req, res, next) {
  try {
    const result = await creativeService.deleteIdea(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product idea deleted successfully',
      data: result
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

// ==========================================
// 2. Creative Product Designs
// ==========================================

export async function createDesign(req, res, next) {
  try {
    const design = await creativeService.createDesign(req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Creative product design ${design.designNo} created successfully`,
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getDesigns(req, res, next) {
  try {
    const result = await creativeService.getDesigns(req.query);
    res.status(200).json({
      success: true,
      message: 'Creative product designs retrieved successfully',
      data: result.items,
      meta: result.meta
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getDesignById(req, res, next) {
  try {
    const design = await creativeService.getDesignById(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product design retrieved successfully',
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updateDesign(req, res, next) {
  try {
    const design = await creativeService.updateDesign(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Creative product design updated successfully',
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updateDesignStatus(req, res, next) {
  try {
    const design = await creativeService.updateDesignStatus(req.params.id, req.body?.status, req.user);
    res.status(200).json({
      success: true,
      message: `Design status updated to ${design.status}`,
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function toggleFinishingChecklistItem(req, res, next) {
  try {
    const design = await creativeService.toggleFinishingChecklistItem(
      req.params.id,
      req.params.checklistId,
      req.body?.isChecked,
      req.user
    );
    res.status(200).json({
      success: true,
      message: 'Design finishing checklist updated successfully',
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function addDesignVersion(req, res, next) {
  try {
    const design = await creativeService.addDesignVersion(req.params.id, req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Design version added to ${design.designNo}`,
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function reviewDesignVersion(req, res, next) {
  try {
    const design = await creativeService.reviewDesignVersion(
      req.params.id,
      req.params.versionNo,
      req.body,
      req.user
    );
    res.status(200).json({
      success: true,
      message: `Design version ${req.params.versionNo} reviewed successfully`,
      data: design
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function deleteDesign(req, res, next) {
  try {
    const result = await creativeService.deleteDesign(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product design deleted successfully',
      data: result
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

// ==========================================
// 3. Creative Product Prototypes
// ==========================================

export async function createPrototype(req, res, next) {
  try {
    const prototype = await creativeService.createPrototype(req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Creative product prototype ${prototype.prototypeNo} created successfully`,
      data: prototype
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getPrototypes(req, res, next) {
  try {
    const result = await creativeService.getPrototypes(req.query);
    res.status(200).json({
      success: true,
      message: 'Creative product prototypes retrieved successfully',
      data: result.items,
      meta: result.meta
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getPrototypeById(req, res, next) {
  try {
    const prototype = await creativeService.getPrototypeById(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product prototype retrieved successfully',
      data: prototype
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updatePrototype(req, res, next) {
  try {
    const prototype = await creativeService.updatePrototype(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Creative product prototype updated successfully',
      data: prototype
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function checkPrototypeStockAvailability(req, res, next) {
  try {
    const result = await creativeService.checkPrototypeStockAvailability(
      req.params.id,
      { warehouseId: req.body?.warehouseId || req.query?.warehouseId },
      req.user
    );
    res.status(200).json({
      success: true,
      message: 'Prototype BOM stock availability evaluated successfully',
      data: result
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function requestPrototypeMaterials(req, res, next) {
  try {
    const result = await creativeService.requestPrototypeMaterials(req.params.id, req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Prototype material requisitions processed successfully',
      data: result
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function reviewPrototype(req, res, next) {
  try {
    const prototype = await creativeService.reviewPrototype(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: `Prototype ${prototype.prototypeNo} marked as ${prototype.status}`,
      data: prototype
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function deletePrototype(req, res, next) {
  try {
    const result = await creativeService.deletePrototype(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product prototype deleted successfully',
      data: result
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

// ==========================================
// 4. Creative Product Fabrications
// ==========================================

export async function createFabrication(req, res, next) {
  try {
    const fabrication = await creativeService.createFabrication(req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Creative fabrication ${fabrication.fabricationNo} created successfully`,
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getFabrications(req, res, next) {
  try {
    const result = await creativeService.getFabrications(req.query);
    res.status(200).json({
      success: true,
      message: 'Creative product fabrications retrieved successfully',
      data: result.items,
      meta: result.meta
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function getFabricationById(req, res, next) {
  try {
    const fabrication = await creativeService.getFabricationById(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product fabrication retrieved successfully',
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updateFabrication(req, res, next) {
  try {
    const fabrication = await creativeService.updateFabrication(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Creative product fabrication updated successfully',
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updateFabricationStatus(req, res, next) {
  try {
    const fabrication = await creativeService.updateFabricationStatus(
      req.params.id,
      req.body?.status,
      req.user
    );
    res.status(200).json({
      success: true,
      message: `Fabrication status updated to ${fabrication.status}`,
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function addFabricationTask(req, res, next) {
  try {
    const fabrication = await creativeService.addFabricationTask(req.params.id, req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Fabrication task added successfully',
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function updateFabricationTask(req, res, next) {
  try {
    const restrictToAssignee = !hasMakerOrLeadRole(req.user);
    const fabrication = await creativeService.updateFabricationTask(
      req.params.id,
      req.params.taskId,
      req.body,
      req.user,
      { restrictToAssignee }
    );
    res.status(200).json({
      success: true,
      message: 'Fabrication task updated successfully',
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function upsertFabricationUsages(req, res, next) {
  try {
    const fabrication = await creativeService.upsertFabricationUsages(
      req.params.id,
      req.body?.usages,
      req.user
    );
    res.status(200).json({
      success: true,
      message: 'Fabrication material usages updated successfully',
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function reviewFabrication(req, res, next) {
  try {
    const fabrication = await creativeService.reviewFabrication(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: `Fabrication ${fabrication.fabricationNo} reviewed as ${fabrication.status}`,
      data: fabrication
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}

export async function deleteFabrication(req, res, next) {
  try {
    const result = await creativeService.deleteFabrication(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Creative product fabrication deleted successfully',
      data: result
    });
  } catch (error) {
    handleControllerError(res, error, next);
  }
}
