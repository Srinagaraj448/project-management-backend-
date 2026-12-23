const Settings = require(
  "./settings.model"
);

const getOrCreateSettings =
  async (userId) => {
    let settings =
      await Settings.findOne({
        user: userId,
      });

    if (!settings) {
      settings =
        await Settings.create({
          user: userId,
        });
    }

    return settings;
  };

const updateUserSettings =
  async (
    userId,
    settingsData
  ) => {
    return Settings.findOneAndUpdate(
      {
        user: userId,
      },
      {
        $set: {
          appearance:
            settingsData.appearance,

          notifications:
            settingsData.notifications,

          preferences:
            settingsData.preferences,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );
  };

const deleteUserSettings =
  async (userId) => {
    return Settings.findOneAndDelete({
      user: userId,
    });
  };

module.exports = {
  getOrCreateSettings,
  updateUserSettings,
  deleteUserSettings,
};