// Web only: Skia (card faces) needs CanvasKit loaded before any app code runs.
import '@expo/metro-runtime'
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web'

LoadSkiaWeb({ locateFile: () => '/canvaskit.wasm' })
  .catch((e) => console.warn('Skia web failed to load; card faces will be blank', e))
  .then(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-router/entry')
  })
