const Upload = require(
  "./upload.model"
);

// Create one upload record
const createUpload = async (
  uploadData
) => {
  return Upload.create(
    uploadData
  );
};

// Get uploaded files
const findUploads = async (
  user
) => {
  const filter =
    user.role === "admin" ||
    user.role === "manager"
      ? {}
      : {
          uploadedBy:
            user.userId,
        };

  return Upload.find(filter)
    .populate(
      "uploadedBy",
      "name email role"
    )
    .sort({
      createdAt: -1,
    });
};

// Get one uploaded file
const findUploadById = async (
  id
) => {
  return Upload.findById(id)
    .populate(
      "uploadedBy",
      "name email role"
    );
};

// Delete upload record
const deleteUploadById = async (
  id
) => {
  return Upload.findByIdAndDelete(
    id
  );
};

module.exports = {
  createUpload,
  findUploads,
  findUploadById,
  deleteUploadById,
};