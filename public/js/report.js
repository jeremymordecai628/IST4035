/*
 * public/js/report.js  (Member 2)
 * Client-side validation for the report forms. It gives instant feedback, but the
 * server (routes/itemRoutes.js) repeats every check because the browser can be bypassed.
 */
(function () {
  const form = document.getElementById('reportForm');
  if (!form) return;

  const type = form.dataset.type;
  const MAX_BYTES = Number(form.dataset.maxMb) * 1024 * 1024;
  const summary = document.getElementById('clientSummary');
  const serverMessage = document.getElementById('serverMessage');
  const preview = document.getElementById('imagePreview');
  const image = form.elements.image;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PHONE_RE = /^\+?[0-9][0-9\s-]{6,17}$/;
  const ID_RE = /^[A-Za-z0-9-]{4,12}$/;
  const val = (name) => form.elements[name].value.trim();

  /* one function per field; returns an error message, or '' when the field is fine */
  const rules = {
    title: () => (val('title').length < 3 ? 'Enter an item name of at least 3 characters.' : ''),
    category: () => (val('category') ? '' : 'Choose a category from the list.'),
    location: () => (val('location') ? '' : 'Choose a campus location from the list.'),
    date: () => {
      const v = val('date');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v))) return 'Enter a valid date.';
      const d = new Date(v), yearAgo = new Date();
      yearAgo.setFullYear(yearAgo.getFullYear() - 1);
      if (d > new Date()) return 'The date cannot be in the future.';
      if (d < yearAgo) return 'The date cannot be more than a year ago.';
      return '';
    },
    description: () => (val('description').length < 10 ? 'Describe the item in at least 10 characters (colour, brand, marks).' : ''),
    name: () => (val('name').length < 2 ? 'Enter your full name.' : ''),
    email: () => (EMAIL_RE.test(val('email')) ? '' : 'Enter a valid email address.'),
    studentId: () => (!val('studentId') || ID_RE.test(val('studentId')) ? '' : 'Use 4 to 12 letters or digits.'),
    phone: () => (!val('phone') || PHONE_RE.test(val('phone')) ? '' : 'Enter a valid phone number, e.g. +254 712 345 678.'),
    image: () => {
      const f = image.files[0];
      if (!f) return ''; // the photo is optional
      if (!/\.(jpe?g|png)$/i.test(f.name) || !/^image\/(jpeg|png)$/.test(f.type)) return 'Only JPG, JPEG and PNG images are allowed.';
      if (f.size > MAX_BYTES) return `The image is too large. The limit is ${form.dataset.maxMb} MB.`;
      return '';
    }
  };
  if (type === 'found') rules.storedAt = () => (val('storedAt') ? '' : 'Tell us where the item is now.');

  function setError(name, message) {
    const field = form.elements[name];
    const out = document.getElementById('err-' + name);
    if (out) out.textContent = message;
    field.classList.toggle('rp-invalid', Boolean(message));
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return message;
  }
  const check = (name) => setError(name, rules[name]());

  /* validate a field when the person leaves it, and re-check as they fix it */
  Object.keys(rules).forEach((name) => {
    const field = form.elements[name];
    field.addEventListener('blur', () => check(name));
    field.addEventListener(field.tagName === 'SELECT' || field.type === 'file' ? 'change' : 'input', () => {
      if (field.classList.contains('rp-invalid')) check(name);
    });
  });

  /* description counter */
  const desc = form.elements.description, count = document.getElementById('descCount');
  const updateCount = () => { count.textContent = desc.value.length; };
  desc.addEventListener('input', updateCount); updateCount();

  /* image preview and early checks */
  image.addEventListener('change', () => {
    preview.hidden = true;
    if (check('image') || !image.files[0]) { if (!image.files[0]) setError('image', ''); else image.value = ''; return; }
    preview.src = URL.createObjectURL(image.files[0]);
    preview.hidden = false;
  });

  /* submit */
  form.addEventListener('submit', (e) => {
    const errors = Object.keys(rules).map((name) => [name, check(name)]).filter(([, m]) => m);
    if (!errors.length) {
      const btn = document.getElementById('submitBtn');
      btn.disabled = true; btn.textContent = 'Sending…'; // stops double submission
      return;
    }
    e.preventDefault();
    if (serverMessage) serverMessage.hidden = true;
    summary.hidden = false;
    summary.textContent = `Please fix ${errors.length} ${errors.length === 1 ? 'field' : 'fields'} before submitting.`;
    form.elements[errors[0][0]].focus(); // jump to the first problem
  });

  /* when the server sent errors back, send keyboard focus to the message */
  if (serverMessage) serverMessage.focus();
})();
