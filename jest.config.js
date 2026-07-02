export default {
  projects: [
    {
      displayName: 'backend',
      testEnvironment: 'node',
      transform: {},
      testMatch: [
        '**/backend-node/__tests__/**/*.test.js',
        '**/backend-node/__tests__/**/*.test.mjs',
      ],
      moduleNameMapper: {},
    },
    {
      displayName: 'frontend',
      testEnvironment: 'jsdom',
      transform: {},
      testMatch: [
        '**/frontend/__tests__/**/*.test.js',
        '**/frontend/__tests__/**/*.test.mjs',
      ],
      moduleNameMapper: {
        '^../libs/three.module.js$': '<rootDir>/frontend/__tests__/__mocks__/three.module.js',
        '^../../libs/three.module.js$': '<rootDir>/frontend/__tests__/__mocks__/three.module.js',
      },
    },
  ],
};
