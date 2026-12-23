const User = require("../auth/auth.model");

const findAllUsers = async () => {
  return User.find()
    .select("-password")
    .sort({
      createdAt: -1,
    });
};

const findUserById = async (id) => {
  return User.findById(id).select(
    "-password"
  );
};

const updateUserRoleById = async (
  id,
  role
) => {
  return User.findByIdAndUpdate(
    id,
    {
      role,
    },
    {
      new: true,
      runValidators: true,
    }
  ).select("-password");
};

const updateUserStatusById = async (
  id,
  isActive
) => {
  return User.findByIdAndUpdate(
    id,
    {
      isActive,
    },
    {
      new: true,
      runValidators: true,
    }
  ).select("-password");
};

const deleteUserById = async (id) => {
  return User.findByIdAndDelete(id);
};

module.exports = {
  findAllUsers,
  findUserById,
  updateUserRoleById,
  updateUserStatusById,
  deleteUserById,
};