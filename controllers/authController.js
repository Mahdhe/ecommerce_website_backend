const User = require('../models/User');
const generateToken = require('../utils/generateToken');

// @POST /api/auth/register
exports.register = async (req, res) => {
  const { name, email, password, phone } = req.body;
  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ message: 'Email already registered' });

  const user = await User.create({ name, email, password, phone });
  res.status(201).json({
    _id: user._id, name: user.name, email: user.email,
    role: user.role, token: generateToken(user._id, user.role),
  });
};

// @POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  res.json({
    _id: user._id, name: user.name, email: user.email,
    role: user.role, token: generateToken(user._id, user.role),
  });
};

// @GET /api/auth/me
exports.getMe = async (req, res) => {
  res.json(req.user);
};