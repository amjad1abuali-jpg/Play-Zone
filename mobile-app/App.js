import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, ActivityIndicator, View, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { Colors } from './src/theme';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import FacilityDetailsScreen from './src/screens/FacilityDetailsScreen';
import BookingScreen from './src/screens/BookingScreen';
import MyBookingsScreen from './src/screens/MyBookingsScreen';
import TeamPostsScreen from './src/screens/TeamPostsScreen';
import { ChatListScreen, ChatConversationScreen } from './src/screens/ChatScreens';
import ProfileScreen from './src/screens/ProfileScreen';
import ShopsScreen from './src/screens/ShopsScreen';
import AllLocationsScreen from './src/screens/AllLocationsScreen';
import PaymentMethodsScreen from './src/screens/PaymentMethodsScreen';
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const screenOpts = {
    headerShown: false,
    contentStyle: { backgroundColor: Colors.background },
};
const tabBarOpts = {
    tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.border, borderTopWidth: 1, height: 60, paddingBottom: 10 },
    tabBarActiveTintColor: Colors.primary,
    tabBarInactiveTintColor: Colors.textMuted,
    headerShown: false,
};
function HomeStack() {
    return (
        <Stack.Navigator screenOptions={screenOpts}>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="FacilityDetails" component={FacilityDetailsScreen} />
            <Stack.Screen name="Booking" component={BookingScreen} />
            <Stack.Screen name="AllLocations" component={AllLocationsScreen} />
            <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
        </Stack.Navigator>
    );
}
function ChatStack() {
    return (
        <Stack.Navigator screenOptions={screenOpts}>
            <Stack.Screen name="ChatsList" component={ChatListScreen} />
            <Stack.Screen name="ChatConversation" component={ChatConversationScreen} />
        </Stack.Navigator>
    );
}
function MainTabs() {
    return (
        <Tab.Navigator screenOptions={tabBarOpts}>
            <Tab.Screen name="HomeTab" component={HomeStack} options={{
                title: 'Home',
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name="home" size={size} color={color} />
                )
            }} />
            <Tab.Screen name="MyBookings" component={MyBookingsScreen} options={{
                title: 'Bookings',
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name="calendar" size={size} color={color} />
                )
            }} />
            <Tab.Screen name="Shops" component={ShopsScreen} options={{
                title: 'Shops',
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name="cart" size={size} color={color} />
                )
            }} />
            <Tab.Screen name="Teams" component={TeamPostsScreen} options={{
                title: 'Teams',
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name="people" size={size} color={color} />
                )
            }} />
            <Tab.Screen name="ChatsTab" component={ChatStack} options={{
                title: 'Chat',
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name="chatbubbles" size={size} color={color} />
                )
            }} />
            <Tab.Screen name="Profile" component={ProfileScreen} options={{
                title: 'Profile',
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name="person" size={size} color={color} />
                )
            }} />
        </Tab.Navigator>
    );
}
function AppNavigator() {
    const { user, loading } = useAuth();
    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }
    return (
        <Stack.Navigator screenOptions={screenOpts}>
            {user ? (
                <Stack.Screen name="Main" component={MainTabs} />
            ) : (
                <Stack.Screen name="Login" component={LoginScreen} />
            )}
        </Stack.Navigator>
    );
}
export default function App() {
    return (
        <AuthProvider>
            <NavigationContainer>
                <AppNavigator />
            </NavigationContainer>
        </AuthProvider>
    );
}