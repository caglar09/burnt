module.exports = {
  testEnvironment:"node",
  testMatch:["<rootDir>/src/**/__tests__/**/*.test.ts"],
  transform:{"^.+\\.tsx?$":["ts-jest",{tsconfig:{module:"commonjs",jsx:"react",esModuleInterop:true,isolatedModules:true},diagnostics:false}]},
  moduleNameMapper:{"^react-native$":"<rootDir>/tests/react-native-stub.js"}
};
