const jwt = require('jsonwebtoken');
const token = jwt.sign(
  { sub: '00000000-0000-0000-0000-000000000001' },
  'my-super-secret-jwt-key-for-development-only-32chars',
  { expiresIn: '30d' }
);
console.log(token);
