// src/services/userService.js
const User = require("../models/user.model");
const logger = require("../utils/logger");

const getProfile = async (userId) => {
  const user = await User.findById(userId).select("-password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  return user;
};

const updateProfile = async (userId, updates, email) => {
  if (Array.isArray(updates.profile?.skills)) {
    updates.profile.skills = updates.profile.skills
      .map((skill) => (typeof skill === "string" ? { name: skill } : skill))
      .filter((skill) => skill && skill.name);
  }

  if (updates.profile || updates.preferences || updates.settings) {
    const existing = await User.findById(userId).lean();
    if (!existing) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    if (updates.profile) {
      const currentProfile = existing.profile || {};
      updates.profile = {
        ...currentProfile,
        ...updates.profile,
        location: {
          ...(currentProfile.location || {}),
          ...(updates.profile.location || {}),
        },
      };
    }

    if (updates.preferences) {
      const currentPreferences = existing.preferences || {};
      updates.preferences = {
        ...currentPreferences,
        ...updates.preferences,
        salaryRange: {
          ...(currentPreferences.salaryRange || {}),
          ...(updates.preferences.salaryRange || {}),
        },
      };
    }

    if (updates.settings) {
      updates.settings = {
        ...(existing.settings || {}),
        ...updates.settings,
      };
    }
  }

  const user = await User.findByIdAndUpdate(userId, updates, {
    new: true,
    runValidators: true,
  }).select("-password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  logger.log(`[Profile Update] User ${user.email} updated profile`);
  return user;
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const isValid = await user.comparePassword(currentPassword);
  if (!isValid) {
    const error = new Error("Current password is incorrect");
    error.statusCode = 401;
    throw error;
  }

  user.password = newPassword;
  await user.save();
  logger.log(`[Password Change] User ${user.email} changed password`);
  return true;
};

const getUserById = async (id) => {
  const user = await User.findById(id).select("-password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  return user;
};

const deleteUser = async (id, adminEmail) => {
  const user = await User.findByIdAndDelete(id);
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  logger.log(`[User Deleted] Admin ${adminEmail} deleted user ${user.email}`);
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  getUserById,
  deleteUser,
};
