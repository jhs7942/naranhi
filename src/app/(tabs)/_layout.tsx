import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/TabBar';
import { colors } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.ground } }}>
      <Tabs.Screen name="index" options={{ sceneStyle: { backgroundColor: colors.note.ground } }} />
      <Tabs.Screen name="records" options={{ sceneStyle: { backgroundColor: colors.groundViolet } }} />
      <Tabs.Screen name="album" options={{ sceneStyle: { backgroundColor: colors.groundFilm } }} />
      <Tabs.Screen name="schedule" />
    </Tabs>
  );
}
