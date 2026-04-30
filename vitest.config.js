import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    testTimeout: 5000,
    // Parameterized tests can produce many cases — keep output compact
    reporters: 'default',
  },
})
