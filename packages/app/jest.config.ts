import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.(ts|mjs|js)$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
        useESM: false
      }
    ]
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@angular|zone.js|rxjs|@mockoon|tslib)/)'
  ],
  setupFilesAfterEnv: ['<rootDir>/src/renderer/setup-jest.ts'],
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  moduleNameMapper: {
    '^@mockoon/(.*)$': '<rootDir>/src/renderer/__mocks__/@mockoon/commons.ts',
    '^src/(.*)$': '<rootDir>/src/$1'
  },
  moduleFileExtensions: ['ts', 'mjs', 'js', 'json']
};

export default config;
