import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono'
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk'
import { Unbounded_500Medium, Unbounded_700Bold, Unbounded_900Black } from '@expo-google-fonts/unbounded'
import { useFonts } from 'expo-font'
import { Stack, usePathname } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { BottomNav } from '../components/BottomNav'
import { Toaster } from '../components/Toast'
import type { Screen } from '../lib/store'
import { C } from '../lib/theme'
import { ensureFonts } from '../three/faceTexture'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

const NAV_SCREENS: Record<string, Screen> = { '/': 'home', '/results': 'results', '/compare': 'compare', '/saved': 'saved' }

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Unbounded_500Medium, Unbounded_700Bold, Unbounded_900Black,
    SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold,
    JetBrainsMono_500Medium, JetBrainsMono_700Bold,
  })
  useEffect(() => { ensureFonts() }, [])
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => undefined) }, [loaded, error])
  const path = usePathname()
  const navScreen = NAV_SCREENS[path]
  if (!loaded && !error) return null

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.ink }}>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ink }, animation: 'slide_from_right', animationDuration: 280 }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="results" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="compare" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="saved" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="detail" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
        {navScreen && <BottomNav screen={navScreen} />}
        <Toaster />
      </View>
    </GestureHandlerRootView>
  )
}
