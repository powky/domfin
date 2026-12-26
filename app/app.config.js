// app.json, with what a build for the App Store sets from outside
// (fastlane/Fastfile): its build number, which goes up with each upload, and
// the Apple team that signs it, which is whoever publishes the app's.
module.exports = ({ config }) => {
  const { IOS_BUILD_NUMBER: buildNumber, APPLE_TEAM_ID: appleTeamId } = process.env;
  return {
    ...config,
    ios: {
      ...config.ios,
      ...(buildNumber ? { buildNumber } : undefined),
      ...(appleTeamId ? { appleTeamId } : undefined),
    },
  };
};
