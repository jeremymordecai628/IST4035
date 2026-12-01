/*
 * routes/reportRoutes.js  (Member 2: reporting routes)
 *
 *   GET  /report/lost    show the Report Lost Item form
 *   POST /report/lost    validate + save a lost item
 *   GET  /report/found   show the Report Found Item form
 *   POST /report/found   validate + save a found item
 *
 * Mounted in server.js with:  app.use('/', require('./routes/reportRoutes'));
 * (Adapted to the team's shared data format: data/items.json through utils/fileStorage.js)
 */
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const fileStorage = require('../utils/fileStorage');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME = { 'image/jpeg': '.jpg', 'image/png': '.png' };
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png'];

/* ---------- shared lists (same lists as routes/itemRoutes.js, so the browse filters match) ---------- */
const META = {
  categories: ['Electronics', 'Bags', 'Books and Stationery', 'Clothing', 'Keys', 'ID Cards and Wallets', 'Water Bottles', 'Other'],
  locations: ['Library', 'Cafeteria', 'Student Centre', 'Lecture Halls', 'Computer Labs', 'Sports Grounds', 'Parking', 'Security Office', 'Other'],
  storageOptions: ['I still have it with me', 'Handed to the Security Office', 'Left where I found it']
};

/* ---------- JSON data helpers (data/items.json holds a list of reports) ---------- */
function readItems() {
  const items = fileStorage.readData('items');
  return Array.isArray(items) ? items : [];
}
function saveItems(items) {
  fileStorage.writeData('items', items);
}
const newId = (type) => (type === 'found' ? 'FND-' : 'LST-') + crypto.randomBytes(3).toString('hex').toUpperCase();

/* ---------- Multer: optional image upload ---------- */
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  // never trust the client's file name: generate our own
  filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + ALLOWED_MIME[file.mimetype])
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const extOk = ALLOWED_EXT.includes(path.extname(file.originalname).toLowerCase());
    if (!ALLOWED_MIME[file.mimetype] || !extOk) {
      const err = new Error('Only JPG, JPEG and PNG images are allowed.');
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    cb(null, true);
  }
}).single('image');

// The first bytes of a real JPG / PNG file. Stops a renamed .exe or .html passing as an image.
function hasImageSignature(file) {
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(8);
  fs.readSync(fd, buf, 0, 8, 0);
  fs.closeSync(fd);
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return isJpg || isPng;
}
const removeFile = (file) => file && fs.unlink(file, () => {});

/* ---------- server-side validation ---------- */
const clean = (v, max = 1000) => String(v ?? '').trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,17}$/;
const ID_RE = /^[A-Za-z0-9-]{4,12}$/;

function validateReport(type, body, meta) {
  const v = {
    title: clean(body.title, 80), category: clean(body.category), location: clean(body.location),
    locationDetail: clean(body.locationDetail, 120), date: clean(body.date, 10),
    description: clean(body.description, 800), name: clean(body.name, 80),
    email: clean(body.email, 120).toLowerCase(), studentId: clean(body.studentId, 12), phone: clean(body.phone, 20),
    storedAt: type === 'found' ? clean(body.storedAt) : '',
    secretDetail: type === 'found' ? clean(body.secretDetail, 300) : ''
  };
  const e = {};

  if (v.title.length < 3) e.title = 'Enter an item name of at least 3 characters.';
  if (!meta.categories.includes(v.category)) e.category = 'Choose a category from the list.';
  if (!meta.locations.includes(v.location)) e.location = 'Choose a campus location from the list.';

  const when = new Date(v.date);
  const yearAgo = new Date(); yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || isNaN(when)) e.date = 'Enter a valid date.';
  else if (when > new Date()) e.date = 'The date cannot be in the future.';
  else if (when < yearAgo) e.date = 'The date cannot be more than a year ago.';

  if (v.description.length < 10) e.description = 'Describe the item in at least 10 characters (colour, brand, marks).';
  if (v.name.length < 2) e.name = 'Enter your full name.';
  if (!EMAIL_RE.test(v.email)) e.email = 'Enter a valid email address.';
  if (v.studentId && !ID_RE.test(v.studentId)) e.studentId = 'Use 4 to 12 letters or digits.';
  if (v.phone && !PHONE_RE.test(v.phone)) e.phone = 'Enter a valid phone number, e.g. +254 712 345 678.';
  if (type === 'found' && !meta.storageOptions.includes(v.storedAt)) e.storedAt = 'Tell us where the item is now.';

  return { values: v, errors: e };
}

/* ---------- rendering ---------- */
function renderForm(res, type, { values = {}, errors = {}, message = '', status = 200 } = {}) {
  res.status(status).render(type === 'found' ? 'report-found' : 'report-lost', {
    type,
    meta: META,
    values,
    errors,
    title: type === 'found' ? 'Report Found Item' : 'Report Lost Item',
    active: type,
    message,
    today: new Date().toISOString().slice(0, 10),
    maxImageMB: MAX_IMAGE_BYTES / (1024 * 1024)
  });
}

function showForm(type) {
  return (req, res) => renderForm(res, type);
}

function submitReport(type) {
  return (req, res) => {
    // run Multer first so we can turn its errors into friendly form messages
    upload(req, res, (uploadErr) => {
      if (uploadErr) {
        let message = 'The image could not be uploaded. Try a different file.';
        if (uploadErr.code === 'LIMIT_FILE_SIZE') message = 'The image is too large. The limit is 2 MB.';
        else if (uploadErr.code === 'INVALID_FILE_TYPE') message = uploadErr.message;
        else if (uploadErr.code === 'LIMIT_UNEXPECTED_FILE' || uploadErr.code === 'LIMIT_FILE_COUNT') message = 'Upload one image only.';
        return renderForm(res, type, { values: req.body || {}, errors: { image: message }, message, status: 400 });
      }

      const { values, errors } = validateReport(type, req.body || {}, META);
      const filePath = req.file ? req.file.path : null;

      if (filePath && !hasImageSignature(filePath)) {
        errors.image = 'That file is not a valid JPG or PNG image.';
      }
      if (Object.keys(errors).length) {
        removeFile(filePath); // don't keep uploads from rejected reports
        return renderForm(res, type, {
          values, errors, status: 422,
          message: 'Please fix the highlighted fields and submit again.'
        });
      }

      // field names follow the team's data format (see data/items.json)
      const item = {
        id: newId(type),
        reportType: type,
        itemName: values.title,
        category: values.category,
        description: values.description,
        location: values.location,
        locationDetail: values.locationDetail,
        eventDate: values.date,
        storageLocation: values.storedAt,
        verificationDetail: values.secretDetail,
        imagePath: req.file ? '/uploads/' + req.file.filename : '',
        status: 'Open',
        createdAt: new Date().toISOString(),
        reporterName: values.name,
        reporterEmail: values.email,
        reporterPhone: values.phone,
        reporterStudentId: values.studentId
      };
      try {
        const items = readItems();
        items.push(item);
        saveItems(items);
      } catch (err) {
        console.error(err);
        removeFile(filePath);
        return renderForm(res, type, { values, status: 500, message: 'We could not save your report. Please try again.' });
      }
      // Post/Redirect/Get: refreshing the page will not submit the report twice.
      // The browse page shows the green success banner.
      res.redirect('/items?success=' + type);
    });
  };
}

/* ---------- reporting routes ---------- */
router.get('/report/lost', showForm('lost'));
router.post('/report/lost', submitReport('lost'));
router.get('/report/found', showForm('found'));
router.post('/report/found', submitReport('found'));

module.exports = router;
