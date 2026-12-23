const express = require(
  "express"
);

const {
  uploadFile,
  getUploads,
  downloadFile,
  deleteFile,
} = require(
  "./upload.controller"
);

const {
  upload,
} = require(
  "./upload.middleware"
);

const {
  protect,
} = require(
  "../auth/auth.middleware"
);

const router =
  express.Router();

router.use(protect);

router
  .route("/")
  .get(getUploads)
  .post(
    upload.single("file"),
    uploadFile
  );

router.get(
  "/:id/download",
  downloadFile
);

router.delete(
  "/:id",
  deleteFile
);

module.exports = router;