import type { Config } from 'jest';

/**
 * Jest configuration for the Next.js frontend.
 * Uses ts-jest to handle TypeScript and jest-environment-jsdom for DOM APIs.
 * A separate tsconfig.test.json switches moduleResolution to "node" which
 * ts-jest requires (the app tsconfig uses "bundler" for Next.js Turbopack).
 */
const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'jest-environment-jsdom',
  roots: ['<rootDir>'],
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}', '**/*.test.{ts,tsx}'],
  moduleNameMapper: {
    // Resolve @/* path alias to the project root
    '^@/(.*)$': '<rootDir>/$1',
  },
  transform: {
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: './tsconfig.test.json',
      },
    ],
  },
  // Extend Jest matchers with @testing-library/jest-dom
  setupFilesAfterEnv: ['@testing-library/jest-dom'],
  testPathIgnorePatterns: ['/node_modules/', '/.next/'],
};

export default config;
