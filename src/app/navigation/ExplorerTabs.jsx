import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '../../shared/interfaces/theme/index.js';
import { ENABLE_ROUTES } from '../../shared/featureFlags.js';
import { RadarScreen } from '../../contexts/radar/interfaces/RadarScreen.jsx';
import { FavoritesScreen } from '../../contexts/community/interfaces/FavoritesScreen.jsx';
import { RoutesScreen } from '../../contexts/route/interfaces/RoutesScreen.jsx';
import { ProfileScreen } from '../../contexts/iam/interfaces/ProfileScreen.jsx';
import { HuariqueDetailScreen } from '../../contexts/radar/interfaces/HuariqueDetailScreen.jsx';
import { LiaChatScreen } from '../../contexts/messaging/interfaces/LiaChatScreen.jsx';
import { ConversationsScreen } from '../../contexts/messaging/interfaces/ConversationsScreen.jsx';
import { ReserveScreen } from '../../contexts/reservation/interfaces/ReserveScreen.jsx';
import { MyReservationsScreen } from '../../contexts/reservation/interfaces/MyReservationsScreen.jsx';
import { ReservationDetailScreen } from '../../contexts/reservation/interfaces/ReservationDetailScreen.jsx';
import { RouteSimulationScreen } from '../../contexts/route/interfaces/RouteSimulationScreen.jsx';

const Tab = createBottomTabNavigator();
const RadarStack = createNativeStackNavigator();
const FavoritesStack = createNativeStackNavigator();
const MessagesStack = createNativeStackNavigator();
const ReservationsStack = createNativeStackNavigator();
const RoutesStack = createNativeStackNavigator();

const TAB_ICONS = {
  Radar: 'radio-outline',
  Favoritos: 'heart-outline',
  Mensajes: 'chatbubbles-outline',
  Reservas: 'calendar-outline',
  Rutas: 'map-outline',
  Perfil: 'person-outline',
};

const HIDE_TAB_ROUTES = new Set(['LiaChat', 'HuariqueDetail', 'Reserve', 'ReservationDetail']);

function RadarTab() {
  return (
    <RadarStack.Navigator screenOptions={{ headerShown: false }}>
      <RadarStack.Screen name="RadarHome" component={RadarScreen} />
      <RadarStack.Screen name="HuariqueDetail" component={HuariqueDetailScreen} />
      <RadarStack.Screen name="LiaChat" component={LiaChatScreen} />
      <RadarStack.Screen name="Reserve" component={ReserveScreen} />
      <RadarStack.Screen name="ReservationDetail" component={ReservationDetailScreen} />
      <RadarStack.Screen name="RouteSimulation" component={RouteSimulationScreen} />
    </RadarStack.Navigator>
  );
}

function FavoritesTab() {
  return (
    <FavoritesStack.Navigator screenOptions={{ headerShown: false }}>
      <FavoritesStack.Screen name="FavoritesHome" component={FavoritesScreen} />
      <FavoritesStack.Screen name="HuariqueDetail" component={HuariqueDetailScreen} />
      <FavoritesStack.Screen name="LiaChat" component={LiaChatScreen} />
      <FavoritesStack.Screen name="Reserve" component={ReserveScreen} />
      <FavoritesStack.Screen name="ReservationDetail" component={ReservationDetailScreen} />
      <FavoritesStack.Screen name="RouteSimulation" component={RouteSimulationScreen} />
    </FavoritesStack.Navigator>
  );
}

function MessagesTab() {
  return (
    <MessagesStack.Navigator screenOptions={{ headerShown: false }}>
      <MessagesStack.Screen name="MessagesHome" component={ConversationsScreen} />
      <MessagesStack.Screen name="LiaChat" component={LiaChatScreen} />
      <MessagesStack.Screen name="HuariqueDetail" component={HuariqueDetailScreen} />
      <MessagesStack.Screen name="Reserve" component={ReserveScreen} />
      <MessagesStack.Screen name="ReservationDetail" component={ReservationDetailScreen} />
    </MessagesStack.Navigator>
  );
}

function ReservationsTab() {
  return (
    <ReservationsStack.Navigator screenOptions={{ headerShown: false }}>
      <ReservationsStack.Screen name="ReservationsHome" component={MyReservationsScreen} />
      <ReservationsStack.Screen name="ReservationDetail" component={ReservationDetailScreen} />
      <ReservationsStack.Screen name="HuariqueDetail" component={HuariqueDetailScreen} />
    </ReservationsStack.Navigator>
  );
}

function RoutesTab() {
  return (
    <RoutesStack.Navigator screenOptions={{ headerShown: false }}>
      <RoutesStack.Screen name="RoutesHome" component={RoutesScreen} />
      <RoutesStack.Screen name="RouteSimulation" component={RouteSimulationScreen} />
      <RoutesStack.Screen name="HuariqueDetail" component={HuariqueDetailScreen} />
      <RoutesStack.Screen name="LiaChat" component={LiaChatScreen} />
      <RoutesStack.Screen name="Reserve" component={ReserveScreen} />
    </RoutesStack.Navigator>
  );
}

export function ExplorerTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const focusedRoute = getFocusedRouteNameFromRoute(route);
        const hideBar = HIDE_TAB_ROUTES.has(focusedRoute);
        return {
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={focused ? TAB_ICONS[route.name].replace('-outline', '') : TAB_ICONS[route.name]}
              size={size}
              color={focused ? colors.primary : colors.textSecondary}
            />
          ),
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: hideBar
            ? { display: 'none' }
            : {
                height: 58 + insets.bottom,
                paddingTop: 6,
                paddingBottom: Math.max(insets.bottom, 6),
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
              },
          tabBarLabelStyle: { fontFamily: typography.fontFamily.semiBold, fontSize: 11 },
        };
      }}
    >
      <Tab.Screen name="Radar" component={RadarTab} />
      <Tab.Screen name="Favoritos" component={FavoritesTab} />
      <Tab.Screen name="Mensajes" component={MessagesTab} />
      <Tab.Screen name="Reservas" component={ReservationsTab} />
      {ENABLE_ROUTES && <Tab.Screen name="Rutas" component={RoutesTab} />}
      <Tab.Screen name="Perfil" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
