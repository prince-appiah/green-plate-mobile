import { ExpoConfig } from "expo/config";
import { withAppBuildGradle } from "expo/config-plugins";
import "tsx/cjs";

// Reversed iOS client id ("<id>.apps.googleusercontent.com" -> "com.googleusercontent.apps.<id>"),
// registered as a URL scheme so Google Sign-In can redirect back to the app.
const googleIosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.split(".").reverse().join(".");

const releaseSigning = `
android {
    signingConfigs {
        release {
            if (project.hasProperty('MYAPP_UPLOAD_STORE_FILE')) {
                storeFile file(MYAPP_UPLOAD_STORE_FILE)
                storePassword MYAPP_UPLOAD_STORE_PASSWORD
                keyAlias MYAPP_UPLOAD_KEY_ALIAS
                keyPassword MYAPP_UPLOAD_KEY_PASSWORD
            }
        }
    }
    buildTypes.release.signingConfig signingConfigs.release
}
`;

const withReleaseSigning = (config: ExpoConfig) =>
  withAppBuildGradle(config, (gradle) => {
    gradle.modResults.contents += releaseSigning;
    return gradle;
  });

module.exports = ({ config }: { config: ExpoConfig }): ExpoConfig => {
  return withReleaseSigning({
    name: "clean-plate",
    slug: "clean-plate",
    scheme: process.env.APP_SCHEME || "greenplate",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    android: {
      package: "com.cleanplate.app",
      adaptiveIcon: {
        backgroundColor: "#eff2f0",
      },
      permissions: ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"],
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.cleanplate.app",
    },
    web: {
      output: "server",
    },
    plugins: [
      [
        "expo-asset",
        {
          assets: ["./src/assets/images/"],
        },
      ],
      "@react-native-community/datetimepicker",
      [
        "expo-image-picker",
        {
          photosPermission: "The app accesses your photos to let you share them.",
          cameraPermission: "The app accesses your camera to let you take photos.",
        },
      ],
      [
        "expo-camera",
        {
          cameraPermission: "The app needs access to your camera to scan QR codes for order pickup verification.",
        },
      ],
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission:
            "Allow $(PRODUCT_NAME) to use your location to show nearby restaurants and help you find food deals.",
          locationAlwaysPermission:
            "Allow $(PRODUCT_NAME) to use your location to show nearby restaurants and help you find food deals.",
          locationWhenInUsePermission:
            "Allow $(PRODUCT_NAME) to use your location to show nearby restaurants and help you find food deals.",
        },
      ],
      "@rnmapbox/maps",
      ["@react-native-google-signin/google-signin", { iosUrlScheme: googleIosUrlScheme }],
    ],
    extra: {
      eas: {
        projectId: "060f719c-255b-4ea6-b839-76589f54cb67",
      },
    },
  });
};
