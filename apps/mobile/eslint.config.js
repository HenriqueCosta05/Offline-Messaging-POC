// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const { boundaries, imports, metrics } = require("../../eslint.base.config.cjs");

// Layer map: ../../docs/CONVENTIONS.md#mobile. Each layer lists the @/ folders it may import.
const FRAMEWORKS = {
  react: "^react(/|$)",
  reactNative: "^react-",
  expo: "^(expo|@expo/)",
  matrix: "^@unomed/",
};

const layer = (folder, { allowed, frameworks = [] }) => ({
  files: [`src/${folder}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [
        {
          regex: `^@/(?!(${allowed.join("|")})/)`,
          message: `A camada '${folder}' só importa de: ${allowed.join(", ")}. Ver docs/CONVENTIONS.md#mobile.`,
        },
        {
          regex: Object.entries(FRAMEWORKS)
            .filter(([name]) => !frameworks.includes(name))
            .map(([, pattern]) => `(${pattern})`)
            .join("|"),
          message: `A camada '${folder}' não depende deste framework. Ver docs/CONVENTIONS.md#mobile.`,
        },
        { group: ["../*"], message: "Use o alias @/ entre pastas." },
      ],
    }],
  },
});

module.exports = defineConfig([
  expoConfig,
  { ignores: ["dist/*", "coverage/*", ".expo/*"] },
  boundaries,
  imports,
  ...metrics,
  layer("adapters", { allowed: ["adapters"], frameworks: ["reactNative", "expo", "matrix"] }),
  layer("state", { allowed: ["state"], frameworks: ["react"] }),
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: { "no-restricted-imports": "off" },
  },
]);
