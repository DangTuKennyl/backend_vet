// backend/src/middleware/auth.js
const jwt = require('jsonwebtoken');

const auth = (roles) => {
  // ✅ Nếu không truyền roles, mặc định là []
  if (!roles) roles = [];
  // ✅ Nếu truyền roles là chuỗi đơn, chuyển thành mảng
  if (typeof roles === 'string') roles = [roles];

  return (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token)
      return res.status(401).json({ success: false, error: 'No token' });

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // ✅ Nếu route có quy định quyền mà người dùng không đủ quyền → chặn
      if (roles.length && !roles.includes(decoded.role)) {
        return res
          .status(403)
          .json({ success: false, error: 'Forbidden (insufficient role)' });
      }

      req.user = decoded;
      next();
    } catch (err) {
      res.status(401).json({ success: false, error: 'Invalid token' });
    }
  };
};


module.exports = auth;