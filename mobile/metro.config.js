const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// The website's list of sub cities and neighbourhoods, shared rather than copied.
config.watchFolders = [path.resolve(__dirname, "../lib/locations")];

module.exports = config;
