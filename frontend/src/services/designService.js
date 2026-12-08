import api, { API_BASE_URL } from './api';

export const DESIGN_TASK_STATUSES = [
  { value: 'assigned', label: 'Assigned', amLabel: 'ተመድቧል' },
  { value: 'in_progress', label: 'In Progress', amLabel: 'በሂደት ላይ' },
  { value: 'internal_review', label: 'Internal Review', amLabel: 'የውስጥ ግምገማ' },
  { value: 'proof_submitted', label: 'Proof Submitted', amLabel: 'ፕሩፍ ቀርቧል' },
  { value: 'revision_requested', label: 'Revision Requested', amLabel: 'ማስተካከያ ተጠይቋል' },
  { value: 'client_approved', label: 'Client Approved', amLabel: 'በደንበኛ ጸድቋል' },
  { value: 'production_files_exported', label: 'Production Files Exported', amLabel: 'ለምርት ተልኳል' }
];

export const PROOF_STATUSES = [
  { value: 'draft_internal', label: 'Draft (Internal)' },
  { value: 'submitted_to_client', label: 'Submitted to Client' },
  { value: 'revision_requested', label: 'Revision Requested' },
  { value: 'approved_by_client', label: 'Approved by Client' },
  { value: 'superseded', label: 'Superseded' },
  { value: 'rejected', label: 'Rejected' }
];

export const REVISION_CATEGORIES = [
  { value: 'dimension_scaling', label: 'Dimension & Scaling' },
  { value: 'color_adjustment', label: 'Color Adjustment' },
  { value: 'font_typography', label: 'Font & Typography' },
  { value: 'illumination_lighting', label: 'Illumination & Lighting' },
  { value: 'transformer_wiring_path', label: 'Transformer & Wiring Path' },
  { value: 'structural_mounting', label: 'Structural Mounting' }
];

export const APPROVAL_METHODS = [
  { value: 'digital_signature_tablet', label: 'Digital Signature (Tablet)' },
  { value: 'signed_proof_sheet_pdf', label: 'Signed Proof Sheet (PDF)' },
  { value: 'telegram_bot_approval', label: 'Telegram Bot Approval' },
  { value: 'official_email_confirmation', label: 'Official Email Confirmation' },
  { value: 'in_person_verbal_witnessed', label: 'In-Person Verbal (Witnessed)' }
];

export const TECHNICAL_DELIVERABLE_OPTIONS = [
  { key: 'requires3dDaylightRender', label: '3D Daylight Render' },
  { key: 'requires3dNightIlluminatedRender', label: '3D Night Illuminated Render' },
  { key: 'requiresCncVectorCutPaths', label: 'CNC Vector Cut Paths' },
  { key: 'requires1to1MountingPaperStencil', label: '1:1 Mounting Paper Stencil' },
  { key: 'requiresWiringDiagram', label: 'LED Wiring Diagram' }
];

/**
 * Resolve relative `/uploads/...` paths against the backend origin when needed.
 */
export const resolveDesignFileUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const baseOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  if (url.startsWith('/')) {
    return baseOrigin ? `${baseOrigin}${url}` : url;
  }
  return baseOrigin ? `${baseOrigin}/${url}` : `/${url}`;
};

export const designService = {
  // Design Tasks
  getDesignTasks: async (params = {}) => (await api.get('/design-tasks', { params })).data,
  getDesignTaskById: async (id) => (await api.get(`/design-tasks/${id}`)).data,
  assignDesignTask: async (orderId, data) =>
    (await api.post(`/client-orders/${orderId}/assign-design`, data)).data,
  updateDesignTaskStatus: async (id, data) =>
    (await api.patch(`/design-tasks/${id}/status`, data)).data,
  sendDesignChatMessage: async (id, text) =>
    (await api.post(`/design-tasks/${id}/chat`, { text })).data,
  sendToProduction: async (id, data) =>
    (await api.post(`/design-tasks/${id}/send-to-production`, data)).data,

  // Design Proofs
  getDesignProofsByTask: async (taskId) =>
    (await api.get(`/design-tasks/${taskId}/proofs`)).data,
  getDesignProofById: async (proofId) =>
    (await api.get(`/design-proofs/${proofId}`)).data,
  submitDesignProofVersion: async (taskId, data) =>
    (await api.post(`/design-tasks/${taskId}/proofs`, data)).data,
  processClientProofReview: async (proofId, data) =>
    (await api.post(`/design-proofs/${proofId}/client-review`, data)).data,
  lockProofForProduction: async (proofId) =>
    (await api.post(`/design-proofs/${proofId}/lock`)).data,

  // File Uploads
  uploadSingleFile: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/upload/single?category=design', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },
  uploadMultipleFiles: async (files) => {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    const res = await api.post('/upload/multiple?category=design', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  }
};

export default designService;
