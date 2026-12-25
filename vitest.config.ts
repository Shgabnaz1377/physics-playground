import { mergeConfig, defineConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
      // A few numerical checks (drum modes, the phased array) take a couple of seconds alone and
      // can pass the default 5 s when every test file runs at once on a small machine.
      testTimeout: 20000,
    },
  }),
)
