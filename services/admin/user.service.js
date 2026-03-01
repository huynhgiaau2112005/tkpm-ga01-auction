import bcrypt from 'bcryptjs';
import * as userModel from '../../models/user.model.js';
import * as upgradeRequestModel from '../../models/upgradeRequest.model.js';

export async function loadAllUsers() {
  return userModel.loadAllUsers();
}

export async function findUserById(id) {
  return userModel.findById(id);
}

export async function addUser(body) {
  const { fullname, email, address, date_of_birth, role, email_verified, password } = body;
  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = {
    fullname,
    email,
    address,
    date_of_birth: date_of_birth || null,
    role,
    email_verified: email_verified === 'true',
    password_hash: hashedPassword,
    created_at: new Date(),
    updated_at: new Date(),
  };
  return userModel.add(newUser);
}

export async function updateUser(id, body) {
  const { fullname, email, address, date_of_birth, role, email_verified } = body;
  const updateData = {
    fullname,
    email,
    address,
    date_of_birth: date_of_birth || null,
    role,
    email_verified: email_verified === 'true',
    updated_at: new Date(),
  };
  return userModel.update(id, updateData);
}

export async function resetPassword(id, defaultPassword = '123') {
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);
  const user = await userModel.findById(id);
  await userModel.update(id, { password_hash: hashedPassword, updated_at: new Date() });
  return { user, defaultPassword };
}

export async function deleteUser(id) {
  return userModel.deleteUser(id);
}

export async function loadAllUpgradeRequests() {
  return upgradeRequestModel.loadAllUpgradeRequests();
}

export async function approveUpgrade(id, bidderId) {
  await upgradeRequestModel.approveUpgradeRequest(id);
  await userModel.updateUserRoleToSeller(bidderId);
}

export async function rejectUpgrade(id, adminNote) {
  return upgradeRequestModel.rejectUpgradeRequest(id, adminNote);
}
