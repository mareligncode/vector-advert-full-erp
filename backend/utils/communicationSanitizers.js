import mongoose from 'mongoose';

/**
 * Sanitize an attachments payload array for communication models.
 */
export const sanitizeAttachments = (raw) => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item.fileUrl === 'string' && item.fileUrl.trim().length > 0)
    .map((item) => ({
      ...(mongoose.Types.ObjectId.isValid(item._id) ? { _id: item._id } : {}),
      fileName: typeof item.fileName === 'string' ? item.fileName.trim() : '',
      originalName: typeof item.originalName === 'string' ? item.originalName.trim() : '',
      fileUrl: item.fileUrl.trim(),
      fileType: typeof item.fileType === 'string' ? item.fileType.trim() : '',
      fileSize:
        Number.isFinite(Number(item.fileSize)) && Number(item.fileSize) >= 0
          ? Number(item.fileSize)
          : 0
    }));
};

/**
 * Sanitize a note checklist payload array, filtering out blank items.
 */
export const sanitizeChecklist = (raw) => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
    .map((item) => ({
      ...(mongoose.Types.ObjectId.isValid(item._id) ? { _id: item._id } : {}),
      text: item.text.trim(),
      checked: Boolean(item.checked)
    }));
};
