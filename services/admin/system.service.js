import * as systemSettingModel from '../../models/systemSetting.model.js';

const DEFAULT_SETTINGS = {
  new_product_limit_minutes: 60,
  auto_extend_trigger_minutes: 5,
  auto_extend_duration_minutes: 10,
};

function arrayToSettings(settingsArray) {
  const settings = { ...DEFAULT_SETTINGS };
  if (settingsArray && settingsArray.length > 0) {
    settingsArray.forEach((s) => {
      settings[s.key] = parseInt(s.value, 10);
    });
  }
  return settings;
}

export async function getSettings() {
  const settingsArray = await systemSettingModel.getAllSettings();
  return arrayToSettings(settingsArray);
}

export async function updateSettings(body) {
  const { new_product_limit_minutes, auto_extend_trigger_minutes, auto_extend_duration_minutes } = body;
  await systemSettingModel.updateSetting('new_product_limit_minutes', new_product_limit_minutes);
  await systemSettingModel.updateSetting('auto_extend_trigger_minutes', auto_extend_trigger_minutes);
  await systemSettingModel.updateSetting('auto_extend_duration_minutes', auto_extend_duration_minutes);
}

export async function getSettingsAfterError() {
  const settingsArray = await systemSettingModel.getAllSettings();
  return arrayToSettings(settingsArray);
}
