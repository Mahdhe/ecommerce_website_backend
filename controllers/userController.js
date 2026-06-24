const User = require('../models/User');
const bcrypt = require('bcryptjs');

// @PUT /api/users/profile — update own profile
exports.updateProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  user.name    = req.body.name    || user.name;
  user.phone   = req.body.phone   || user.phone;
  user.address = req.body.address || user.address;

  if (req.body.email && req.body.email !== user.email) {
    const taken = await User.findOne({ email: req.body.email });
    if (taken) return res.status(400).json({ message: 'Email already in use' });
    user.email = req.body.email;
  }

  if (req.body.currentPassword && req.body.newPassword) {
    const match = await user.matchPassword(req.body.currentPassword);
    if (!match) return res.status(400).json({ message: 'Current password is incorrect' });
    user.password = req.body.newPassword;
  }

  const updated = await user.save();
  res.json({ _id: updated._id, name: updated.name, email: updated.email, phone: updated.phone, address: updated.address, role: updated.role });
};

// ---- STOREKEEPER ----

// @GET /api/users/admin/all
exports.getAllUsers = async (req, res) => {
  const users = await User.find({}).select('-password').sort({ createdAt: -1 });
  res.json(users);
};