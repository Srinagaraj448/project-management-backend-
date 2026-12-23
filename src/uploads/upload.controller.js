const fs = require("fs");
const path = require("path");

const {
  createUpload,
  findUploads,
  findUploadById,
  deleteUploadById,
} = require("./upload.service");

// Upload file
const uploadFile = async (
  req,
  res
) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message:
          "Please select a file",
      });
    }

    const fileUrl =
      `${req.protocol}://${req.get(
        "host"
      )}/uploads/${req.file.filename}`;

    const upload =
      await createUpload({
        originalName:
          req.file.originalname,

        fileName:
          req.file.filename,

        mimeType:
          req.file.mimetype,

        size:
          req.file.size,

        path:
          req.file.path,

        url:
          fileUrl,

        uploadedBy:
          req.user.userId,
      });

    const populatedUpload =
      await findUploadById(
        upload._id
      );

    return res.status(201).json({
      success: true,
      message:
        "File uploaded successfully",
      upload:
        populatedUpload,
    });
  } catch (error) {
    console.error(
      "Upload file error:",
      error
    );

    if (
      req.file &&
      fs.existsSync(req.file.path)
    ) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(500).json({
      success: false,
      message:
        error.message ||
        "Unable to upload file",
    });
  }
};

// Get uploaded files
const getUploads = async (
  req,
  res
) => {
  try {
    const uploads =
      await findUploads(
        req.user
      );

    return res.status(200).json({
      success: true,
      uploads,
    });
  } catch (error) {
    console.error(
      "Get uploads error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load files",
    });
  }
};

// Download file
const downloadFile = async (
  req,
  res
) => {
  try {
    const upload =
      await findUploadById(
        req.params.id
      );

    if (!upload) {
      return res.status(404).json({
        success: false,
        message: "File not found",
      });
    }

    const canAccess =
      upload.uploadedBy._id
        .toString() ===
        req.user.userId ||
      [
        "admin",
        "manager",
      ].includes(
        req.user.role
      );

    if (!canAccess) {
      return res.status(403).json({
        success: false,
        message:
          "You cannot access this file",
      });
    }

    const filePath =
      path.resolve(upload.path);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message:
          "File is missing from server",
      });
    }

    return res.download(
      filePath,
      upload.originalName
    );
  } catch (error) {
    console.error(
      "Download file error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to download file",
    });
  }
};

// Delete file
const deleteFile = async (
  req,
  res
) => {
  try {
    const upload =
      await findUploadById(
        req.params.id
      );

    if (!upload) {
      return res.status(404).json({
        success: false,
        message: "File not found",
      });
    }

    const uploadedById =
      upload.uploadedBy._id
        .toString();

    const canDelete =
      uploadedById ===
        req.user.userId ||
      [
        "admin",
        "manager",
      ].includes(
        req.user.role
      );

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        message:
          "You cannot delete this file",
      });
    }

    if (
      upload.path &&
      fs.existsSync(upload.path)
    ) {
      fs.unlinkSync(upload.path);
    }

    await deleteUploadById(
      upload._id
    );

    return res.status(200).json({
      success: true,
      message:
        "File deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete file error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to delete file",
    });
  }
};

module.exports = {
  uploadFile,
  getUploads,
  downloadFile,
  deleteFile,
};