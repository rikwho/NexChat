const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const { mediaUpload } = require('../middleware/upload');
const cloudinaryService = require('../services/cloudinaryService');

router.use(protect);

// Upload any media file (image, video, audio, document)
router.post('/media', mediaUpload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });

  res.json({
    success: true,
    file: {
      url: req.file.path,
      publicId: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    },
  });
});

// Delete a file from Cloudinary
router.delete('/media/:publicId', async (req, res) => {
  await cloudinaryService.deleteFile(req.params.publicId);
  res.json({ success: true });
});

module.exports = router;
